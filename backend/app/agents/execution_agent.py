"""Agent 3: Execution Agent - Reliable Playwright execution, smart waits, retries & bug verification."""
from __future__ import annotations

import logging
import re
import time
from datetime import datetime, timezone

from playwright.sync_api import Locator, Page, TimeoutError as PlaywrightTimeoutError, expect
from sqlalchemy.orm import Session

from app.agents.bug_detection_agent import analyze_and_record_bug
from app.agents.log_helper import add_run_log, update_run_progress
from app.browser.manager import browser_session, save_screenshot
from app.browser.safety import is_action_blocked, is_same_origin, redact_sensitive, validate_target_url
from app.config import settings
from app.database.session import SessionLocal
from app.models import Project, Screenshot, TestCase, TestResult, TestRun, TestStep

logger = logging.getLogger("trustcase.execute")

ENV_ERROR_MARKERS = (
    "net::err_",
    "econnrefused",
    "connection refused",
    "connection reset",
    "ns_error_",
    "name_not_resolved",
    "timed out",
    "dns",
    "target closed",
)


class AssertionFailure(Exception):
    """Raised when an application expectation clearly fails (app defect candidate)."""


class SafetyBlockedError(Exception):
    """Raised when a step violates browser safety guardrails."""


class EnvironmentNetworkError(Exception):
    """Raised when the target server or network is unreachable/unstable (not an app bug)."""


def _resolve_locator(page: Page, step: TestStep) -> Locator:
    """Resolve elements using accessibility-first hierarchy before stable CSS fallback."""
    ltype = (step.locator_type or "").lower()
    lval = (step.locator_value or "").strip()
    lrole = (step.locator_role or "").strip()

    if ltype == "role" and lrole:
        return (
            page.get_by_role(lrole, name=re.compile(re.escape(lval), re.I)).first
            if lval
            else page.get_by_role(lrole).first
        )
    if ltype == "label" and lval:
        return page.get_by_label(re.compile(re.escape(lval), re.I)).first
    if ltype == "placeholder" and lval:
        return page.get_by_placeholder(re.compile(re.escape(lval), re.I)).first
    if ltype == "testid" and lval:
        return page.get_by_test_id(lval).first
    if ltype == "text" and lval:
        return page.get_by_text(re.compile(re.escape(lval), re.I)).first
    if ltype == "css" and lval:
        return page.locator(lval).first
    if lval:
        return page.get_by_text(re.compile(re.escape(lval), re.I)).first
    raise ValueError(f"Step '{step.description}' has no usable locator.")


def _parse_money(text: str) -> float | None:
    match = re.search(r"\$?\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)", text or "")
    if not match:
        return None
    return float(match.group(1).replace(",", ""))


def _is_env_error_text(text: str) -> bool:
    low = (text or "").lower()
    return any(m in low for m in ENV_ERROR_MARKERS)


