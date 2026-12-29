"""Shared database logging and progress helpers for agents."""
from __future__ import annotations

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
    progress: int | None = None,
    error_message: str | None = None,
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
    if progress is not None:
        run.progress_percent = max(0, min(100, int(progress)))
    if error_message is not None:
        run.error_message = error_message
    db.commit()
