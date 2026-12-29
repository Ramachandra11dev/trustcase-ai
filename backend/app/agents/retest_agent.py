"""Agent 6: Retest Agent - Verifies bug fixes, runs related regression checks & preserves history."""
from __future__ import annotations

import logging

from app.agents.execution_agent import execute_single_test_case
from app.agents.log_helper import add_run_log
from app.database.session import SessionLocal
from app.models import BugReport, Project, RetestHistory, TestCase, TestRun
from app.services.depth_profiles import get_depth_profile

logger = logging.getLogger("trustcase.retest")


def run_retest_agent(bug_id: int) -> dict | None:
    """Rerun the bug's original failing test plus related regression tests, preserving original evidence."""
    db = SessionLocal()
    try:
        bug = db.get(BugReport, bug_id)
        if not bug:
            return None
        tc = db.get(TestCase, bug.test_case_id)
        run = db.get(TestRun, bug.test_run_id)
        if not tc or not run:
            return None
        project = db.get(Project, run.project_id)
        if not project:
            return None

        profile = get_depth_profile(run.testing_depth)
        previous_status = tc.execution_status or "Failed"
        bug.status = "Retesting"
        db.commit()

        add_run_log(
            db,
            run.id,
            "Retest Agent",
            f"Retesting {bug.bug_code} ({tc.test_code}: {tc.title}) in fresh Chromium session...",
            "info",
        )

        # 1. Re-run original failing test
        result = execute_single_test_case(db, run.id, project.url, tc, is_retest=True)
        is_fixed = result.status == "Passed"

        # 2. If fixed, run limited related regression tests (same category or page)
        regression_notes = ""
        regression_results: list[dict] = []
        if is_fixed and profile.regression_retest_limit > 0:
            related = (
                db.query(TestCase)
                .filter(
                    TestCase.test_run_id == run.id,
                    TestCase.id != tc.id,
                    TestCase.approval_status == "approved",
                    (TestCase.category == tc.category) | (TestCase.target_url == tc.target_url),
                )
                .limit(profile.regression_retest_limit)
                .all()
            )
            for rel_tc in related:
                reg_res = execute_single_test_case(db, run.id, project.url, rel_tc, is_retest=True)
                regression_results.append({"test_code": rel_tc.test_code, "status": reg_res.status})
            if regression_results:
                passed_reg = sum(1 for r in regression_results if r["status"] == "Passed")
                regression_notes = (
                    f" Regression check: {passed_reg}/{len(regression_results)} related test(s) passed."
                )

        if is_fixed:
            bug_status_after = "Verified Fixed"
        elif result.status == "Failed":
            bug_status_after = "Still Unresolved" if previous_status == "Failed" else "Reopened"
        else:
            bug_status_after = "Needs Investigation"

        bug.status = bug_status_after
        notes = (
            f"Original defect verified fixed in fresh Chromium execution.{regression_notes}"
            if is_fixed
            else f"Issue not resolved ({result.status}): {result.actual_result[:320]}"
        )
        history = RetestHistory(
            bug_id=bug.id,
            test_case_id=tc.id,
            previous_status=previous_status,
            latest_status=result.status,
            bug_status_after=bug_status_after,
            is_fixed=is_fixed,
            notes=notes,
            screenshot_path=result.screenshot_path,
            duration_ms=result.duration_ms,
        )
        db.add(history)
        db.commit()
        db.refresh(history)

        add_run_log(
            db,
            run.id,
            "Retest Agent",
            f"Retest finished for {bug.bug_code}: {previous_status} -> {result.status} (Lifecycle: {bug_status_after}).{regression_notes}",
            "success" if is_fixed else "warning",
        )

        return {
            "bug_id": bug.id,
            "bug_code": bug.bug_code,
            "previous_status": previous_status,
            "latest_status": result.status,
            "bug_status": bug_status_after,
            "is_fixed": is_fixed,
            "regression_results": regression_results,
            "notes": history.notes,
            "screenshot_path": result.screenshot_path,
            "duration_ms": result.duration_ms,
        }
    except Exception as exc:  # noqa: BLE001
        logger.exception("Retest Agent failed for bug %s", bug_id)
        try:
            db.rollback()
            bug = db.get(BugReport, bug_id)
            if bug and bug.status == "Retesting":
                bug.status = "Open"
                db.commit()
        except Exception:  # noqa: BLE001
            pass
        raise
    finally:
        db.close()
