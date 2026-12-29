"""Agent 1: Explore Agent - Adaptive BFS website explorer building a structured site map."""
from __future__ import annotations

import hashlib
import logging
import time
from collections import deque
from datetime import datetime, timezone

from app.agents.log_helper import add_run_log, check_run_control, update_run_progress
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
from app.services.depth_profiles import get_depth_profile

logger = logging.getLogger("trustcase.explore")


def _compute_content_hash(title: str, snapshot: dict) -> str:
    """Fingerprint page structure to detect duplicate states served under different URLs."""
    signature = "|".join([
        (title or "").strip().lower(),
        "||".join(snapshot.get("headings", [])),
        (snapshot.get("body_summary") or "")[:400].lower(),
    ])
    return hashlib.sha256(signature.encode("utf-8")).hexdigest()[:24]


def run_explore_agent(run_id: int) -> None:
    """Explore target website adaptively, enforcing depth/page/time limits and building navigation map."""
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

        profile = get_depth_profile(run.testing_depth)
        max_pages = min(run.max_pages_limit or profile.max_pages, settings.MAX_EXPLORE_PAGES)
        max_depth = run.max_depth_limit if run.max_depth_limit is not None else profile.max_depth
        max_seconds = min(profile.max_explore_seconds, settings.MAX_EXPLORE_SECONDS)

        # Clear prior discovery data if re-exploring
        db.query(DiscoveredPage).filter(DiscoveredPage.test_run_id == run_id).delete()
        run.started_at = datetime.now(timezone.utc)
        run.navigation_edges = []
        run.exploration_stop_reason = ""
        run.control_state = "running"
        db.commit()

        update_run_progress(
            db,
            run_id,
            status="exploring",
            phase="Exploring Website",
            action=f"Launching Chromium ({profile.label}: max {max_pages} pages, depth {max_depth})...",
            current_url=cleaned_url,
            progress=5,
        )
        add_run_log(
            db,
            run_id,
            "Explore Agent",
            f"Starting adaptive exploration for {cleaned_url} [mode={profile.key}, max_pages={max_pages}, max_depth={max_depth}]",
            "info",
        )

        base_norm = normalize_url(cleaned_url)
        queue: deque[tuple[str, int]] = deque([(base_norm, 0)])
        visited_urls: set[str] = set()
        seen_hashes: dict[str, str] = {}
        edges: list[dict] = []
        seen_edge_keys: set[tuple[str, str]] = set()
        pages_discovered = 0
        duplicates_skipped = 0
        stop_reason = "Exploration queue exhausted (all reachable same-origin pages visited)."
        console_errors: list[str] = []
        network_errors: list[str] = []

        with browser_session() as (_context, page, engine_name):
            add_run_log(db, run_id, "Explore Agent", f"Browser launched ({engine_name}).", "success")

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

            while queue:
                if check_run_control(db, run_id, "exploring") == "cancelled":
                    stop_reason = "Exploration cancelled by user."
                    add_run_log(db, run_id, "Explore Agent", stop_reason, "warning")
                    update_run_progress(
                        db, run_id, status="cancelled", phase="Cancelled", action=stop_reason, stop_reason=stop_reason
                    )
                    return

                if pages_discovered >= max_pages:
                    stop_reason = f"Reached configured page limit ({max_pages} pages for {profile.label})."
                    add_run_log(db, run_id, "Explore Agent", stop_reason, "info")
                    break

                if time.monotonic() - start_ts > max_seconds:
                    stop_reason = f"Reached safety time limit ({max_seconds}s)."
                    add_run_log(db, run_id, "Explore Agent", stop_reason, "warning")
                    break

                current_url, depth = queue.popleft()
                if current_url in visited_urls:
                    continue
                if depth > max_depth:
                    continue
                visited_urls.add(current_url)

                console_errors.clear()
                network_errors.clear()

                pct = min(92, int(8 + (pages_discovered / max(1, max_pages)) * 80))
                update_run_progress(
                    db,
                    run_id,
                    action=f"Inspecting {current_url} (depth {depth})",
                    current_url=current_url,
                    progress=pct,
                )

                try:
                    response = page.goto(current_url, wait_until="domcontentloaded", timeout=settings.BROWSER_TIMEOUT_MS)
                    page.wait_for_load_state("networkidle", timeout=4000)
                except Exception as nav_exc:  # noqa: BLE001
                    add_run_log(db, run_id, "Explore Agent", f"Could not load {current_url}: {nav_exc}", "warning")
                    if pages_discovered == 0:
                        raise RuntimeError(
                            f"Target website is unreachable at {current_url}. Verify the server is running. ({nav_exc})"
                        ) from nav_exc
                    continue

                http_status = response.status if response else None
                snapshot = inspect_dom_elements(page)
                title = snapshot.get("title", "")
                page_type = classify_page_type(current_url, title, snapshot)
                content_hash = _compute_content_hash(title, snapshot)

                if content_hash in seen_hashes and http_status == 200 and pages_discovered > 0:
                    duplicates_skipped += 1
                    add_run_log(
                        db,
                        run_id,
                        "Explore Agent",
                        f"Skipped duplicate state: {current_url} matches {seen_hashes[content_hash]}",
                        "info",
                    )
                    continue
                seen_hashes[content_hash] = current_url

                shot_label = f"explore_{pages_discovered + 1}_{page_type}"
                shot_path = save_screenshot(page, run_id, shot_label)

                disc_page = DiscoveredPage(
                    test_run_id=run_id,
                    url=current_url,
                    title=title[:300],
                    http_status=http_status,
                    depth=depth,
                    content_hash=content_hash,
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
                            caption=f"Explored {page_type.replace('_', ' ').title()} (HTTP {http_status or 'ok'}, depth {depth})",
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
                    f"Discovered {page_type} (depth {depth}): {current_url} "
                    f"(HTTP {http_status}, {disc_page.forms_count} forms, {disc_page.buttons_count} buttons, "
                    f"{disc_page.inputs_count} inputs, {disc_page.links_count} links)",
                    level,
                )

                # Record navigation relationships & enqueue next depth links
                for lk in snapshot.get("links", []):
                    href = (lk.get("href") or "").strip()
                    if not is_crawlable_url(href) or not is_same_origin(cleaned_url, href):
                        continue
                    norm = normalize_url(href)
                    edge_key = (current_url, norm)
                    if current_url != norm and edge_key not in seen_edge_keys and len(edges) < 120:
                        seen_edge_keys.add(edge_key)
                        edges.append({
                            "from_url": current_url,
                            "to_url": norm,
                            "label": (lk.get("text") or lk.get("label") or "")[:60],
                        })
                    if depth + 1 <= max_depth and norm not in visited_urls:
                        if all(q_url != norm for q_url, _ in queue):
                            queue.append((norm, depth + 1))

        elapsed = round(time.monotonic() - start_ts, 2)
        run = db.get(TestRun, run_id)
        if run:
            run.duration_seconds = elapsed
            run.navigation_edges = edges
            run.exploration_stop_reason = stop_reason
            db.commit()

        add_run_log(
            db,
            run_id,
            "Explore Agent",
            f"Exploration complete: {pages_discovered} page(s), {len(edges)} navigation edge(s), "
            f"{duplicates_skipped} duplicate(s) skipped in {elapsed}s. Reason: {stop_reason}",
            "success",
        )
        update_run_progress(
            db,
            run_id,
            status="explored",
            phase="Exploration Complete",
            action=f"Discovered {pages_discovered} pages and {len(edges)} navigation links.",
            stop_reason=stop_reason,
            progress=100,
        )
    except Exception as exc:  # noqa: BLE001
        logger.exception("Explore Agent failed for run %s", run_id)
        try:
            db.rollback()
        except Exception:  # noqa: BLE001
            pass
        add_run_log(db, run_id, "Explore Agent", f"Exploration failed: {exc}", "error")
        update_run_progress(
            db, run_id, status="failed", phase="Exploration Failed", action=str(exc)[:400], error_message=str(exc)
        )
    finally:
        db.close()
