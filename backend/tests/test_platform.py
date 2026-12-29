"""Automated unit, integration, and end-to-end verification tests for TRUSTCASE AI."""
from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BACKEND_DIR.parent
sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient

from app.agents.execution_agent import run_execution_agent
from app.agents.explore_agent import run_explore_agent
from app.agents.report_agent import build_report_data, export_report_pdf
from app.agents.retest_agent import run_retest_agent
from app.agents.test_planner_agent import _deduplicate_cases, run_test_planner_agent
from app.browser.safety import (
    is_action_blocked,
    is_crawlable_url,
    normalize_url,
    redact_sensitive,
    validate_target_url,
)
from app.database.session import SessionLocal, init_db
from app.main import app
from app.models import BugReport, DashboardState, DiscoveredPage, Project, RunLog, TestCase, TestResult, TestRun
from app.schemas.api_schemas import GeneratedStep, GeneratedTestCase
from app.services.depth_profiles import get_depth_profile, list_depth_profiles
from app.services.evaluation import evaluate_run_accuracy


class TestSafetyAndProfiles(unittest.TestCase):
    def test_depth_profiles(self):
        profiles = list_depth_profiles()
        self.assertEqual([p["key"] for p in profiles], ["quick", "standard", "deep", "exhaustive"])
        deep = get_depth_profile("deep")
        self.assertTrue(deep.include_multi_step)
        self.assertTrue(deep.verify_bugs)
        quick = get_depth_profile("quick")
        self.assertFalse(quick.include_multi_step)

    def test_url_safety_and_metadata_block(self):
        self.assertFalse(validate_target_url("file:///etc/passwd")[0])
        self.assertFalse(validate_target_url("javascript:alert(1)")[0])
        self.assertFalse(validate_target_url("http://169.254.169.254/latest/meta-data")[0])
        self.assertFalse(validate_target_url("http://metadata.google.internal/")[0])
        self.assertTrue(validate_target_url("https://example.com")[0])

    def test_normalize_and_crawlable(self):
        self.assertEqual(
            normalize_url("https://example.com/products/?utm_source=x&a=1#top"),
            "https://example.com/products?a=1",
        )
        self.assertFalse(is_crawlable_url("https://example.com/manual.pdf"))
        self.assertFalse(is_crawlable_url("mailto:test@example.com"))
        self.assertTrue(is_crawlable_url("https://example.com/products"))

    def test_destructive_guard_and_redaction(self):
        self.assertTrue(is_action_blocked("Click permanently delete account")[0])
        self.assertTrue(is_action_blocked("Process real payment now")[0])
        self.assertFalse(is_action_blocked("Click Add to Cart")[0])
        self.assertIn("REDACTED", redact_sensitive("SuperSecret!", "Password"))

    def test_deduplication(self):
        step = GeneratedStep(action="navigate", description="Open home", value="http://127.0.0.1:3000/")
        tc1 = GeneratedTestCase(
            title="Home check",
            description="Check home page loads.",
            expected_result="Loads cleanly.",
            target_url="http://127.0.0.1:3000/",
            steps=[step],
        )
        tc2 = tc1.model_copy(deep=True)
        unique, dropped = _deduplicate_cases([tc1, tc2])
        self.assertEqual(len(unique), 1)
        self.assertEqual(dropped, 1)


class TestApiContracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_db()
        cls.client = TestClient(app)

    def test_health_and_profiles_api(self):
        h = self.client.get("/api/health")
        self.assertEqual(h.status_code, 200)
        self.assertEqual(h.json()["database"], "connected")

        p = self.client.get("/api/depth-profiles")
        self.assertEqual(p.status_code, 200)
        self.assertEqual(p.json()["default"], "deep")

    def test_validation_and_error_handling(self):
        no_auth = self.client.post(
            "/api/test-runs",
            json={"name": "Demo", "url": "http://127.0.0.1:3000", "authorization_confirmed": False},
        )
        self.assertEqual(no_auth.status_code, 400)

        missing_run = self.client.get("/api/test-runs/999999")
        self.assertEqual(missing_run.status_code, 404)

        bad_url = self.client.post(
            "/api/projects",
            json={"name": "Bad", "url": "file:///tmp/x", "description": "Valid length description."},
        )
        self.assertEqual(bad_url.status_code, 422)

    def test_pause_resume_cancel_controls(self):
        created = self.client.post(
            "/api/test-runs",
            json={
                "name": "Control Check",
                "url": "https://example.com",
                "testing_depth": "quick",
                "authorization_confirmed": True,
                "auto_start": False,
            },
        )
        self.assertEqual(created.status_code, 201)
        rid = created.json()["id"]
        cancel = self.client.post(f"/api/test-runs/{rid}/cancel")
        self.assertEqual(cancel.status_code, 200)
        self.assertEqual(cancel.json()["control_state"], "cancelled")
        detail = self.client.get(f"/api/test-runs/{rid}").json()
        self.assertEqual(detail["status"], "cancelled")
        # Clean up synthetic control-check row
        db = SessionLocal()
        r = db.get(TestRun, rid)
        if r:
            p = db.get(Project, r.project_id)
            if p:
                db.delete(p)
            db.commit()
        db.close()

    def test_dashboard_reset_preserves_history(self):
        db = SessionLocal()
        orig_state = db.get(DashboardState, 1)
        saved = (
            (orig_state.last_reset_run_id, orig_state.last_reset_log_id, orig_state.reset_at)
            if orig_state
            else None
        )
        created_project_id = None
        db.close()

        try:
            before = self.client.get("/api/dashboard").json()
            before_runs = len(self.client.get("/api/test-runs").json())
            before_projects = len(self.client.get("/api/projects").json())
            before_bugs = len(self.client.get("/api/bugs").json())

            reset_resp = self.client.post("/api/dashboard/reset")
            self.assertEqual(reset_resp.status_code, 200)
            self.assertEqual(reset_resp.json()["total_runs"], 0)
            self.assertEqual(reset_resp.json()["passed_tests"], 0)
            self.assertEqual(reset_resp.json()["failed_tests"], 0)
            self.assertEqual(reset_resp.json()["bugs_detected"], 0)

            after = self.client.get("/api/dashboard").json()
            self.assertEqual(after["metrics"]["total_runs"], 0)
            self.assertEqual(after["metrics"]["total_cases"], 0)
            self.assertEqual(after["metrics"]["passed_tests"], 0)
            self.assertEqual(after["metrics"]["failed_tests"], 0)
            self.assertEqual(after["metrics"]["bugs_detected"], 0)
            self.assertEqual(after["metrics"]["open_bugs"], 0)
            self.assertEqual(after["metrics"]["verified_bugs"], 0)
            self.assertEqual(after["metrics"]["success_rate"], 0.0)
            self.assertEqual(after["recent_runs"], [])
            self.assertEqual(after["recent_activity"], [])
            self.assertEqual(len(self.client.get("/api/test-runs").json()), before_runs)
            self.assertEqual(len(self.client.get("/api/projects").json()), before_projects)
            self.assertEqual(len(self.client.get("/api/bugs").json()), before_bugs)

            created = self.client.post(
                "/api/test-runs",
                json={
                    "name": "Reset Increment Test",
                    "url": "https://example.com",
                    "testing_depth": "quick",
                    "authorization_confirmed": True,
                    "auto_start": False,
                },
            )
            self.assertEqual(created.status_code, 201)
            new_run_id = created.json()["id"]
            created_project_id = created.json()["project_id"]

            after_new = self.client.get("/api/dashboard").json()
            self.assertEqual(after_new["metrics"]["total_runs"], 1)
            self.assertEqual(len(after_new["recent_runs"]), 1)
            self.assertEqual(after_new["recent_runs"][0]["id"], new_run_id)
        finally:
            db = SessionLocal()
            if created_project_id:
                p = db.get(Project, created_project_id)
                if p:
                    db.delete(p)
            st = db.get(DashboardState, 1)
            if saved is None:
                if st:
                    db.delete(st)
            else:
                if st is None:
                    st = DashboardState(id=1)
                    db.add(st)
                st.last_reset_run_id, st.last_reset_log_id, st.reset_at = saved
            db.commit()
            db.close()


