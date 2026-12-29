"""Configurable testing depth profiles for TRUSTCASE AI.

Balances thoroughness, execution time, and safety across four user-selectable modes.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass


@dataclass(frozen=True)
class DepthProfile:
    key: str
    label: str
    summary: str
    max_pages: int
    max_depth: int
    max_explore_seconds: int
    max_tests: int
    max_actions_per_test: int
    max_run_seconds: int
    transient_retries: int
    verify_bugs: bool
    include_boundary: bool
    include_multi_step: bool
    include_state_checks: bool
    include_exhaustive_edges: bool
    regression_retest_limit: int


DEPTH_PROFILES: dict[str, DepthProfile] = {
    "quick": DepthProfile(
        key="quick",
        label="Quick Scan",
        summary="Basic website exploration, important links, essential forms, and core smoke checks.",
        max_pages=5,
        max_depth=1,
        max_explore_seconds=45,
        max_tests=6,
        max_actions_per_test=12,
        max_run_seconds=90,
        transient_retries=0,
        verify_bugs=False,
        include_boundary=False,
        include_multi_step=False,
        include_state_checks=False,
        include_exhaustive_edges=False,
        regression_retest_limit=0,
    ),
    "standard": DepthProfile(
        key="standard",
        label="Standard Testing",
        summary="Multiple accessible pages, positive/negative scenarios, form validation, and navigation checks.",
        max_pages=10,
        max_depth=2,
        max_explore_seconds=75,
        max_tests=10,
        max_actions_per_test=18,
        max_run_seconds=150,
        transient_retries=1,
        verify_bugs=True,
        include_boundary=True,
        include_multi_step=False,
        include_state_checks=False,
        include_exhaustive_edges=False,
        regression_retest_limit=1,
    ),
    "deep": DepthProfile(
        key="deep",
        label="Deep Testing",
        summary="Recommended: Multi-step workflows, boundary/edge cases, state transitions, persistence, and bug verification.",
        max_pages=15,
        max_depth=3,
        max_explore_seconds=110,
        max_tests=16,
        max_actions_per_test=25,
        max_run_seconds=240,
        transient_retries=1,
        verify_bugs=True,
        include_boundary=True,
        include_multi_step=True,
        include_state_checks=True,
        include_exhaustive_edges=False,
        regression_retest_limit=2,
    ),
    "exhaustive": DepthProfile(
        key="exhaustive",
        label="Exhaustive Testing",
        summary="Expanded page/state exploration, deeper multi-step journeys, edge combinations, and regression coverage.",
        max_pages=22,
        max_depth=4,
        max_explore_seconds=160,
        max_tests=24,
        max_actions_per_test=32,
        max_run_seconds=300,
        transient_retries=2,
        verify_bugs=True,
        include_boundary=True,
        include_multi_step=True,
        include_state_checks=True,
        include_exhaustive_edges=True,
        regression_retest_limit=3,
    ),
}

DEFAULT_DEPTH = "deep"


def get_depth_profile(depth: str | None) -> DepthProfile:
    key = (depth or DEFAULT_DEPTH).strip().lower()
    return DEPTH_PROFILES.get(key, DEPTH_PROFILES[DEFAULT_DEPTH])


def list_depth_profiles() -> list[dict]:
    return [asdict(p) for p in DEPTH_PROFILES.values()]
