"""Agent 4: Bug Detection Agent - Verifies failures, scores confidence, and files evidence-backed reports."""
from __future__ import annotations

from sqlalchemy.orm import Session

from app.models import BugReport, TestCase, TestResult


def _determine_severity(test_case: TestCase, failure_type: str, detail: str) -> tuple[str, str, str]:
    """Assign Severity, Priority, and transparent rationale based on impact."""
    blob = f"{test_case.title} {test_case.category} {detail}".lower()
    if any(k in blob for k in ("cart total", "price", "checkout", "payment", "math mismatch", "crash")):
        return (
            "Critical",
            "Critical",
            "Incorrect pricing/cart total calculation directly impacts financial accuracy and customer trust.",
        )
    if any(k in blob for k in ("404", "broken link", "page not found", "registration", "invalid email", "validation")):
        return (
            "High",
            "High",
            "Broken navigation or missing form validation disrupts core user flows or accepts invalid input.",
        )
    if any(k in blob for k in ("search", "filter", "console error")):
        return (
            "Medium",
            "High" if "search" in blob else "Medium",
            "Unexpected search/runtime behaviour degrades usability and product discovery.",
        )
    return (
        test_case.priority if test_case.priority in ("Critical", "High", "Medium", "Low") else "Low",
        "Medium",
        f"Defect detected during {test_case.category.lower()} ({failure_type}).",
    )


def compute_confidence_score(
    result: TestResult,
    reproduced_count: int,
    verification_attempts: int,
) -> tuple[int, str]:
    """Compute a transparent evidence-based confidence score (0-100) and verification label."""
    score = 0
    # 1. All preceding browser actions executed before the assertion failed
    step_logs = result.step_logs or []
    passed_actions = sum(1 for s in step_logs if s.get("status") == "passed")
    if passed_actions > 0:
        score += 35

    # 2. Independent verification reproduction
    if reproduced_count >= 2 and verification_attempts >= 2:
        score += 35
    elif reproduced_count == 1 and verification_attempts == 1:
        score += 15  # Unverified single run
    else:
        score += 5  # Failed once, passed on verification (flaky / potential bug)

    # 3. Direct deterministic evidence (HTTP status / math mismatch / console errors)
    blob = f"{result.actual_result} {result.error_message}".lower()
    if any(k in blob for k in ("http 404", "math mismatch", "forbidden text", "was not found", "console error")):
        score += 18
    elif result.network_errors or result.console_errors:
        score += 12

    # 4. Screenshot evidence captured
    if result.screenshot_path:
        score += 12

    # Penalty if unrelated server 5xx noise occurred
    if any("http 5" in err.lower() for err in (result.network_errors or [])):
        score -= 15

    score = max(0, min(100, score))
    verification_status = "Confirmed bug" if (reproduced_count >= 2 or score >= 75) else "Potential bug"
    if verification_attempts >= 2 and reproduced_count < 2:
        verification_status = "Potential bug"
    return score, verification_status


def _next_bug_code(db: Session) -> str:
    last = db.query(BugReport).order_by(BugReport.id.desc()).first()
    next_num = (last.id + 1) if last else 1
    return f"BUG-{next_num:03d}"


def analyze_and_record_bug(
    db: Session,
    run_id: int,
    test_case: TestCase,
    result: TestResult,
    *,
    reproduced_count: int = 1,
    verification_attempts: int = 1,
    original_screenshot_path: str | None = None,
) -> BugReport | None:
    """Create an evidence-backed BugReport ONLY for verified/potential application failures."""
    if result.status != "Failed":
        return None

    confidence, verification_status = compute_confidence_score(
        result, reproduced_count, verification_attempts
    )

    # Preserve original evidence when an identical bug already exists in the same run
    existing = (
        db.query(BugReport)
        .filter(BugReport.test_run_id == run_id, BugReport.test_case_id == test_case.id)
        .first()
    )
    if existing:
        existing.reproduced_count = max(existing.reproduced_count or 1, reproduced_count)
        existing.confidence_score = max(existing.confidence_score or 0, confidence)
        if verification_status == "Confirmed bug":
            existing.verification_status = "Confirmed bug"
        if not existing.original_screenshot_path and original_screenshot_path:
            existing.original_screenshot_path = original_screenshot_path
        db.commit()
        return existing

    severity, priority, rationale = _determine_severity(
        test_case, test_case.category, f"{result.actual_result} {result.error_message}"
    )

    steps_to_repro = [f"{s.step_order}. {s.description}" for s in test_case.steps]
    evidence_parts = [
        f"Verification: {verification_status} ({reproduced_count}/{verification_attempts} reproductions, confidence {confidence}/100)."
    ]
    if result.console_errors:
        evidence_parts.append(
            f"Console errors ({len(result.console_errors)}): " + " | ".join(result.console_errors[:3])
        )
    if result.network_errors:
        evidence_parts.append(
            f"Network errors ({len(result.network_errors)}): " + " | ".join(result.network_errors[:3])
        )
    if result.screenshot_path:
        evidence_parts.append("Visual screenshot evidence captured.")

    bug = BugReport(
        bug_code=_next_bug_code(db),
        test_run_id=run_id,
        test_case_id=test_case.id,
        test_result_id=result.id,
        title=f"{test_case.title} — Defect Detected",
        severity=severity,
        priority=priority,
        severity_rationale=rationale,
        affected_page=test_case.target_url or "Unknown page",
        description=f"Autonomous test {test_case.test_code} failed expectation check during {test_case.category.lower()}.",
        steps_to_reproduce=steps_to_repro,
        expected_behaviour=test_case.expected_result,
        actual_behaviour=result.actual_result or result.error_message or "Observed behaviour did not match expectation.",
        screenshot_path=original_screenshot_path or result.screenshot_path,
        original_screenshot_path=original_screenshot_path or result.screenshot_path,
        console_errors=list(result.console_errors or [])[:15],
        execution_logs=list(result.step_logs or [])[:30],
        evidence_notes=" ".join(evidence_parts),
        confidence_score=confidence,
        verification_status=verification_status,
        reproduced_count=reproduced_count,
        status="Open",
    )
    db.add(bug)
    db.commit()
    db.refresh(bug)
    return bug