def _run_browser_attempt(
    run_id: int,
    base_url: str,
    test_case: TestCase,
    *,
    shot_tag: str,
) -> dict:
    """Run one clean isolated Playwright attempt and return structured outcome + evidence."""
    start_ts = time.monotonic()
    step_logs: list[dict] = []
    console_errors: list[str] = []
    network_errors: list[str] = []
    last_http_status: int | None = None
    last_url: str = test_case.target_url or base_url

    status = "Passed"
    verification_class = "Passed"
    classification_reason = "All test steps and deterministic assertions passed in Chromium."
    actual_result = test_case.expected_result
    error_message = ""
    shot_path = ""

    with browser_session() as (_context, page, _engine):
        try:
            page.on(
                "console",
                lambda msg: console_errors.append(msg.text[:300]) if msg.type == "error" else None,
            )
            page.on(
                "response",
                lambda resp: (
                    network_errors.append(f"HTTP {resp.status} - {resp.url[:180]}")
                    if resp.status >= 400 and is_same_origin(base_url, resp.url)
                    else None
                ),
            )

            def _track_main_response(resp):
                nonlocal last_http_status
                if resp.request.resource_type == "document" and is_same_origin(base_url, resp.url):
                    last_http_status = resp.status

            page.on("response", _track_main_response)

            steps = sorted(test_case.steps, key=lambda s: s.step_order)[: settings.MAX_ACTIONS_PER_TEST]
            for step in steps:
                blocked, reason = is_action_blocked(f"{step.description} {step.locator_value} {step.value}")
                if blocked:
                    raise SafetyBlockedError(reason)

                action = step.action
                safe_val = redact_sensitive(step.value or "", f"{step.locator_value} {step.description}")
                step_entry = {
                    "order": step.step_order,
                    "action": action,
                    "description": step.description,
                    "value": safe_val,
                    "status": "passed",
                    "detail": "",
                }

                if action == "navigate":
                    target = (step.value or test_case.target_url or base_url).strip()
                    valid, msg = validate_target_url(target)
                    if not valid:
                        raise SafetyBlockedError(msg)
                    if not is_same_origin(base_url, target):
                        raise SafetyBlockedError(f"Blocked cross-origin navigation to {target}.")
                    try:
                        resp = page.goto(target, wait_until="domcontentloaded", timeout=settings.BROWSER_TIMEOUT_MS)
                    except Exception as nav_exc:  # noqa: BLE001
                        if _is_env_error_text(str(nav_exc)):
                            raise EnvironmentNetworkError(f"Could not reach {target}: {nav_exc}") from nav_exc
                        raise
                    try:
                        page.wait_for_load_state("networkidle", timeout=4000)
                    except PlaywrightTimeoutError:
                        pass
                    last_http_status = resp.status if resp else last_http_status
                    last_url = page.url
                    step_entry["detail"] = f"Loaded {page.url} (HTTP {last_http_status})"

                elif action == "fill":
                    loc = _resolve_locator(page, step)
                    loc.wait_for(state="visible", timeout=settings.BROWSER_TIMEOUT_MS)
                    if not loc.is_enabled():
                        raise AssertionFailure(f"Input '{step.locator_value}' is visible but disabled.")
                    loc.fill(step.value or "")
                    step_entry["detail"] = f"Filled '{step.locator_value}' with '{safe_val}'"

                elif action == "click":
                    loc = _resolve_locator(page, step)
                    loc.wait_for(state="visible", timeout=settings.BROWSER_TIMEOUT_MS)
                    if not loc.is_enabled():
                        raise AssertionFailure(f"Control '{step.locator_value}' is visible but disabled.")
                    loc.click()
                    try:
                        page.wait_for_load_state("domcontentloaded", timeout=3000)
                        page.wait_for_load_state("networkidle", timeout=3000)
                    except PlaywrightTimeoutError:
                        pass
                    last_url = page.url
                    step_entry["detail"] = f"Clicked '{step.locator_value}' (now at {page.url})"

                elif action == "press":
                    page.keyboard.press(step.value or "Enter")
                    try:
                        page.wait_for_load_state("networkidle", timeout=3000)
                    except PlaywrightTimeoutError:
                        pass
                    step_entry["detail"] = f"Pressed key '{step.value or 'Enter'}'"

                elif action == "select":
                    loc = _resolve_locator(page, step)
                    loc.wait_for(state="visible", timeout=settings.BROWSER_TIMEOUT_MS)
                    loc.select_option(step.value or "")
                    step_entry["detail"] = f"Selected '{step.value}'"

                elif action == "wait":
                    ms = min(int(step.value or "500"), 3000)
                    page.wait_for_timeout(ms)
                    step_entry["detail"] = f"Explicit wait step ({ms}ms)"

                elif action == "assert_element_visible":
                    loc = _resolve_locator(page, step)
                    try:
                        expect(loc).to_be_visible(timeout=5000)
                    except AssertionError as exc:
                        raise AssertionFailure(
                            f"Expected element '{step.locator_value}' to be visible, but it was not."
                        ) from exc
                    step_entry["detail"] = f"Element '{step.locator_value}' is visible."

                elif action == "assert_url":
                    expected_url = (step.expected or step.value or "").strip()
                    try:
                        expect(page).to_have_url(re.compile(re.escape(expected_url), re.I), timeout=4000)
                    except AssertionError as exc:
                        raise AssertionFailure(
                            f"Expected URL containing '{expected_url}', but got '{page.url}'."
                        ) from exc
                    step_entry["detail"] = f"URL matched '{expected_url}' ({page.url})."

                elif action == "assert_no_404":
                    if last_http_status and last_http_status >= 500:
                        raise EnvironmentNetworkError(
                            f"Server error HTTP {last_http_status} returned by {page.url}."
                        )
                    body_text = (page.inner_text("body") or "").lower()
                    title_text = (page.title() or "").lower()
                    if (last_http_status and last_http_status == 404) or (
                        "404" in title_text or "page not found" in body_text or "not found" in title_text
                    ):
                        raise AssertionFailure(
                            f"Page '{page.url}' returned HTTP {last_http_status or '404'} / 'Page Not Found'."
                        )
                    step_entry["detail"] = f"Page loaded cleanly (HTTP {last_http_status or 200})."

                elif action == "assert_text":
                    expected_text = (step.expected or step.value or "").strip()
                    try:
                        expect(page.locator("body")).to_contain_text(
                            re.compile(re.escape(expected_text), re.I), timeout=5000
                        )
                    except AssertionError as exc:
                        body_text = page.inner_text("body") or ""
                        snippet = re.sub(r"\s+", " ", body_text).strip()[:220]
                        raise AssertionFailure(
                            f"Expected text '{expected_text}' was NOT found on {page.url}. Visible text: \"{snippet}\""
                        ) from exc
                    step_entry["detail"] = f"Verified expected text '{expected_text}'."

                elif action == "assert_not_text":
                    forbidden = (step.expected or step.value or "").strip()
                    # Wait briefly for async form response to settle via networkidle
                    try:
                        page.wait_for_load_state("networkidle", timeout=3000)
                    except PlaywrightTimeoutError:
                        pass
                    # Allow DOM text update microtask after fetch response
                    try:
                        expect(page.locator("body")).not_to_contain_text(
                            re.compile(re.escape(forbidden), re.I), timeout=1500
                        )
                    except AssertionError as exc:
                        raise AssertionFailure(
                            f"Unexpected text '{forbidden}' appeared on {page.url} even though invalid input should have been rejected."
                        ) from exc
                    step_entry["detail"] = f"Confirmed forbidden text '{forbidden}' is absent."

                elif action == "assert_cart_math":
                    sub_loc = page.locator("#cart-subtotal").first
                    tot_loc = page.locator("#cart-total").first
                    sub_loc.wait_for(state="visible", timeout=5000)
                    tot_loc.wait_for(state="visible", timeout=5000)
                    sub_val = _parse_money(sub_loc.inner_text())
                    tot_val = _parse_money(tot_loc.inner_text())
                    if sub_val is None or tot_val is None:
                        raise AssertionFailure("Could not parse numeric Subtotal or Total from cart page.")
                    if abs(tot_val - sub_val) > 0.01:
                        diff = tot_val - sub_val
                        raise AssertionFailure(
                            f"Cart total math mismatch: Subtotal is ${sub_val:.2f} with Free Shipping ($0.00) and Tax ($0.00), "
                            f"but displayed Total is ${tot_val:.2f} (unexpected difference of ${diff:+.2f})."
                        )
                    step_entry["detail"] = f"Cart math verified: Subtotal ${sub_val:.2f} == Total ${tot_val:.2f}."

                elif action == "assert_console_clean":
                    if console_errors:
                        raise AssertionFailure(
                            f"Detected {len(console_errors)} console error(s): {console_errors[0]}"
                        )
                    step_entry["detail"] = "Zero browser console errors detected."

                step_logs.append(step_entry)

            shot_path = save_screenshot(page, run_id, f"{shot_tag}_pass_{test_case.test_code}")

        except AssertionFailure as af:
            status = "Needs Review" if test_case.expectation_uncertain else "Failed"
            verification_class = "Potential bug" if test_case.expectation_uncertain else "Confirmed bug"
            classification_reason = (
                "Expectation was marked uncertain by the planner; human review recommended."
                if test_case.expectation_uncertain
                else "Application behaviour contradicted the expected result."
            )
            actual_result = str(af)
            error_message = str(af)
            step_logs.append(
                {
                    "order": len(step_logs) + 1,
                    "action": "assertion",
                    "description": "Expectation verification",
                    "status": "failed",
                    "detail": str(af),
                }
            )
            shot_path = save_screenshot(page, run_id, f"{shot_tag}_fail_{test_case.test_code}")

        except EnvironmentNetworkError as env_err:
            status = "Automation Error"
            verification_class = "Environment or network error"
            classification_reason = (
                "Environment or network failure (server unreachable, DNS error, or HTTP 5xx). "
                "NOT reported as an application defect."
            )
            actual_result = str(env_err)[:600]
            error_message = str(env_err)[:600]
            shot_path = save_screenshot(page, run_id, f"{shot_tag}_enverr_{test_case.test_code}")

        except SafetyBlockedError as sb:
            status = "Blocked"
            verification_class = "Skipped"
            classification_reason = f"Stopped by safety policy: {sb}"
            actual_result = str(sb)
            error_message = str(sb)
            shot_path = save_screenshot(page, run_id, f"{shot_tag}_blocked_{test_case.test_code}")

        except PlaywrightTimeoutError as te:
            is_env = _is_env_error_text(str(te))
            status = "Automation Error"
            verification_class = "Environment or network error" if is_env else "Automation error"
            classification_reason = (
                "Locator or page wait timed out. Classified separately from confirmed bugs to prevent false positives."
            )
            actual_result = f"Automation timeout: {te}"
            error_message = str(te)[:500]
            shot_path = save_screenshot(page, run_id, f"{shot_tag}_autoerr_{test_case.test_code}")

        except Exception as exc:  # noqa: BLE001
            is_env = _is_env_error_text(str(exc))
            status = "Automation Error"
            verification_class = "Environment or network error" if is_env else "Automation error"
            classification_reason = "Unexpected automation runtime exception; not reported as an application defect."
            actual_result = str(exc)[:500]
            error_message = str(exc)[:500]
            shot_path = save_screenshot(page, run_id, f"{shot_tag}_autoerr_{test_case.test_code}")

    return {
        "status": status,
        "verification_class": verification_class,
        "classification_reason": classification_reason,
        "actual_result": actual_result[:1500],
        "error_message": error_message[:1500],
        "duration_ms": int((time.monotonic() - start_ts) * 1000),
        "step_logs": step_logs,
        "console_errors": console_errors[:15],
        "network_errors": network_errors[:15],
        "screenshot_path": shot_path,
        "last_url": last_url,
    }


