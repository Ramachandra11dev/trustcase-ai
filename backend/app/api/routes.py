"""REST API routes for TRUSTCASE AI."""
from __future__ import annotations

import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy import func
from sqlalchemy.orm import Session, selectinload

from app.agents.execution_agent import execute_single_test_case, run_execution_agent
from app.agents.explore_agent import run_explore_agent
from app.agents.report_agent import build_report_data, export_report_pdf
from app.agents.retest_agent import run_retest_agent
from app.agents.test_planner_agent import run_test_planner_agent
from app.browser.safety import validate_target_url
from app.config import settings
from app.database.session import SessionLocal, get_db
from app.services.depth_profiles import get_depth_profile, list_depth_profiles
from app.services.evaluation import evaluate_run_accuracy
from app.models import (
    BugReport,
    DashboardState,
    DiscoveredPage,
    Project,
    RetestHistory,
    RunLog,
    Screenshot,
    TestCase,
    TestResult,
    TestRun,
)
from app.models.entities import utcnow
from app.schemas.api_schemas import (
    BugReportOut,
    BugUpdate,
    DiscoveredPageOut,
    ProjectCreate,
    ProjectOut,
    RunLogOut,
    ScreenshotOut,
    TestCaseOut,
    TestCaseUpdate,
    TestResultOut,
    TestRunCreate,
    TestRunDetailOut,
    TestRunSummaryOut,
)
from app.services.job_manager import is_job_running, submit_job

router = APIRouter(prefix="/api")


def _project_to_out(db: Session, p: Project) -> ProjectOut:
    count = db.query(func.count(TestRun.id)).filter(TestRun.project_id == p.id).scalar() or 0
    return ProjectOut(
        id=p.id,
        name=p.name,
        url=p.url,
        description=p.description,
        objective=p.objective or "",
        instructions=p.instructions or "",
        created_at=p.created_at,
        updated_at=p.updated_at,
        run_count=count,
    )


def _bug_to_out(db: Session, b: BugReport) -> BugReportOut:
    tc = db.get(TestCase, b.test_case_id)
    run = db.get(TestRun, b.test_run_id)
    proj = db.get(Project, run.project_id) if run else None
    return BugReportOut(
        id=b.id,
        bug_code=b.bug_code,
        test_run_id=b.test_run_id,
        test_case_id=b.test_case_id,
        test_code=tc.test_code if tc else "",
        test_title=tc.title if tc else "",
        project_name=proj.name if proj else "",
        test_result_id=b.test_result_id,
        title=b.title,
        severity=b.severity,
        priority=b.priority,
        severity_rationale=b.severity_rationale or "",
        affected_page=b.affected_page,
        description=b.description,
        steps_to_reproduce=b.steps_to_reproduce or [],
        expected_behaviour=b.expected_behaviour,
        actual_behaviour=b.actual_behaviour,
        screenshot_path=b.screenshot_path,
        original_screenshot_path=b.original_screenshot_path or b.screenshot_path,
        console_errors=b.console_errors or [],
        execution_logs=b.execution_logs or [],
        evidence_notes=b.evidence_notes or "",
        confidence_score=b.confidence_score or 0,
        verification_status=b.verification_status or "Potential bug",
        reproduced_count=b.reproduced_count or 1,
        status=b.status,
        created_at=b.created_at,
        updated_at=b.updated_at,
        retest_history=b.retest_history or [],
    )


def _run_counts(db: Session, run_id: int) -> dict:
    cases = db.query(TestCase).filter(TestCase.test_run_id == run_id).all()
    pages_count = db.query(func.count(DiscoveredPage.id)).filter(DiscoveredPage.test_run_id == run_id).scalar() or 0
    bugs_count = db.query(func.count(BugReport.id)).filter(BugReport.test_run_id == run_id).scalar() or 0
    status_map = {
        "total": len(cases),
        "pages": pages_count,
        "bugs": bugs_count,
        "passed": 0,
        "failed": 0,
        "skipped": 0,
        "needs_review": 0,
        "blocked": 0,
        "automation_error": 0,
        "pending": 0,
    }
    for c in cases:
        key = c.execution_status.lower().replace(" ", "_")
        if key in status_map:
            status_map[key] += 1
        elif key == "running":
            status_map["pending"] += 1
    return status_map


