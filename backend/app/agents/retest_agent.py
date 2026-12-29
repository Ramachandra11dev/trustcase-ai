"""Agent 6: Retest Agent - Reruns failed test cases and verifies bug fixes with full history."""
from __future__ import annotations

import logging

from app.agents.execution_agent import execute_single_test_case
from app.agents.log_helper import add_run_log
from app.database.session import SessionLocal
from app.models import BugReport, Project, RetestHistory, TestCase, TestRun

logger = logging.getLogger("trustcase.retest")


def run_retest_agent(bug_id: int) -> dict | None:
    """Rerun the test case linked to a bug report and update Verified / Reopened status."""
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

        result = execute_single_test_case(db, run.id, project.url, tc, is_retest=True)
        is_fixed = result.status == "Passed"
        bug_status_after = "Verified" if is_fixed else ("Reopened" if result.status == "Failed" else bug.status)

        bug.status = bug_status_after
        history = RetestHistory(
            bug_id=bug.id,
            test_case_id=tc.id,
            previous_status=previous_status,
            latest_status=result.status,
            bug_status_after=bug_status_after,
            is_fixed=is_fixed,
            notes=(
                "Verified fixed! Latest browser execution passed all assertions."
                if is_fixed
                else f"Issue still reproduced ({result.status}): {result.actual_result[:350]}"
            ),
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
            f"Retest finished for {bug.bug_code}: {previous_status} -> {result.status} (Bug status: {bug_status_after}).",
            "success" if is_fixed else "warning",
        )

        return {
            "bug_id": bug.id,
            "bug_code": bug.bug_code,
            "previous_status": previous_status,
            "latest_status": result.status,
            "bug_status": bug_status_after,
            "is_fixed": is_fixed,
            "notes": history.notes,
            "screenshot_path": result.screenshot_path,
            "duration_ms": result.duration_ms,
        }
    except Exception as exc:  # noqa: BLE001
        logger.exception("Retest Agent failed for bug %s", bug_id)
        try:
            bug = db.get(BugReport, bug_id)
            if bug and bug.status == "Retesting":
                bug.status = "Open"
                db.commit()
        except Exception:  # noqa: BLE001
            pass
        raise
    finally:
        db.close()
