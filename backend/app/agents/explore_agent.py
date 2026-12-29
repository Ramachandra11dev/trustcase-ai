"""Agent 1: Explore Agent - Autonomous BFS website exploration with Playwright."""
from __future__ import annotations

import logging
import time
from collections import deque
from datetime import datetime, timezone

from app.agents.log_helper import add_run_log, update_run_progress
from app.browser.manager import (
    browser_session,
    classify_page_type,
    inspect_dom_elements,
    save_screenshot,
)
from app.browser.safety import is_crawlable_url, is_same_origin, normalize_url, validate_target_url
from app.config import settings
from app.database.session import SessionLocal
from app.models import DiscoveredElement, DiscoveredPage, Project, Screenshot, TestRun

logger = logging.getLogger("trustcase.explore")


def run_explore_agent(run_id: int) -> None:
    """Explore the target website safely, persisting pages, elements, screenshots, and logs."""
    db = SessionLocal()
    start_ts = time.monotonic()
    try:
        run = db.get(TestRun, run_id)
        if not run:
            return
        project = db.get(Project, run.project_id)
        if not project:
            update_run_progress(db, run_id, status="failed", phase="Error", error_message="Project not found.")
            return

        valid, cleaned_url = validate_target_url(project.url)
        if not valid:
            add_run_log(db, run_id, "Explore Agent", cleaned_url, "error")
            update_run_progress(db, run_id, status="failed", phase="Blocked by Safety Policy", error_message=cleaned_url)
            return

        # Clear prior discovery data if re-exploring the same run
        db.query(DiscoveredPage).filter(DiscoveredPage.test_run_id == run_id).delete()
        db.commit()

        run.started_at = datetime.now(timezone.utc)
        db.commit()

        update_run_progress(
            db, run_id, status="exploring", phase="Exploring Website", action="Launching Chromium browser...", progress=5
        )
        add_run_log(db, run_id, "Explore Agent", f"Starting exploration for {cleaned_url}", "info")

        base_norm = normalize_url(cleaned_url)
        queue: deque[str] = deque([base_norm])
        visited: set[str] = set()
        pages_discovered = 0
        console_errors: list[str] = []
        network_errors: list[str] = []

        with browser_session() as (_context, page, engine_name):
            add_run_log(db, run_id, "Explore Agent", f"Browser launched successfully ({engine_name}).", "success")

            page.on(
                "console",
                lambda msg: console_errors.append(msg.text[:300]) if msg.type == "error" else None,
            )
            page.on(
                "response",
                lambda resp: network_errors.append(f"HTTP {resp.status} - {resp.url[:180]}")
                if resp.status >= 400 and is_same_origin(cleaned_url, resp.url)
                else None,
            )

            while queue and pages_discovered < settings.MAX_EXPLORE_PAGES:
                if time.monotonic() - start_ts > settings.MAX_EXPLORE_SECONDS:
                    add_run_log(
                        db,
                        run_id,
                        "Explore Agent",
                        f"Reached safety time limit ({settings.MAX_EXPLORE_SECONDS}s). Stopping crawl.",
                        "warning",
                    )
                    break

                current_url = queue.popleft()
                if current_url in visited:
                    continue
                visited.add(current_url)

                console_errors.clear()
                network_errors.clear()

                pct = min(90, int(10 + (pages_discovered / max(1, settings.MAX_EXPLORE_PAGES)) * 75))
                update_run_progress(
                    db, run_id, action=f"Inspecting {current_url}", progress=pct
                )

                try:
                    response = page.goto(current_url, wait_until="domcontentloaded", timeout=settings.BROWSER_TIMEOUT_MS)
                    page.wait_for_load_state("networkidle", timeout=4000)
                except Exception as nav_exc:  # noqa: BLE001
                    add_run_log(
                        db, run_id, "Explore Agent", f"Could not load {current_url}: {nav_exc}", "warning"
                    )
                    if pages_discovered == 0:
                        raise RuntimeError(
                            f"Target website is unreachable at {current_url}. Verify the server is running. ({nav_exc})"
                        ) from nav_exc
                    continue

                http_status = response.status if response else None
                snapshot = inspect_dom_elements(page)
                title = snapshot.get("title", "")
                page_type = classify_page_type(current_url, title, snapshot)

                shot_label = f"explore_{pages_discovered + 1}_{page_type}"
                shot_path = save_screenshot(page, run_id, shot_label)

                disc_page = DiscoveredPage(
                    test_run_id=run_id,
                    url=current_url,
                    title=title[:300],
                    http_status=http_status,
                    page_type=page_type,
                    summary=snapshot.get("body_summary", "")[:900],
                    forms_count=snapshot.get("forms_count", 0),
                    links_count=len(snapshot.get("links", [])),
                    buttons_count=len(snapshot.get("buttons", [])),
                    inputs_count=len(snapshot.get("inputs", [])),
                    console_errors=list(console_errors[:15]),
                    network_errors=list(network_errors[:15]),
                    aria_snapshot=snapshot.get("aria_snapshot", "")[:2500],
                    screenshot_path=shot_path or None,
                )
                db.add(disc_page)
                db.flush()

                if shot_path:
                    db.add(
                        Screenshot(
                            test_run_id=run_id,
                            page_url=current_url,
                            caption=f"Explored {page_type.replace('_', ' ').title()} ({http_status or 'ok'})",
                            stage="explore",
                            file_path=shot_path,
                        )
                    )

                for group in ("links", "buttons", "inputs"):
                    for el in snapshot.get(group, []):
                        db.add(
                            DiscoveredElement(
                                page_id=disc_page.id,
                                element_type=el.get("element_type", group[:-1]),
                                role=el.get("role", ""),
                                label=(el.get("label") or "")[:300],
                                text=(el.get("text") or "")[:300],
                                input_type=(el.get("input_type") or "")[:60],
                                name_attr=(el.get("name_attr") or "")[:200],
                                href=(el.get("href") or "")[:1000],
                                selector=(el.get("selector") or "")[:500],
                                test_id=(el.get("test_id") or "")[:200],
                                is_visible=bool(el.get("is_visible", True)),
                                is_required=bool(el.get("is_required", False)),
                                is_disabled=bool(el.get("is_disabled", False)),
                            )
                        )
                db.commit()
                pages_discovered += 1

                level = "warning" if (http_status and http_status >= 400) else "success"
                add_run_log(
                    db,
                    run_id,
                    "Explore Agent",
                    f"Discovered {page_type} page: {current_url} "
                    f"(HTTP {http_status}, {disc_page.forms_count} forms, {disc_page.buttons_count} buttons, "
                    f"{disc_page.inputs_count} inputs, {disc_page.links_count} links)",
                    level,
                )

                # Enqueue same-origin HTML navigation links only (no random clicking, no binary assets)
                for lk in snapshot.get("links", []):
                    href = (lk.get("href") or "").strip()
                    if not is_crawlable_url(href):
                        continue
                    if not is_same_origin(cleaned_url, href):
                        continue
                    norm = normalize_url(href)
                    if norm not in visited and norm not in queue:
                        queue.append(norm)

        elapsed = round(time.monotonic() - start_ts, 2)
        run = db.get(TestRun, run_id)
        if run:
            run.duration_seconds = elapsed
            db.commit()

        add_run_log(
            db,
            run_id,
            "Explore Agent",
            f"Exploration complete: visited {pages_discovered} page(s) in {elapsed}s.",
            "success",
        )
        update_run_progress(
            db,
            run_id,
            status="explored",
            phase="Exploration Complete",
            action=f"Discovered {pages_discovered} pages and interactive elements.",
            progress=100,
        )
    except Exception as exc:  # noqa: BLE001
        logger.exception("Explore Agent failed for run %s", run_id)
        add_run_log(db, run_id, "Explore Agent", f"Exploration failed: {exc}", "error")
        update_run_progress(
            db, run_id, status="failed", phase="Exploration Failed", action=str(exc)[:400], error_message=str(exc)
        )
    finally:
        db.close()