class TestEndToEndDeepShopNova(unittest.TestCase):
    """Runs real DEEP TESTING pipeline against local ShopNova (expects port 3000 running)."""

    def test_full_deep_pipeline_and_regression_retest(self):
        init_db()
        db = SessionLocal()
        proj = Project(
            name="ShopNova Deep QA Verification",
            url="http://127.0.0.1:3000",
            description="E-commerce demo store with login, register, search, product details, cart, checkout, and offers.",
            objective="Run deep multi-step verification, prioritization, bug confirmation, and regression retesting.",
        )
        db.add(proj)
        db.flush()
        run = TestRun(
            project_id=proj.id,
            testing_depth="deep",
            max_pages_limit=12,
            max_depth_limit=3,
            max_tests_limit=15,
            authorization_confirmed=True,
        )
        db.add(run)
        db.commit()
        run_id = run.id
        db.close()

        # 1. Explore (adaptive BFS + navigation map)
        run_explore_agent(run_id)
        db = SessionLocal()
        pages = db.query(DiscoveredPage).filter_by(test_run_id=run_id).all()
        r = db.get(TestRun, run_id)
        self.assertGreaterEqual(len(pages), 8)
        self.assertGreater(len(r.navigation_edges or []), 0)
        self.assertTrue(bool(r.exploration_stop_reason))
        db.close()

        # 2. Plan (DEEP mode: multi-step + state transitions + prioritization)
        run_test_planner_agent(run_id)
        db = SessionLocal()
        tcs = db.query(TestCase).filter_by(test_run_id=run_id).all()
        self.assertGreaterEqual(len(tcs), 11)
        self.assertTrue(any(tc.category == "Multi-step workflow" for tc in tcs))
        self.assertTrue(all(tc.priority_reason for tc in tcs))
        db.close()

        # 3. Execute + verify bugs 2x
        run_execution_agent(run_id)
        db = SessionLocal()
        bugs = db.query(BugReport).filter_by(test_run_id=run_id).all()
        r = db.get(TestRun, run_id)
        self.assertEqual(r.status, "completed")
        self.assertEqual(r.completed_steps, r.total_steps)
        self.assertEqual(len(bugs), 4)
        self.assertTrue(all(b.verification_status == "Confirmed bug" for b in bugs))

        # 4. Evaluation & PDF Report
        ev = evaluate_run_accuracy(db, run_id)
        self.assertEqual(ev["metrics"]["true_positives"], 4)
        self.assertEqual(ev["metrics"]["false_positives"], 0)
        self.assertEqual(ev["metrics"]["false_negatives"], 0)
        rep = build_report_data(db, run_id)
        self.assertEqual(rep["summary"]["confirmed_bugs"], 4)
        pdf = export_report_pdf(db, run_id)
        self.assertTrue(pdf and pdf.exists() and pdf.stat().st_size > 10000)

        # 5. Regression Retest on broken_offers_link
        cfg_path = ROOT_DIR / "demo-website" / "bug_config.json"
        orig_cfg = cfg_path.read_text(encoding="utf-8")
        offers_bug = next(b for b in bugs if "offer" in b.title.lower())
        try:
            cfg = json.loads(orig_cfg)
            cfg["broken_offers_link"] = False
            cfg_path.write_text(json.dumps(cfg, indent=2), encoding="utf-8")
            rt = run_retest_agent(offers_bug.id)
            self.assertEqual(rt["bug_status"], "Verified Fixed")
            self.assertTrue(rt["is_fixed"])
        finally:
            cfg_path.write_text(orig_cfg, encoding="utf-8")
        db.close()


if __name__ == "__main__":
    unittest.main(verbosity=2)
