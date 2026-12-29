"""Ground-truth Accuracy Evaluation service against ShopNova's planted defect config."""
from __future__ import annotations

import json
from pathlib import Path
from sqlalchemy.orm import Session

from app.browser.safety import is_same_origin, normalize_url
from app.models import BugReport, DiscoveredPage, Project, TestCase, TestResult, TestRun

DEMO_CONFIG_PATH = Path(__file__).resolve().parent.parent.parent.parent / "demo-website" / "bug_config.json"

# Maps each controllable ShopNova defect key to deterministic matching phrases in bug/test titles
PLANTED_DEFECT_SIGNATURES = {
    "broken_offers_link": {
        "label": "Broken /offers navigation link (HTTP 404)",
        "keywords": ("offer", "404"),
    },
    "incorrect_cart_total": {
        "label": "Incorrect cart total (+$15.00 hidden fee)",
        "keywords": ("cart total", "subtotal", "math mismatch"),
    },
    "broken_search_results": {
        "label": "Broken product search filtering",
        "keywords": ("search", "nonexistent"),
    },
    "weak_register_validation": {
        "label": "Missing registration email/password validation",
        "keywords": ("registration", "invalid email and short password"),
    },
}


def load_ground_truth_defects() -> dict[str, bool]:
    """Read active planted defects from demo-website/bug_config.json."""
    if not DEMO_CONFIG_PATH.exists():
        return {}
    return json.loads(DEMO_CONFIG_PATH.read_text(encoding="utf-8"))


def _bug_matches_defect(bug: BugReport, tc: TestCase | None, keywords: tuple[str, ...]) -> bool:
    """Match against title, target URL, and test title (not navbar text echoed inside actual_behaviour)."""
    blob = f"{bug.title} {bug.affected_page} {tc.title if tc else ''}".lower()
    return any(k in blob for k in keywords)


def evaluate_run_accuracy(db: Session, run_id: int) -> dict | None:
    """Compute real, measured accuracy metrics for a TestRun against ShopNova ground truth.

    Never fabricates percentages — every metric is calculated directly from SQLite records.
    """
    run = db.get(TestRun, run_id)
    if not run:
        return None
    project = db.get(Project, run.project_id)
    pages = db.query(DiscoveredPage).filter(DiscoveredPage.test_run_id == run_id).all()
    cases = db.query(TestCase).filter(TestCase.test_run_id == run_id).all()
    bugs = db.query(BugReport).filter(BugReport.test_run_id == run_id).all()
    results = (
        db.query(TestResult)
        .filter(TestResult.test_run_id == run_id, TestResult.is_retest.is_(False))
        .all()
    )

    tc_map = {c.id: c for c in cases}

    # 1. Execution success rate (non-skipped runs that avoided automation/environment errors)
    executed = [r for r in results if r.status != "Skipped"]
    clean_exec = [
        r for r in executed
        if r.verification_class not in ("Automation error", "Environment or network error")
        and r.status != "Automation Error"
    ]
    exec_success_rate = round((len(clean_exec) / len(executed)) * 100, 1) if executed else 0.0

    # 2. Test generation relevance (grounded in same-origin discovered pages/links)
    discovered_urls = {normalize_url(p.url) for p in pages}
    for p in pages:
        for el in p.elements:
            if el.href and project and is_same_origin(project.url, el.href):
                discovered_urls.add(normalize_url(el.href))
    relevant_cases = [
        c for c in cases
        if project and is_same_origin(project.url, c.target_url or project.url)
        and (not discovered_urls or normalize_url(c.target_url or project.url) in discovered_urls)
    ]
    relevance_rate = round((len(relevant_cases) / len(cases)) * 100, 1) if cases else 0.0

    # 3. Reproducibility of reported bugs (independent verification run reproduced defect)
    confirmed_bugs = [b for b in bugs if (b.reproduced_count or 1) >= 2]
    reproducibility_rate = round((len(confirmed_bugs) / len(bugs)) * 100, 1) if bugs else 0.0

    # 4. Ground-truth comparison (only applicable when target is ShopNova demo store)
    is_demo_store = bool(project and ("127.0.0.1:3000" in project.url or "localhost:3000" in project.url))
    ground_truth = load_ground_truth_defects() if is_demo_store else {}
    active_defects = [k for k, v in ground_truth.items() if v]

    matched_defect_keys: set[str] = set()
    matched_bug_ids: set[int] = set()
    defect_breakdown = []

    if is_demo_store:
        for key, meta in PLANTED_DEFECT_SIGNATURES.items():
            is_active = bool(ground_truth.get(key, False))
            matching = [
                b for b in bugs
                if _bug_matches_defect(b, tc_map.get(b.test_case_id), meta["keywords"])
            ]
            detected = len(matching) > 0
            if is_active and detected:
                matched_defect_keys.add(key)
            for mb in matching:
                matched_bug_ids.add(mb.id)
            defect_breakdown.append(
                {
                    "defect_key": key,
                    "label": meta["label"],
                    "planted_active": is_active,
                    "detected": detected,
                    "bug_codes": [mb.bug_code for mb in matching],
                    "outcome": (
                        "True Positive" if (is_active and detected)
                        else "False Negative" if (is_active and not detected)
                        else "False Positive" if (not is_active and detected)
                        else "True Negative"
                    ),
                }
            )

    tp = len(matched_defect_keys)
    fn = max(0, len(active_defects) - tp) if is_demo_store else 0
    fp = (
        sum(
            1 for b in bugs
            if b.id not in matched_bug_ids
            or any(
                not ground_truth.get(k, False)
                and _bug_matches_defect(b, tc_map.get(b.test_case_id), meta["keywords"])
                for k, meta in PLANTED_DEFECT_SIGNATURES.items()
            )
        )
        if is_demo_store else 0
    )

    precision = round((tp / (tp + fp)) * 100, 1) if (tp + fp) > 0 else (100.0 if (is_demo_store and tp == 0 and fp == 0) else 0.0)
    recall = round((tp / (tp + fn)) * 100, 1) if (tp + fn) > 0 else 0.0

    return {
        "run_id": run_id,
        "project_name": project.name if project else "",
        "project_url": project.url if project else "",
        "is_controlled_demo": is_demo_store,
        "ai_provider_used": run.ai_provider_used or "mock",
        "ai_model_used": run.ai_model_used or "",
        "metrics": {
            "execution_success_rate": exec_success_rate,
            "test_generation_relevance": relevance_rate,
            "bug_reproducibility_rate": reproducibility_rate,
            "true_positives": tp if is_demo_store else None,
            "false_positives": fp if is_demo_store else None,
            "false_negatives": fn if is_demo_store else None,
            "precision": precision if is_demo_store else None,
            "recall": recall if is_demo_store else None,
            "total_executed": len(executed),
            "total_cases": len(cases),
            "total_bugs_reported": len(bugs),
            "confirmed_bugs": len(confirmed_bugs),
            "potential_bugs": len(bugs) - len(confirmed_bugs),
            "automation_errors": sum(1 for r in executed if r.verification_class == "Automation error"),
            "env_network_errors": sum(1 for r in executed if r.verification_class == "Environment or network error"),
        },
        "defect_breakdown": defect_breakdown,
        "note": (
            "Measured strictly from real Playwright executions against demo-website/bug_config.json."
            if is_demo_store
            else "Ground-truth TP/FP/FN requires the controlled ShopNova demo store; execution, relevance, and reproducibility are measured directly."
        ),
    }