@router.get("/depth-profiles")
def get_depth_profiles():
    return {"default": "deep", "profiles": list_depth_profiles()}


def _run_full_autonomous_pipeline(run_id: int) -> None:
    """Execute Explore -> Test Planner -> Execution sequentially in one background worker."""
    run_explore_agent(run_id)
    db = SessionLocal()
    try:
        r = db.get(TestRun, run_id)
        if not r or r.status != "explored" or r.control_state == "cancelled":
            return
    finally:
        db.close()

    run_test_planner_agent(run_id)
    db = SessionLocal()
    try:
        r = db.get(TestRun, run_id)
        if not r or r.status != "tests_ready" or r.control_state == "cancelled":
            return
    finally:
        db.close()

    run_execution_agent(run_id)


# --- Health & Config ---

@router.get("/health")
def health_check(db: Session = Depends(get_db)):
    db_ok = True
    try:
        db.query(func.count(Project.id)).scalar()
    except Exception:  # noqa: BLE001
        db_ok = False
    return {
        "status": "ok" if db_ok else "degraded",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "database": "connected" if db_ok else "error",
        "ai_provider": settings.effective_ai_provider,
        "ai_model": settings.effective_ai_model,
        "reasoning_model": settings.effective_reasoning_model,
        "fast_model": settings.effective_fast_model,
        "is_mock_ai": settings.effective_ai_provider == "mock",
        "verify_bug_on_failure": settings.VERIFY_BUG_ON_FAILURE,
    }


# --- Dashboard Overview (100% real database data) ---

