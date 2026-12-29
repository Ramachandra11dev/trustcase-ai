"""Agent 5: Report Agent - Builds structured JSON and PDF test reports."""
from __future__ import annotations

from pathlib import Path
from sqlalchemy.orm import Session

from app.models import BugReport, DiscoveredPage, Project, TestCase, TestResult, TestRun
from app.services.pdf_report import generate_pdf_report


def build_report_data(db: Session, run_id: int) -> dict | None:
    run = db.get(TestRun, run_id)
    if not run:
        return None
    project = db.get(Project, run.project_id)
    pages_count = db.query(DiscoveredPage).filter(DiscoveredPage.test_run_id == run_id).count()
    cases = db.query(TestCase).filter(TestCase.test_run_id == run_id).order_by(TestCase.id.asc()).all()
    bugs = db.query(BugReport).filter(BugReport.test_run_id == run_id).order_by(BugReport.id.asc()).all()

    # Use latest result per test case so retests reflect updated status
    latest_results: dict[int, TestResult] = {}
    all_results = (
        db.query(TestResult)
        .filter(TestResult.test_run_id == run_id)
        .order_by(TestResult.executed_at.asc())
        .all()
    )
    for r in all_results:
        latest_results[r.test_case_id] = r

    status_counts = {
        "Passed": 0,
        "Failed": 0,
        "Skipped": 0,
        "Needs Review": 0,
        "Blocked": 0,
        "Automation Error": 0,
        "Pending": 0,
    }
    results_list = []
    for tc in cases:
        lr = latest_results.get(tc.id)
        st = lr.status if lr else tc.execution_status
        status_counts[st] = status_counts.get(st, 0) + 1
        results_list.append(
            {
                "test_case_id": tc.id,
                "test_code": tc.test_code,
                "test_title": tc.title,
                "category": tc.category,
                "priority": tc.priority,
                "status": st,
                "duration_ms": lr.duration_ms if lr else 0,
                "actual_result": lr.actual_result if lr else "",
                "classification_reason": lr.classification_reason if lr else "",
                "screenshot_path": lr.screenshot_path if lr else None,
            }
        )

    sev_counts = {"Critical": 0, "High": 0, "Medium": 0, "Low": 0}
    bugs_list = []
    for b in bugs:
        sev_counts[b.severity] = sev_counts.get(b.severity, 0) + 1
        bugs_list.append(
            {
                "id": b.id,
                "bug_code": b.bug_code,
                "title": b.title,
                "severity": b.severity,
                "priority": b.priority,
                "severity_rationale": b.severity_rationale,
                "status": b.status,
                "affected_page": b.affected_page,
                "description": b.description,
                "steps_to_reproduce": b.steps_to_reproduce,
                "expected_behaviour": b.expected_behaviour,
                "actual_behaviour": b.actual_behaviour,
                "screenshot_path": b.screenshot_path,
                "evidence_notes": b.evidence_notes,
                "created_at": b.created_at.isoformat() if b.created_at else None,
            }
        )

    total = len(cases)
    executed_non_skipped = total - status_counts["Skipped"] - status_counts["Pending"]
    success_rate = round((status_counts["Passed"] / executed_non_skipped) * 100, 1) if executed_non_skipped > 0 else 0.0

    return {
        "run_id": run.id,
        "project_id": project.id if project else run.project_id,
        "project_name": project.name if project else "Unknown",
        "project_url": project.url if project else "",
        "description": project.description if project else "",
        "status": run.status,
        "ai_provider_used": run.ai_provider_used or "mock",
        "ai_model_used": run.ai_model_used or "deterministic-local-planner-v1",
        "duration_seconds": run.duration_seconds,
        "pages_discovered": pages_count,
        "user_journeys": run.user_journeys or [],
        "summary_text": run.summary_text or "",
        "created_at": run.created_at.isoformat() if run.created_at else None,
        "completed_at": run.completed_at.isoformat() if run.completed_at else None,
        "summary": {
            "total_tests": total,
            "passed": status_counts["Passed"],
            "failed": status_counts["Failed"],
            "skipped": status_counts["Skipped"],
            "needs_review": status_counts["Needs Review"],
            "blocked": status_counts["Blocked"],
            "automation_errors": status_counts["Automation Error"],
            "total_bugs": len(bugs),
            "confirmed_bugs": sum(1 for b in bugs if (b.verification_status or "") == "Confirmed bug"),
            "potential_bugs": sum(1 for b in bugs if (b.verification_status or "") != "Confirmed bug"),
            "open_bugs": sum(1 for b in bugs if b.status in ("Open", "Reopened", "Retesting", "Still Unresolved", "Needs Investigation")),
            "verified_bugs": sum(1 for b in bugs if b.status in ("Verified", "Verified Fixed")),
            "success_rate": success_rate,
            "has_executed_data": executed_non_skipped > 0,
        },
        "bugs_by_severity": sev_counts,
        "results": results_list,
        "bugs": bugs_list,
    }


def export_report_pdf(db: Session, run_id: int) -> Path | None:
    data = build_report_data(db, run_id)
    if not data:
        return None
    return generate_pdf_report(data)
