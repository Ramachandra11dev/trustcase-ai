"""Pydantic schemas for API requests, responses, and strict LLM JSON validation."""
from __future__ import annotations

from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


# --- LLM Output Validation Schemas ---

AllowedAction = Literal[
    "navigate",
    "reload",
    "go_back",
    "fill",
    "click",
    "press",
    "select",
    "assert_text",
    "assert_not_text",
    "assert_url",
    "assert_no_404",
    "assert_element_visible",
    "assert_cart_math",
    "assert_cart_count",
    "assert_input_type",
    "assert_console_clean",
    "wait",
]

AllowedCategory = Literal[
    "Positive testing",
    "Negative testing",
    "Boundary testing",
    "Edge-case testing",
    "Form validation",
    "Navigation testing",
    "State transition testing",
    "Multi-step workflow",
    "Session testing",
    "Persistence testing",
    "Regression testing",
    "Functional testing",
]

AllowedPriority = Literal["Critical", "High", "Medium", "Low"]


class GeneratedStep(BaseModel):
    action: AllowedAction
    description: str = Field(..., min_length=2, max_length=500)
    locator_type: str = Field(default="", max_length=40)
    locator_value: str = Field(default="", max_length=400)
    locator_role: str = Field(default="", max_length=80)
    value: str = Field(default="", max_length=500)
    expected: str = Field(default="", max_length=500)


class GeneratedTestCase(BaseModel):
    title: str = Field(..., min_length=3, max_length=300)
    description: str = Field(..., min_length=5, max_length=1000)
    test_objective: str = Field(default="", max_length=600)
    preconditions: str = Field(default="Website is running and accessible.")
    test_data: dict = Field(default_factory=dict)
    expected_result: str = Field(..., min_length=3, max_length=1000)
    verification_method: str = Field(default="DOM & HTTP assertion", max_length=200)
    verification_conditions: list[str] = Field(default_factory=list)
    dependencies: list[str] = Field(default_factory=list)
    priority_reason: str = Field(default="", max_length=400)
    is_regression: bool = Field(default=False)
    expectation_uncertain: bool = Field(default=False)
    priority: AllowedPriority = "Medium"
    category: AllowedCategory = "Functional testing"
    target_url: str = Field(default="", max_length=1000)
    steps: list[GeneratedStep] = Field(..., min_length=1, max_length=20)


class GeneratedTestSuite(BaseModel):
    user_journeys: list[str] = Field(default_factory=list)
    test_cases: list[GeneratedTestCase] = Field(..., min_length=1, max_length=30)


# --- Project Schemas ---

class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    url: str = Field(..., min_length=7, max_length=1000)
    description: str = Field(..., min_length=10, max_length=3000)
    objective: str = Field(default="", max_length=2000)
    instructions: str = Field(default="", max_length=2000)

    @field_validator("url")
    @classmethod
    def validate_http_url(cls, v: str) -> str:
        val = v.strip()
        if not (val.startswith("http://") or val.startswith("https://")):
            raise ValueError("URL must start with http:// or https://")
        return val


class ProjectOut(BaseModel):
    id: int
    name: str
    url: str
    description: str
    objective: str
    instructions: Optional[str] = ""
    created_at: datetime
    updated_at: datetime
    run_count: int = 0

    model_config = {"from_attributes": True}


# --- Test Run Schemas ---

class TestRunCreate(BaseModel):
    project_id: Optional[int] = None
    # Allow creating project + run in a single step from the New Test form
    name: Optional[str] = None
    url: Optional[str] = None
    description: Optional[str] = ""
    objective: Optional[str] = ""
    instructions: Optional[str] = ""
    testing_depth: Literal["quick", "standard", "deep", "exhaustive"] = "deep"
    max_pages: Optional[int] = Field(default=None, ge=1, le=25)
    max_depth: Optional[int] = Field(default=None, ge=0, le=5)
    max_tests: Optional[int] = Field(default=None, ge=1, le=30)
    authorization_confirmed: bool = Field(
        ..., description="User confirms they own or have permission to test the target URL"
    )
    auto_start: bool = Field(default=False)
    run_all: bool = Field(default=False)


class DiscoveredElementOut(BaseModel):
    id: int
    element_type: str
    role: str
    label: str
    text: str
    input_type: str
    name_attr: str
    href: str
    selector: str
    is_visible: bool
    is_required: bool
    is_disabled: bool = False
    test_id: str = ""

    model_config = {"from_attributes": True}


class DiscoveredPageOut(BaseModel):
    id: int
    url: str
    title: str
    http_status: Optional[int]
    depth: int = 0
    content_hash: Optional[str] = ""
    page_type: str
    summary: str
    forms_count: int
    links_count: int
    buttons_count: int
    inputs_count: int
    console_errors: list
    network_errors: list
    aria_snapshot: Optional[str] = ""
    screenshot_path: Optional[str]
    discovered_at: datetime
    elements: list[DiscoveredElementOut] = []

    model_config = {"from_attributes": True}


class RunLogOut(BaseModel):
    id: int
    agent: str
    level: str
    message: str
    timestamp: datetime

    model_config = {"from_attributes": True}