@router.get("/dashboard")
def get_dashboard(db: Session = Depends(get_db)):
    state = db.get(DashboardState, 1)
    run_baseline = state.last_reset_run_id if state else 0
    log_baseline = state.last_reset_log_id if state else 0

    historical_total_runs = db.query(func.count(TestRun.id)).scalar() or 0
    total_runs = (
        db.query(func.count(TestRun.id))
        .filter(TestRun.id > run_baseline)
        .scalar()
        or 0
    )
    total_cases = (
        db.query(func.count(TestCase.id))
        .filter(TestCase.test_run_id > run_baseline)
        .scalar()
        or 0
    )
    passed_tests = (
        db.query(func.count(TestCase.id))
        .filter(TestCase.test_run_id > run_baseline, TestCase.execution_status == "Passed")
        .scalar()
        or 0
    )
    failed_tests = (
        db.query(func.count(TestCase.id))
        .filter(TestCase.test_run_id > run_baseline, TestCase.execution_status == "Failed")
        .scalar()
        or 0
    )
    skipped_tests = (
        db.query(func.count(TestCase.id))
        .filter(TestCase.test_run_id > run_baseline, TestCase.execution_status == "Skipped")
        .scalar()
        or 0
    )
    pending_tests = (
        db.query(func.count(TestCase.id))
        .filter(TestCase.test_run_id > run_baseline, TestCase.execution_status == "Pending")
        .scalar()
        or 0
    )
    bugs_detected = (
        db.query(func.count(BugReport.id))
        .filter(BugReport.test_run_id > run_baseline)
        .scalar()
        or 0
    )
    open_bugs = (
        db.query(func.count(BugReport.id))
        .filter(
            BugReport.test_run_id > run_baseline,
            BugReport.status.in_(["Open", "Reopened", "Retesting"]),
        )
        .scalar()
        or 0
    )
    verified_bugs = (
        db.query(func.count(BugReport.id))
        .filter(
            BugReport.test_run_id > run_baseline,
            BugReport.status.in_(["Verified", "Verified Fixed"]),
        )
        .scalar()
        or 0
    )

    executed = total_cases - skipped_tests - pending_tests
    success_rate = round((passed_tests / executed) * 100, 1) if executed > 0 else 0.0

    recent_runs_rows = (
        db.query(TestRun)
        .filter(TestRun.id > run_baseline)
        .order_by(TestRun.created_at.desc())
        .limit(10)
        .all()
    )
    recent_runs = []
    history_chart = []
    for r in recent_runs_rows:
        p = db.get(Project, r.project_id)
        counts = _run_counts(db, r.id)
        recent_runs.append(
            {
                "id": r.id,
                "project_id": r.project_id,
                "project_name": p.name if p else "Unknown",
                "project_url": p.url if p else "",
                "status": r.status,
                "current_phase": r.current_phase,
                "ai_provider_used": r.ai_provider_used or "",
                "pages_count": counts["pages"],
                "test_cases_count": counts["total"],
                "passed_count": counts["passed"],
                "failed_count": counts["failed"],
                "bugs_count": counts["bugs"],
                "duration_seconds": r.duration_seconds,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
        )
        history_chart.append(
            {
                "label": f"Run #{r.id}",
                "passed": counts["passed"],
                "failed": counts["failed"],
                "bugs": counts["bugs"],
                "total": counts["total"],
            }
        )
    history_chart.reverse()

    recent_logs = (
        db.query(RunLog)
        .filter(RunLog.id > log_baseline)
        .order_by(RunLog.timestamp.desc())
        .limit(12)
        .all()
    )
    projects = [_project_to_out(db, p) for p in db.query(Project).order_by(Project.updated_at.desc()).limit(6).all()]

    return {
        "metrics": {
            "total_runs": total_runs,
            "historical_total_runs": historical_total_runs,
            "total_cases": total_cases,
            "passed_tests": passed_tests,
            "failed_tests": failed_tests,
            "skipped_tests": skipped_tests,
            "bugs_detected": bugs_detected,
            "open_bugs": open_bugs,
            "verified_bugs": verified_bugs,
            "success_rate": success_rate,
        },
        "reset_state": {
            "is_reset": bool(state and state.reset_at),
            "last_reset_at": state.reset_at.isoformat() if (state and state.reset_at) else None,
            "last_reset_run_id": run_baseline,
            "last_reset_log_id": log_baseline,
        },
        "ai_provider": settings.effective_ai_provider,
        "ai_model": settings.effective_ai_model,
        "recent_runs": recent_runs,
        "history_chart": history_chart,
        "recent_projects": projects,
        "recent_activity": [
            {
                "id": lg.id,
                "run_id": lg.test_run_id,
                "agent": lg.agent,
                "level": lg.level,
                "message": lg.message,
                "timestamp": lg.timestamp.isoformat() if lg.timestamp else None,
            }
            for lg in recent_logs
        ],
    }


@router.post("/dashboard/reset")
def reset_dashboard(db: Session = Depends(get_db)):
    """Reset the Overview Total Executions counter and Recent Activity feed.

    Non-destructive: records monotonic ID baselines in dashboard_state so all
    projects, historical test runs, test cases, bug reports, screenshots, and
    reports remain preserved and accessible.
    """
    max_run_id = db.query(func.max(TestRun.id)).scalar() or 0
    max_log_id = db.query(func.max(RunLog.id)).scalar() or 0
    historical_total_runs = db.query(func.count(TestRun.id)).scalar() or 0
    now = utcnow()

    state = db.get(DashboardState, 1)
    if state is None:
        state = DashboardState(
            id=1,
            last_reset_run_id=max_run_id,
            last_reset_log_id=max_log_id,
            reset_at=now,
        )
        db.add(state)
    else:
        state.last_reset_run_id = max_run_id
        state.last_reset_log_id = max_log_id
        state.reset_at = now
    db.commit()

    return {
        "status": "ok",
        "message": "Dashboard reset successfully. Historical test runs, projects, and bug reports remain preserved.",
        "reset_at": now.isoformat(),
        "total_runs": 0,
        "passed_tests": 0,
        "failed_tests": 0,
        "bugs_detected": 0,
        "historical_total_runs": historical_total_runs,
        "recent_runs_count": 0,
        "recent_activity_count": 0,
    }


# --- Projects ---

@router.post("/projects", response_model=ProjectOut, status_code=201)
def create_project(payload: ProjectCreate, db: Session = Depends(get_db)):
    valid, cleaned_url = validate_target_url(payload.url)
    if not valid:
        raise HTTPException(status_code=400, detail=cleaned_url)
    proj = Project(
        name=payload.name.strip(),
        url=cleaned_url,
        description=payload.description.strip(),
        objective=(payload.objective or "").strip(),
        instructions=(payload.instructions or "").strip(),
    )
    db.add(proj)
    db.commit()
    db.refresh(proj)
    return _project_to_out(db, proj)


@router.get("/projects", response_model=list[ProjectOut])
def list_projects(db: Session = Depends(get_db)):
    rows = db.query(Project).order_by(Project.updated_at.desc()).all()
    return [_project_to_out(db, p) for p in rows]


@router.get("/projects/{project_id}", response_model=ProjectOut)
def get_project(project_id: int, db: Session = Depends(get_db)):
    proj = db.get(Project, project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    return _project_to_out(db, proj)


# --- Test Runs ---

@router.get("/test-runs", response_model=list[TestRunSummaryOut])
def list_test_runs(db: Session = Depends(get_db)):
    runs = db.query(TestRun).order_by(TestRun.created_at.desc()).all()
    out = []
    for r in runs:
        p = db.get(Project, r.project_id)
        c = _run_counts(db, r.id)
        out.append(
            TestRunSummaryOut(
                id=r.id,
                project_id=r.project_id,
                project_name=p.name if p else "Unknown",
                project_url=p.url if p else "",
                status=r.status,
                current_phase=r.current_phase,
                current_action=r.current_action or "",
                progress_percent=r.progress_percent,
                ai_provider_used=r.ai_provider_used or "",
                ai_model_used=r.ai_model_used or "",
                duration_seconds=r.duration_seconds,
                pages_count=c["pages"],
                test_cases_count=c["total"],
                passed_count=c["passed"],
                failed_count=c["failed"],
                skipped_count=c["skipped"],
                bugs_count=c["bugs"],
                created_at=r.created_at,
                completed_at=r.completed_at,
            )
        )
    return out


@router.post("/test-runs", status_code=201)
def create_test_run(payload: TestRunCreate, db: Session = Depends(get_db)):
    if not payload.authorization_confirmed:
        raise HTTPException(
            status_code=400,
            detail="You must confirm that you own or have permission to test this website.",
        )

    project: Optional[Project] = None
    if payload.project_id:
        project = db.get(Project, payload.project_id)
        if not project:
            raise HTTPException(status_code=404, detail="Project not found")
    else:
        if not payload.url or not payload.name:
            raise HTTPException(
                status_code=400,
                detail="Website name and URL are required to start a test run.",
            )
        valid, cleaned_url = validate_target_url(payload.url)
        if not valid:
            raise HTTPException(status_code=400, detail=cleaned_url)
        project = Project(
            name=payload.name.strip(),
            url=cleaned_url,
            description=(payload.description or "").strip() or f"Automated QA project for {payload.name.strip()}",
            objective=(payload.objective or "").strip(),
            instructions=(payload.instructions or "").strip(),
        )
        db.add(project)
        db.flush()

    profile = get_depth_profile(payload.testing_depth)
    run = TestRun(
        project_id=project.id,
        status="created",
        current_phase="Ready to Explore",
        current_action=f"Configured for {profile.label}.",
        testing_depth=profile.key,
        max_pages_limit=payload.max_pages or profile.max_pages,
        max_depth_limit=payload.max_depth if payload.max_depth is not None else profile.max_depth,
        max_tests_limit=payload.max_tests or profile.max_tests,
        control_state="running",
        progress_percent=0,
        authorization_confirmed=True,
        ai_provider_used=settings.effective_ai_provider,
        ai_model_used=settings.effective_ai_model,
    )
    db.add(run)
    db.commit()
    db.refresh(run)

    if payload.run_all:
        submit_job(f"runall:{run.id}", _run_full_autonomous_pipeline, run.id)
    elif payload.auto_start:
        submit_job(f"explore:{run.id}", run_explore_agent, run.id)

    return {
        "id": run.id,
        "project_id": project.id,
        "project_name": project.name,
        "project_url": project.url,
        "testing_depth": run.testing_depth,
        "status": run.status,
        "auto_started": payload.auto_start or payload.run_all,
        "run_all": payload.run_all,
    }


@router.get("/test-runs/{run_id}", response_model=TestRunDetailOut)
def get_test_run(run_id: int, db: Session = Depends(get_db)):
    run = (
        db.query(TestRun)
        .options(
            selectinload(TestRun.discovered_pages).selectinload(DiscoveredPage.elements),
            selectinload(TestRun.test_cases).selectinload(TestCase.steps),
            selectinload(TestRun.screenshots),
            selectinload(TestRun.run_logs),
        )
        .filter(TestRun.id == run_id)
        .first()
    )
    if not run:
        raise HTTPException(status_code=404, detail="Test run not found")
    project = db.get(Project, run.project_id)
    counts = _run_counts(db, run.id)

    return TestRunDetailOut(
        id=run.id,
        project_id=run.project_id,
        project=_project_to_out(db, project),
        status=run.status,
        current_phase=run.current_phase,
        current_action=run.current_action or "",
        current_url=run.current_url or "",
        current_test_code=run.current_test_code or "",
        completed_steps=run.completed_steps or 0,
        total_steps=run.total_steps or 0,
        testing_depth=run.testing_depth or "deep",
        control_state=run.control_state or "running",
        exploration_stop_reason=run.exploration_stop_reason or "",
        navigation_edges=run.navigation_edges or [],
        progress_percent=run.progress_percent,
        authorization_confirmed=run.authorization_confirmed,
        ai_provider_used=run.ai_provider_used or "",
        ai_model_used=run.ai_model_used or "",
        summary_text=run.summary_text or "",
        user_journeys=run.user_journeys or [],
        error_message=run.error_message or "",
        duration_seconds=run.duration_seconds,
        started_at=run.started_at,
        completed_at=run.completed_at,
        created_at=run.created_at,
        discovered_pages=[DiscoveredPageOut.model_validate(p) for p in run.discovered_pages],
        test_cases=[TestCaseOut.model_validate(tc) for tc in sorted(run.test_cases, key=lambda x: x.id)],
        screenshots=[ScreenshotOut.model_validate(s) for s in run.screenshots],
        run_logs=[RunLogOut.model_validate(lg) for lg in sorted(run.run_logs, key=lambda x: x.id)],
        counts=counts,
    )


@router.post("/test-runs/{run_id}/explore")
def start_explore(run_id: int, db: Session = Depends(get_db)):
    run = db.get(TestRun, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Test run not found")
    started = submit_job(f"explore:{run_id}", run_explore_agent, run_id)
    return {
        "run_id": run_id,
        "started": started,
        "message": "Exploration started." if started else "Exploration is already in progress.",
    }


@router.post("/test-runs/{run_id}/generate-tests")
def start_generate_tests(run_id: int, db: Session = Depends(get_db)):
    run = db.get(TestRun, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Test run not found")
    pages_count = db.query(func.count(DiscoveredPage.id)).filter(DiscoveredPage.test_run_id == run_id).scalar() or 0
    if pages_count == 0:
        raise HTTPException(status_code=400, detail="Run website exploration first before generating test cases.")
    started = submit_job(f"plan:{run_id}", run_test_planner_agent, run_id)
    return {
        "run_id": run_id,
        "started": started,
        "message": "Test generation started." if started else "Test generation is already in progress.",
    }


@router.post("/test-runs/{run_id}/execute")
def start_execute_tests(run_id: int, db: Session = Depends(get_db)):
    run = db.get(TestRun, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Test run not found")
    cases_count = db.query(func.count(TestCase.id)).filter(TestCase.test_run_id == run_id).scalar() or 0
    if cases_count == 0:
        raise HTTPException(status_code=400, detail="Generate test cases first before executing.")
    run.control_state = "running"
    db.commit()
    started = submit_job(f"exec:{run_id}", run_execution_agent, run_id)
    return {
        "run_id": run_id,
        "started": started,
        "message": "Playwright test execution started." if started else "Execution is already in progress.",
    }


@router.post("/test-runs/{run_id}/run-all")
def start_full_pipeline(run_id: int, db: Session = Depends(get_db)):
    run = db.get(TestRun, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Test run not found")
    run.control_state = "running"
    db.commit()
    started = submit_job(f"runall:{run_id}", _run_full_autonomous_pipeline, run_id)
    return {
        "run_id": run_id,
        "started": started,
        "message": "Autonomous pipeline (Explore -> Plan -> Execute) started." if started else "Pipeline already running.",
    }


@router.post("/test-runs/{run_id}/pause")
def pause_test_run(run_id: int, db: Session = Depends(get_db)):
    run = db.get(TestRun, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Test run not found")
    if run.status not in ("exploring", "executing", "generating_tests"):
        raise HTTPException(status_code=400, detail=f"Cannot pause run in status '{run.status}'.")
    run.control_state = "paused"
    db.commit()
    return {"run_id": run_id, "control_state": "paused", "message": "Pause requested — will pause after the current step."}


@router.post("/test-runs/{run_id}/resume")
def resume_test_run(run_id: int, db: Session = Depends(get_db)):
    run = db.get(TestRun, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Test run not found")
    run.control_state = "running"
    db.commit()
    return {"run_id": run_id, "control_state": "running", "message": "Run resumed."}


@router.post("/test-runs/{run_id}/cancel")
def cancel_test_run(run_id: int, db: Session = Depends(get_db)):
    run = db.get(TestRun, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Test run not found")
    run.control_state = "cancelled"
    if run.status in ("paused", "created"):
        run.status = "cancelled"
        run.current_phase = "Cancelled"
    db.commit()
    return {"run_id": run_id, "control_state": "cancelled", "message": "Cancellation requested."}


@router.get("/test-runs/{run_id}/results", response_model=list[TestResultOut])
def get_run_results(run_id: int, db: Session = Depends(get_db)):
    run = db.get(TestRun, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Test run not found")
    rows = (
        db.query(TestResult)
        .filter(TestResult.test_run_id == run_id)
        .order_by(TestResult.executed_at.desc())
        .all()
    )
    out = []
    for r in rows:
        tc = db.get(TestCase, r.test_case_id)
        out.append(
            TestResultOut(
                id=r.id,
                test_run_id=r.test_run_id,
                test_case_id=r.test_case_id,
                test_code=tc.test_code if tc else "",
                test_title=tc.title if tc else "",
                category=tc.category if tc else "",
                priority=tc.priority if tc else "",
                status=r.status,
                verification_class=r.verification_class or "",
                attempt_count=r.attempt_count or 1,
                classification_reason=r.classification_reason or "",
                actual_result=r.actual_result or "",
                error_message=r.error_message or "",
                duration_ms=r.duration_ms,
                step_logs=r.step_logs or [],
                console_errors=r.console_errors or [],
                network_errors=r.network_errors or [],
                screenshot_path=r.screenshot_path,
                is_retest=r.is_retest,
                executed_at=r.executed_at,
            )
        )
    return out


# --- Test Case Management ---

@router.patch("/test-cases/{test_case_id}", response_model=TestCaseOut)
def update_test_case(test_case_id: int, payload: TestCaseUpdate, db: Session = Depends(get_db)):
    tc = db.query(TestCase).options(selectinload(TestCase.steps)).filter(TestCase.id == test_case_id).first()
    if not tc:
        raise HTTPException(status_code=404, detail="Test case not found")
    if payload.approval_status is not None:
        tc.approval_status = payload.approval_status
        if payload.approval_status == "skipped":
            tc.execution_status = "Skipped"
        elif tc.execution_status == "Skipped":
            tc.execution_status = "Pending"
    if payload.priority is not None:
        tc.priority = payload.priority
    db.commit()
    db.refresh(tc)
    return TestCaseOut.model_validate(tc)


@router.post("/test-cases/{test_case_id}/rerun")
def rerun_single_test_case(test_case_id: int, db: Session = Depends(get_db)):
    tc = db.get(TestCase, test_case_id)
    if not tc:
        raise HTTPException(status_code=404, detail="Test case not found")
    run = db.get(TestRun, tc.test_run_id)
    project = db.get(Project, run.project_id) if run else None
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    def _job():
        s = SessionLocal()
        try:
            t = s.get(TestCase, test_case_id)
            if t:
                execute_single_test_case(s, t.test_run_id, project.url, t, is_retest=True)
        finally:
            s.close()

    started = submit_job(f"rerun_tc:{test_case_id}", _job)
    return {"test_case_id": test_case_id, "started": started}


# --- Bug Reports & Retesting ---

@router.get("/bugs", response_model=list[BugReportOut])
def list_bugs(
    run_id: Optional[int] = Query(default=None),
    severity: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(BugReport).options(selectinload(BugReport.retest_history))
    if run_id:
        q = q.filter(BugReport.test_run_id == run_id)
    if severity:
        q = q.filter(BugReport.severity == severity)
    if status:
        q = q.filter(BugReport.status == status)
    rows = q.order_by(BugReport.created_at.desc()).all()
    return [_bug_to_out(db, b) for b in rows]


@router.get("/bugs/{bug_id}", response_model=BugReportOut)
def get_bug(bug_id: int, db: Session = Depends(get_db)):
    bug = db.query(BugReport).options(selectinload(BugReport.retest_history)).filter(BugReport.id == bug_id).first()
    if not bug:
        raise HTTPException(status_code=404, detail="Bug report not found")
    return _bug_to_out(db, bug)


@router.patch("/bugs/{bug_id}", response_model=BugReportOut)
def update_bug(bug_id: int, payload: BugUpdate, db: Session = Depends(get_db)):
    bug = db.query(BugReport).options(selectinload(BugReport.retest_history)).filter(BugReport.id == bug_id).first()
    if not bug:
        raise HTTPException(status_code=404, detail="Bug report not found")
    if payload.status is not None:
        bug.status = payload.status
    if payload.severity is not None:
        bug.severity = payload.severity
    if payload.priority is not None:
        bug.priority = payload.priority
    db.commit()
    db.refresh(bug)
    return _bug_to_out(db, bug)


@router.post("/bugs/{bug_id}/retest")
def retest_bug(bug_id: int, db: Session = Depends(get_db)):
    bug = db.get(BugReport, bug_id)
    if not bug:
        raise HTTPException(status_code=404, detail="Bug report not found")
    if is_job_running(f"retest:{bug_id}"):
        return {"bug_id": bug_id, "started": False, "message": "Retest is already running."}
    bug.status = "Retesting"
    db.commit()
    started = submit_job(f"retest:{bug_id}", run_retest_agent, bug_id)
    return {
        "bug_id": bug_id,
        "bug_code": bug.bug_code,
        "started": started,
        "message": "Retest started in a fresh Chromium session.",
    }


@router.get("/retests")
def list_all_retests(db: Session = Depends(get_db)):
    rows = db.query(RetestHistory).order_by(RetestHistory.retested_at.desc()).limit(50).all()
    out = []
    for rh in rows:
        bug = db.get(BugReport, rh.bug_id)
        tc = db.get(TestCase, rh.test_case_id)
        out.append(
            {
                "id": rh.id,
                "bug_id": rh.bug_id,
                "bug_code": bug.bug_code if bug else "",
                "bug_title": bug.title if bug else "",
                "test_code": tc.test_code if tc else "",
                "previous_status": rh.previous_status,
                "latest_status": rh.latest_status,
                "bug_status_after": rh.bug_status_after,
                "is_fixed": rh.is_fixed,
                "notes": rh.notes,
                "screenshot_path": rh.screenshot_path,
                "duration_ms": rh.duration_ms,
                "retested_at": rh.retested_at.isoformat() if rh.retested_at else None,
            }
        )
    return out


# --- Reports & Exports ---

@router.get("/reports/{run_id}")
def get_report(run_id: int, db: Session = Depends(get_db)):
    data = build_report_data(db, run_id)
    if not data:
        raise HTTPException(status_code=404, detail="Test run not found")
    return data


@router.get("/reports/{run_id}/export/json")
def download_report_json(run_id: int, db: Session = Depends(get_db)):
    data = build_report_data(db, run_id)
    if not data:
        raise HTTPException(status_code=404, detail="Test run not found")
    return JSONResponse(
        content=json.loads(json.dumps(data, default=str)),
        headers={"Content-Disposition": f'attachment; filename="trustcase_report_run_{run_id}.json"'},
    )


@router.get("/reports/{run_id}/export/pdf")
def download_report_pdf(run_id: int, db: Session = Depends(get_db)):
    pdf_path = export_report_pdf(db, run_id)
    if not pdf_path or not pdf_path.exists():
        raise HTTPException(status_code=404, detail="Report could not be generated")
    return FileResponse(
        path=str(pdf_path),
        media_type="application/pdf",
        filename=f"trustcase_report_run_{run_id}.pdf",
    )


# --- Accuracy Evaluation ---

@router.get("/evaluation/{run_id}")
def get_run_evaluation(run_id: int, db: Session = Depends(get_db)):
    data = evaluate_run_accuracy(db, run_id)
    if not data:
        raise HTTPException(status_code=404, detail="Test run not found")
    return data
