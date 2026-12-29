"""SQLAlchemy ORM models for all TRUSTCASE AI tables."""
from __future__ import annotations

from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    url = Column(String(1000), nullable=False)
    description = Column(Text, nullable=False)
    objective = Column(Text, nullable=False, default="")
    instructions = Column(Text, nullable=True, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    test_runs = relationship("TestRun", back_populates="project", cascade="all, delete-orphan")


class TestRun(Base):
    __tablename__ = "test_runs"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    status = Column(String(50), nullable=False, default="created")
    # Status values: created, exploring, explored, generating_tests, tests_ready, executing, paused, cancelled, completed, failed
    current_phase = Column(String(80), nullable=False, default="Initialized")
    current_action = Column(String(500), nullable=True, default="")
    current_url = Column(String(1000), nullable=True, default="")
    current_test_code = Column(String(50), nullable=True, default="")
    completed_steps = Column(Integer, nullable=False, default=0)
    total_steps = Column(Integer, nullable=False, default=0)
    testing_depth = Column(String(30), nullable=False, default="deep")
    max_pages_limit = Column(Integer, nullable=False, default=15)
    max_depth_limit = Column(Integer, nullable=False, default=3)
    max_tests_limit = Column(Integer, nullable=False, default=16)
    control_state = Column(String(20), nullable=False, default="running")  # running, paused, cancelled
    exploration_stop_reason = Column(String(300), nullable=True, default="")
    navigation_edges = Column(JSON, nullable=True, default=list)
    progress_percent = Column(Integer, nullable=False, default=0)
    authorization_confirmed = Column(Boolean, nullable=False, default=False)
    ai_provider_used = Column(String(50), nullable=True, default="")
    ai_model_used = Column(String(120), nullable=True, default="")
    summary_text = Column(Text, nullable=True, default="")
    user_journeys = Column(JSON, nullable=True, default=list)
    error_message = Column(Text, nullable=True, default="")
    duration_seconds = Column(Float, nullable=False, default=0.0)
    started_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    project = relationship("Project", back_populates="test_runs")
    discovered_pages = relationship("DiscoveredPage", back_populates="test_run", cascade="all, delete-orphan")
    test_cases = relationship("TestCase", back_populates="test_run", cascade="all, delete-orphan")
    test_results = relationship("TestResult", back_populates="test_run", cascade="all, delete-orphan")
    bug_reports = relationship("BugReport", back_populates="test_run", cascade="all, delete-orphan")
    screenshots = relationship("Screenshot", back_populates="test_run", cascade="all, delete-orphan")
    run_logs = relationship("RunLog", back_populates="test_run", cascade="all, delete-orphan")


class DiscoveredPage(Base):
    __tablename__ = "discovered_pages"

    id = Column(Integer, primary_key=True, index=True)
    test_run_id = Column(Integer, ForeignKey("test_runs.id", ondelete="CASCADE"), nullable=False, index=True)
    url = Column(String(1000), nullable=False)
    title = Column(String(300), nullable=True, default="")
    http_status = Column(Integer, nullable=True)
    depth = Column(Integer, nullable=False, default=0)
    content_hash = Column(String(64), nullable=True, default="")
    page_type = Column(String(80), nullable=True, default="general")
    summary = Column(Text, nullable=True, default="")
    forms_count = Column(Integer, nullable=False, default=0)
    links_count = Column(Integer, nullable=False, default=0)
    buttons_count = Column(Integer, nullable=False, default=0)
    inputs_count = Column(Integer, nullable=False, default=0)
    console_errors = Column(JSON, nullable=True, default=list)
    network_errors = Column(JSON, nullable=True, default=list)
    aria_snapshot = Column(Text, nullable=True, default="")
    screenshot_path = Column(String(500), nullable=True)
    discovered_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    test_run = relationship("TestRun", back_populates="discovered_pages")
    elements = relationship("DiscoveredElement", back_populates="page", cascade="all, delete-orphan")


class DiscoveredElement(Base):
    __tablename__ = "discovered_elements"

    id = Column(Integer, primary_key=True, index=True)
    page_id = Column(Integer, ForeignKey("discovered_pages.id", ondelete="CASCADE"), nullable=False, index=True)
    element_type = Column(String(60), nullable=False)  # link, button, input, select, form, heading
    role = Column(String(80), nullable=True, default="")
    label = Column(String(300), nullable=True, default="")
    text = Column(String(300), nullable=True, default="")
    input_type = Column(String(60), nullable=True, default="")
    name_attr = Column(String(200), nullable=True, default="")
    href = Column(String(1000), nullable=True, default="")
    selector = Column(String(500), nullable=True, default="")
    is_visible = Column(Boolean, nullable=False, default=True)
    is_required = Column(Boolean, nullable=False, default=False)
    is_disabled = Column(Boolean, nullable=False, default=False)
    test_id = Column(String(200), nullable=True, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    page = relationship("DiscoveredPage", back_populates="elements")


class TestCase(Base):
    __tablename__ = "test_cases"

    id = Column(Integer, primary_key=True, index=True)
    test_run_id = Column(Integer, ForeignKey("test_runs.id", ondelete="CASCADE"), nullable=False, index=True)
    test_code = Column(String(50), nullable=False)  # e.g., TC-001
    title = Column(String(300), nullable=False)
    description = Column(Text, nullable=False)
    test_objective = Column(Text, nullable=True, default="")
    preconditions = Column(Text, nullable=True, default="")
    test_data = Column(JSON, nullable=True, default=dict)
    expected_result = Column(Text, nullable=False)
    verification_method = Column(String(200), nullable=True, default="DOM & HTTP assertion")
    expectation_uncertain = Column(Boolean, nullable=False, default=False)
    priority = Column(String(30), nullable=False, default="Medium")  # Critical, High, Medium, Low
    priority_reason = Column(Text, nullable=True, default="")
    dependencies = Column(JSON, nullable=True, default=list)
    verification_conditions = Column(JSON, nullable=True, default=list)
    is_regression = Column(Boolean, nullable=False, default=False)
    category = Column(String(60), nullable=False, default="Functional testing")
    target_url = Column(String(1000), nullable=True, default="")
    approval_status = Column(String(30), nullable=False, default="approved")  # pending, approved, skipped
    execution_status = Column(String(40), nullable=False, default="Pending")
    # Pending, Running, Passed, Failed, Needs Review, Blocked, Automation Error, Skipped
    source_provider = Column(String(60), nullable=True, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    test_run = relationship("TestRun", back_populates="test_cases")
    steps = relationship("TestStep", back_populates="test_case", cascade="all, delete-orphan", order_by="TestStep.step_order")
    results = relationship("TestResult", back_populates="test_case", cascade="all, delete-orphan")
    bug_reports = relationship("BugReport", back_populates="test_case", cascade="all, delete-orphan")


class TestStep(Base):
    __tablename__ = "test_steps"

    id = Column(Integer, primary_key=True, index=True)
    test_case_id = Column(Integer, ForeignKey("test_cases.id", ondelete="CASCADE"), nullable=False, index=True)
    step_order = Column(Integer, nullable=False)
    action = Column(String(60), nullable=False)
    # Actions: navigate, fill, click, press, assert_text, assert_not_text, assert_url, assert_no_404,
    #          assert_element_visible, assert_cart_math, assert_console_clean, wait
    description = Column(String(500), nullable=False)
    locator_type = Column(String(40), nullable=True, default="")  # role, label, placeholder, text, css
    locator_value = Column(String(400), nullable=True, default="")
    locator_role = Column(String(80), nullable=True, default="")
    value = Column(String(500), nullable=True, default="")
    expected = Column(String(500), nullable=True, default="")

    test_case = relationship("TestCase", back_populates="steps")


class TestResult(Base):
    __tablename__ = "test_results"

    id = Column(Integer, primary_key=True, index=True)
    test_run_id = Column(Integer, ForeignKey("test_runs.id", ondelete="CASCADE"), nullable=False, index=True)
    test_case_id = Column(Integer, ForeignKey("test_cases.id", ondelete="CASCADE"), nullable=False, index=True)
    status = Column(String(40), nullable=False)
    # Passed, Failed, Needs Review, Blocked, Automation Error, Skipped
    verification_class = Column(String(60), nullable=True, default="")
    # Confirmed bug, Potential bug, Automation error, Environment or network error, Passed, Skipped
    attempt_count = Column(Integer, nullable=False, default=1)
    classification_reason = Column(Text, nullable=True, default="")
    actual_result = Column(Text, nullable=True, default="")
    error_message = Column(Text, nullable=True, default="")
    duration_ms = Column(Integer, nullable=False, default=0)
    step_logs = Column(JSON, nullable=True, default=list)
    console_errors = Column(JSON, nullable=True, default=list)
    network_errors = Column(JSON, nullable=True, default=list)
    screenshot_path = Column(String(500), nullable=True)
    is_retest = Column(Boolean, nullable=False, default=False)
    executed_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    test_run = relationship("TestRun", back_populates="test_results")
    test_case = relationship("TestCase", back_populates="results")


class BugReport(Base):
    __tablename__ = "bug_reports"

    id = Column(Integer, primary_key=True, index=True)
    bug_code = Column(String(50), nullable=False, unique=True, index=True)  # e.g., BUG-001
    test_run_id = Column(Integer, ForeignKey("test_runs.id", ondelete="CASCADE"), nullable=False, index=True)
    test_case_id = Column(Integer, ForeignKey("test_cases.id", ondelete="CASCADE"), nullable=False, index=True)
    test_result_id = Column(Integer, ForeignKey("test_results.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(300), nullable=False)
    severity = Column(String(30), nullable=False, default="Medium")  # Critical, High, Medium, Low
    priority = Column(String(30), nullable=False, default="Medium")
    severity_rationale = Column(Text, nullable=True, default="")
    affected_page = Column(String(1000), nullable=False)
    description = Column(Text, nullable=False)
    steps_to_reproduce = Column(JSON, nullable=False, default=list)
    expected_behaviour = Column(Text, nullable=False)
    actual_behaviour = Column(Text, nullable=False)
    screenshot_path = Column(String(500), nullable=True)
    original_screenshot_path = Column(String(500), nullable=True)
    console_errors = Column(JSON, nullable=True, default=list)
    execution_logs = Column(JSON, nullable=True, default=list)
    evidence_notes = Column(Text, nullable=True, default="")
    confidence_score = Column(Integer, nullable=False, default=0)
    verification_status = Column(String(60), nullable=False, default="Potential bug")
    # Confirmed bug, Potential bug
    reproduced_count = Column(Integer, nullable=False, default=1)
    status = Column(String(30), nullable=False, default="Open")
    # Open, Fixed, Retesting, Verified, Reopened
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    test_run = relationship("TestRun", back_populates="bug_reports")
    test_case = relationship("TestCase", back_populates="bug_reports")
    retest_history = relationship("RetestHistory", back_populates="bug_report", cascade="all, delete-orphan", order_by="RetestHistory.retested_at.desc()")


class Screenshot(Base):
    __tablename__ = "screenshots"

    id = Column(Integer, primary_key=True, index=True)
    test_run_id = Column(Integer, ForeignKey("test_runs.id", ondelete="CASCADE"), nullable=False, index=True)
    test_case_id = Column(Integer, ForeignKey("test_cases.id", ondelete="SET NULL"), nullable=True)
    page_url = Column(String(1000), nullable=True, default="")
    caption = Column(String(300), nullable=True, default="")
    stage = Column(String(40), nullable=False, default="explore")  # explore, execute, bug, retest
    file_path = Column(String(500), nullable=False)  # relative URL path e.g. /screenshots/xxx.png
    captured_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    test_run = relationship("TestRun", back_populates="screenshots")


class RetestHistory(Base):
    __tablename__ = "retest_history"

    id = Column(Integer, primary_key=True, index=True)
    bug_id = Column(Integer, ForeignKey("bug_reports.id", ondelete="CASCADE"), nullable=False, index=True)
    test_case_id = Column(Integer, ForeignKey("test_cases.id", ondelete="CASCADE"), nullable=False)
    previous_status = Column(String(40), nullable=False)
    latest_status = Column(String(40), nullable=False)
    bug_status_after = Column(String(30), nullable=False)
    is_fixed = Column(Boolean, nullable=False, default=False)
    notes = Column(Text, nullable=True, default="")
    screenshot_path = Column(String(500), nullable=True)
    duration_ms = Column(Integer, nullable=False, default=0)
    retested_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    bug_report = relationship("BugReport", back_populates="retest_history")


class RunLog(Base):
    __tablename__ = "run_logs"

    id = Column(Integer, primary_key=True, index=True)
    test_run_id = Column(Integer, ForeignKey("test_runs.id", ondelete="CASCADE"), nullable=False, index=True)
    agent = Column(String(60), nullable=False, default="System")
    level = Column(String(20), nullable=False, default="info")  # info, success, warning, error
    message = Column(Text, nullable=False)
    timestamp = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    test_run = relationship("TestRun", back_populates="run_logs")


class DashboardState(Base):
    """Stores non-destructive reset baselines for the Overview dashboard.

    Historical test runs, projects, cases, bug reports, screenshots, and logs
    are never deleted when the dashboard counter and activity feed are reset.
    """

    __tablename__ = "dashboard_state"

    id = Column(Integer, primary_key=True, default=1)
    last_reset_run_id = Column(Integer, nullable=False, default=0)
    last_reset_log_id = Column(Integer, nullable=False, default=0)
    reset_at = Column(DateTime(timezone=True), nullable=True)
