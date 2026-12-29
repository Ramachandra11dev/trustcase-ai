"""Shared database logging, live progress, and cooperative pause/cancel helpers for agents."""
from __future__ import annotations

import time
from sqlalchemy.orm import Session

from app.models import RunLog, TestRun


def add_run_log(db: Session, run_id: int, agent: str, message: str, level: str = "info") -> None:
    log = RunLog(test_run_id=run_id, agent=agent, level=level, message=message)
    db.add(log)
    db.commit()


def update_run_progress(
    db: Session,
    run_id: int,
    *,
    status: str | None = None,
    phase: str | None = None,
    action: str | None = None,
    current_url: str | None = None,
    current_test_code: str | None = None,
    completed_steps: int | None = None,
    total_steps: int | None = None,
    progress: int | None = None,
    error_message: str | None = None,
    stop_reason: str | None = None,
) -> None:
    run = db.get(TestRun, run_id)
    if not run:
        return
    if status is not None:
        run.status = status
    if phase is not None:
        run.current_phase = phase
    if action is not None:
        run.current_action = action[:500]
    if current_url is not None:
        run.current_url = current_url[:1000]
    if current_test_code is not None:
        run.current_test_code = current_test_code[:50]
    if completed_steps is not None:
        run.completed_steps = int(completed_steps)
    if total_steps is not None:
        run.total_steps = int(total_steps)
    if progress is not None:
        run.progress_percent = max(0, min(100, int(progress)))
    if error_message is not None:
        run.error_message = error_message
    if stop_reason is not None:
        run.exploration_stop_reason = stop_reason[:300]
    db.commit()


def check_run_control(db: Session, run_id: int, resume_status: str) -> str:
    """Cooperatively honor Pause and Cancel requests from the UI.

    Returns 'continue' or 'cancelled'.
    """
    while True:
        db.expire_all()
        run = db.get(TestRun, run_id)
        if not run:
            return "cancelled"
        if run.control_state == "cancelled":
            return "cancelled"
        if run.control_state == "paused":
            if run.status != "paused":
                run.status = "paused"
                run.current_phase = "Paused by user"
                db.commit()
            time.sleep(0.5)
            continue
        if run.status == "paused":
            run.status = resume_status
            db.commit()
        return "continue"