class ScreenshotOut(BaseModel):
    id: int
    test_case_id: Optional[int]
    page_url: str
    caption: str
    stage: str
    file_path: str
    captured_at: datetime

    model_config = {"from_attributes": True}


class TestStepOut(BaseModel):
    id: int
    step_order: int
    action: str
    description: str
    locator_type: str
    locator_value: str
    locator_role: str
    value: str
    expected: str

    model_config = {"from_attributes": True}


class TestCaseOut(BaseModel):
    id: int
    test_run_id: int
    test_code: str
    title: str
    description: str
    test_objective: Optional[str] = ""
    preconditions: str
    test_data: Optional[dict] = {}
    expected_result: str
    verification_method: Optional[str] = "DOM & HTTP assertion"
    expectation_uncertain: bool
    priority: str
    priority_reason: Optional[str] = ""
    dependencies: Optional[list] = []
    verification_conditions: Optional[list] = []
    is_regression: bool = False
    category: str
    target_url: str
    approval_status: str
    execution_status: str
    source_provider: str
    created_at: datetime
    steps: list[TestStepOut] = []

    model_config = {"from_attributes": True}


class TestCaseUpdate(BaseModel):
    approval_status: Optional[Literal["pending", "approved", "skipped"]] = None
    priority: Optional[AllowedPriority] = None


class TestResultOut(BaseModel):
    id: int
    test_run_id: int
    test_case_id: int
    test_code: str = ""
    test_title: str = ""
    category: str = ""
    priority: str = ""
    status: str
    verification_class: Optional[str] = ""
    attempt_count: int = 1
    classification_reason: str
    actual_result: str
    error_message: str
    duration_ms: int
    step_logs: list
    console_errors: list
    network_errors: list
    screenshot_path: Optional[str]
    is_retest: bool
    executed_at: datetime

    model_config = {"from_attributes": True}


class RetestHistoryOut(BaseModel):
    id: int
    bug_id: int
    test_case_id: int
    previous_status: str
    latest_status: str
    bug_status_after: str
    is_fixed: bool
    notes: str
    screenshot_path: Optional[str]
    duration_ms: int
    retested_at: datetime

    model_config = {"from_attributes": True}


class BugReportOut(BaseModel):
    id: int
    bug_code: str
    test_run_id: int
    test_case_id: int
    test_code: str = ""
    test_title: str = ""
    project_name: str = ""
    test_result_id: Optional[int]
    title: str
    severity: str
    priority: str
    severity_rationale: str
    affected_page: str
    description: str
    steps_to_reproduce: list
    expected_behaviour: str
    actual_behaviour: str
    screenshot_path: Optional[str]
    original_screenshot_path: Optional[str] = None
    console_errors: list = []
    execution_logs: list = []
    evidence_notes: str
    confidence_score: int = 0
    verification_status: str = "Potential bug"
    reproduced_count: int = 1
    status: str
    created_at: datetime
    updated_at: datetime
    retest_history: list[RetestHistoryOut] = []

    model_config = {"from_attributes": True}


class BugUpdate(BaseModel):
    status: Optional[
        Literal[
            "Open",
            "Fixed",
            "Retesting",
            "Verified",
            "Verified Fixed",
            "Still Unresolved",
            "Needs Investigation",
            "Reopened",
        ]
    ] = None
    severity: Optional[Literal["Critical", "High", "Medium", "Low"]] = None
    priority: Optional[Literal["Critical", "High", "Medium", "Low"]] = None


class TestRunSummaryOut(BaseModel):
    id: int
    project_id: int
    project_name: str
    project_url: str
    status: str
    current_phase: str
    current_action: str
    current_url: Optional[str] = ""
    current_test_code: Optional[str] = ""
    completed_steps: int = 0
    total_steps: int = 0
    testing_depth: Optional[str] = "deep"
    control_state: Optional[str] = "running"
    exploration_stop_reason: Optional[str] = ""
    navigation_edges: Optional[list] = []
    progress_percent: int
    ai_provider_used: str
    ai_model_used: str
    duration_seconds: float
    pages_count: int = 0
    test_cases_count: int = 0
    passed_count: int = 0
    failed_count: int = 0
    skipped_count: int = 0
    bugs_count: int = 0
    created_at: datetime
    completed_at: Optional[datetime]


class TestRunDetailOut(BaseModel):
    id: int
    project_id: int
    project: ProjectOut
    status: str
    current_phase: str
    current_action: str
    current_url: Optional[str] = ""
    current_test_code: Optional[str] = ""
    completed_steps: int = 0
    total_steps: int = 0
    testing_depth: Optional[str] = "deep"
    control_state: Optional[str] = "running"
    exploration_stop_reason: Optional[str] = ""
    navigation_edges: Optional[list] = []
    progress_percent: int
    authorization_confirmed: bool
    ai_provider_used: str
    ai_model_used: str
    summary_text: str
    user_journeys: list
    error_message: str
    duration_seconds: float
    started_at: Optional[datetime]
    completed_at: Optional[datetime]
    created_at: datetime
    discovered_pages: list[DiscoveredPageOut] = []
    test_cases: list[TestCaseOut] = []
    screenshots: list[ScreenshotOut] = []
    run_logs: list[RunLogOut] = []
    counts: dict = {}