def execute_single_test_case(
    db: Session,
    run_id: int,
    base_url: str,
    test_case: TestCase,
    *,
    is_retest: bool = False,
) -> TestResult:
    """Execute a TestCase with controlled transient retry and independent bug verification."""
    test_case.execution_status = "Running"
    db.commit()

    tag_prefix = "retest" if is_retest else "exec"
    attempt_count = 1
    outcome = _run_browser_attempt(run_id, base_url, test_case, shot_tag=f"{tag_prefix}_a1")
    total_duration = outcome["duration_ms"]
    original_shot = outcome["screenshot_path"]

    # 1. Controlled retry for transient Automation / Environment errors
    while (
        outcome["status"] == "Automation Error"
        and attempt_count <= settings.MAX_TRANSIENT_RETRIES
    ):
        attempt_count += 1
        logger.info("Retrying transient error for %s (attempt %d)", test_case.test_code, attempt_count)
        outcome = _run_browser_attempt(
            run_id, base_url, test_case, shot_tag=f"{tag_prefix}_retry{attempt_count}"
        )
        total_duration += outcome["duration_ms"]

    # 2. Bug verification pass before promoting a failure to "Confirmed bug"
    reproduced_count = 1 if outcome["status"] == "Failed" else 0
    verification_attempts = 1
    if (
        outcome["status"] == "Failed"
        and not is_retest
        and settings.VERIFY_BUG_ON_FAILURE
    ):
        verification_attempts = 2
        logger.info("Verifying failure reproducibility for %s in fresh Chromium context", test_case.test_code)
        verify_out = _run_browser_attempt(run_id, base_url, test_case, shot_tag="verify")
        total_duration += verify_out["duration_ms"]
        if verify_out["status"] == "Failed":
            reproduced_count = 2
            outcome["verification_class"] = "Confirmed bug"
            outcome["classification_reason"] = (
                "Reproduced in 2/2 independent browser runs with matching assertion failure."
            )
        else:
            outcome["verification_class"] = "Potential bug"
            outcome["classification_reason"] = (
                f"Initial run failed, but independent verification returned '{verify_out['status']}'. "
                "Downgraded to Potential bug for human review (original evidence preserved)."
            )

    result = TestResult(
        test_run_id=run_id,
        test_case_id=test_case.id,
        status=outcome["status"],
        verification_class=outcome["verification_class"],
        attempt_count=attempt_count,
        classification_reason=outcome["classification_reason"],
        actual_result=outcome["actual_result"],
        error_message=outcome["error_message"],
        duration_ms=total_duration,
        step_logs=outcome["step_logs"],
        console_errors=outcome["console_errors"],
        network_errors=outcome["network_errors"],
        screenshot_path=original_shot or outcome["screenshot_path"] or None,
        is_retest=is_retest,
        executed_at=datetime.now(timezone.utc),
    )
    db.add(result)
    db.flush()

    final_shot = original_shot or outcome["screenshot_path"]
    if final_shot:
        db.add(
            Screenshot(
                test_run_id=run_id,
                test_case_id=test_case.id,
                page_url=outcome["last_url"],
                caption=f"{test_case.test_code} ({outcome['verification_class']})" + (" [Retest]" if is_retest else ""),
                stage="retest" if is_retest else ("bug" if outcome["status"] == "Failed" else "execute"),
                file_path=final_shot,
            )
        )

    test_case.execution_status = outcome["status"]
    db.commit()
    db.refresh(result)

    if outcome["status"] == "Failed" and not is_retest:
        analyze_and_record_bug(
            db,
            run_id,
            test_case,
            result,
            reproduced_count=reproduced_count,
            verification_attempts=verification_attempts,
            original_screenshot_path=original_shot or None,
        )

    return result


