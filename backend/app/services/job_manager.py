"""Lightweight thread-pool job manager so browser automation never blocks FastAPI."""
from __future__ import annotations

import logging
from concurrent.futures import ThreadPoolExecutor
from threading import Lock
from typing import Callable

logger = logging.getLogger("trustcase.jobs")

_executor = ThreadPoolExecutor(max_workers=3, thread_name_prefix="trustcase-worker")
_active_lock = Lock()
_active_jobs: dict[str, bool] = {}


def submit_job(job_key: str, fn: Callable, *args, **kwargs) -> bool:
    """Submit a background job if an identical job_key is not already running."""
    with _active_lock:
        if _active_jobs.get(job_key):
            logger.info("Job %s is already running; skipping duplicate submission.", job_key)
            return False
        _active_jobs[job_key] = True

    def _wrapper():
        try:
            fn(*args, **kwargs)
        except Exception as exc:  # noqa: BLE001
            logger.exception("Background job %s failed: %s", job_key, exc)
        finally:
            with _active_lock:
                _active_jobs.pop(job_key, None)

    _executor.submit(_wrapper)
    return True


def is_job_running(job_key: str) -> bool:
    with _active_lock:
        return bool(_active_jobs.get(job_key))