def run_execution_agent(run_id: int) -> None:
    """Execute all approved test cases for a TestRun sequentially in real Chromium."""
    db = SessionLocal()
    start_ts = time.monotonic()
    try:
        run = db.get(TestRun, run_id)
        if not run:
            return
        project = db.get(Project, run.project_id)
        cases = db.query(TestCase).filter(TestCase.test_run_id == run_id).order_by(TestCase.id.asc()).all()
        if not project or not cases:
            msg = "No test cases found to execute. Generate test cases first."
            add_run_log(db, run_id, "Execution Agent", msg, "error")
            update_run_progress(db, run_id, status="failed", phase="Execution Failed", error_message=msg)
            return

        update_run_progress(
            db,
            run_id,
            status="executing",
            phase="Executing Tests in Real Browser",
            action=f"Starting verified execution of {len(cases)} test case(s)...",
            progress=5,
        )
        add_run_log(
            db,
            run_id,
            "Execution Agent",
            f"Starting Playwright execution for {len(cases)} test case(s) (bug verification: {settings.VERIFY_BUG_ON_FAILURE}).",
            "info",
        )

        counts = {
            "Passed": 0,
            "Failed": 0,
            "Skipped": 0,
            "Needs Review": 0,
            "Blocked": 0,
            "Automation Error": 0,
        }

        for idx, tc in enumerate(cases, start=1):
            if time.monotonic() - start_ts > settings.MAX_TEST_RUN_SECONDS:
                add_run_log(db, run_id, "Execution Agent", "Reached max test run duration limit.", "warning")
                break

            pct = int(((idx - 1) / len(cases)) * 90) + 5
            if tc.approval_status == "skipped":
                tc.execution_status = "Skipped"
                db.add(
                    TestResult(
                        test_run_id=run_id,
                        test_case_id=tc.id,
                        status="Skipped",
                        verification_class="Skipped",
                        attempt_count=0,
                        classification_reason="Skipped by user prior to execution.",
                        actual_result="Test was skipped.",
                        duration_ms=0,
                        step_logs=[],
                    )
                )
                db.commit()
                counts["Skipped"] += 1
                add_run_log(db, run_id, "Execution Agent", f"Skipped {tc.test_code}: {tc.title}", "info")
                continue

            update_run_progress(db, run_id, action=f"Running {tc.test_code}: {tc.title}", progress=pct)
            add_run_log(db, run_id, "Execution Agent", f"Executing {tc.test_code}: {tc.title}", "info")

            res = execute_single_test_case(db, run_id, project.url, tc, is_retest=False)
            counts[res.status] = counts.get(res.status, 0) + 1
            lvl = "success" if res.status == "Passed" else ("error" if res.status == "Failed" else "warning")
            add_run_log(
                db,
                run_id,
                "Execution Agent",
                f"{tc.test_code} -> {res.verification_class or res.status} ({res.duration_ms}ms, attempts={res.attempt_count}): {res.actual_result[:160]}",
                lvl,
            )

        elapsed = round(time.monotonic() - start_ts, 2)
        run = db.get(TestRun, run_id)
        if run:
            run.duration_seconds = round((run.duration_seconds or 0) + elapsed, 2)
            run.completed_at = datetime.now(timezone.utc)
            run.summary_text = (
                f"Executed {len(cases)} test cases: {counts['Passed']} passed, {counts['Failed']} failed, "
                f"{counts['Skipped']} skipped, {counts['Needs Review']} needs review, "
                f"{counts['Automation Error']} automation errors, {counts['Blocked']} blocked."
            )
            db.commit()

        add_run_log(db, run_id, "Execution Agent", f"Execution complete in {elapsed}s. {run.summary_text}", "success")
        update_run_progress(
            db,
            run_id,
            status="completed",
            phase="Completed",
            action=run.summary_text,
            progress=100,
        )
    except Exception as exc:  # noqa: BLE001
        logger.exception("Execution Agent failed for run %s", run_id)
        try:
            db.rollback()
        except Exception:  # noqa: BLE001
            pass
        add_run_log(db, run_id, "Execution Agent", f"Execution aborted: {exc}", "error")
        update_run_progress(
            db, run_id, status="failed", phase="Execution Failed", action=str(exc)[:400], error_message=str(exc)
        )
    finally:
        db.close()
