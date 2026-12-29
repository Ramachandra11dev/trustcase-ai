"""Central configuration loaded from environment variables."""
from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

# In production (e.g., Render), set DATA_DIR=/var/data to persist SQLite,
# screenshots, and exported PDF reports on a mounted persistent disk.
DATA_DIR = Path(os.getenv("DATA_DIR", str(BASE_DIR))).resolve()
SCREENSHOTS_DIR = DATA_DIR / "screenshots"
REPORTS_DIR = DATA_DIR / "reports"
DATA_DIR.mkdir(parents=True, exist_ok=True)
SCREENSHOTS_DIR.mkdir(parents=True, exist_ok=True)
REPORTS_DIR.mkdir(parents=True, exist_ok=True)


class Settings:
    """Application settings with safe defaults for local hackathon runs."""

    APP_NAME: str = "TRUSTCASE AI"
    APP_VERSION: str = "1.1.0"

    DATABASE_URL: str = (
        os.getenv("DATABASE_URL", "").strip()
        or f"sqlite:///{(DATA_DIR / 'trustcase.db').as_posix()}"
    )

    # AI Provider configuration (never hardcode API keys)
    AI_PROVIDER: str = os.getenv("AI_PROVIDER", "mock").strip().lower()
    AI_API_KEY: str = os.getenv("AI_API_KEY", "").strip()
    AI_MODEL: str = os.getenv("AI_MODEL", "gemini-2.5-flash").strip()
    # Dual-tier Gemini model routing:
    # - AI_REASONING_MODEL: complex test planning & bug root-cause analysis (e.g., Helium High / gemini-2.5-pro)
    # - AI_FAST_MODEL: simpler structured classification/formatting tasks (e.g., Hydrogen Medium / gemini-2.5-flash)
    AI_REASONING_MODEL: str = os.getenv("AI_REASONING_MODEL", "gemini-2.5-pro").strip()
    AI_FAST_MODEL: str = os.getenv("AI_FAST_MODEL", "gemini-2.5-flash").strip()
    AI_BASE_URL: str = os.getenv("AI_BASE_URL", "").strip()

    # Browser safety, retries & verification limits
    BROWSER_HEADLESS: bool = os.getenv("BROWSER_HEADLESS", "true").lower() == "true"
    BROWSER_TIMEOUT_MS: int = int(os.getenv("BROWSER_TIMEOUT_MS", "10000"))
    ALLOW_LOCAL_TARGETS: bool = os.getenv("ALLOW_LOCAL_TARGETS", "true").lower() == "true"
    API_ACCESS_TOKEN: str = os.getenv("API_ACCESS_TOKEN", "").strip()
    MAX_EXPLORE_PAGES: int = min(int(os.getenv("MAX_EXPLORE_PAGES", "15")), 25)
    MAX_EXPLORE_SECONDS: int = min(int(os.getenv("MAX_EXPLORE_SECONDS", "120")), 240)
    MAX_ACTIONS_PER_TEST: int = min(int(os.getenv("MAX_ACTIONS_PER_TEST", "25")), 40)
    MAX_TEST_RUN_SECONDS: int = min(int(os.getenv("MAX_TEST_RUN_SECONDS", "240")), 360)
    MAX_TRANSIENT_RETRIES: int = min(int(os.getenv("MAX_TRANSIENT_RETRIES", "1")), 2)
    VERIFY_BUG_ON_FAILURE: bool = os.getenv("VERIFY_BUG_ON_FAILURE", "true").lower() == "true"

    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]
    # Optional regex for preview deployments, e.g. https://.*\.vercel\.app
    CORS_ORIGIN_REGEX: str = os.getenv("CORS_ORIGIN_REGEX", "").strip()

    @property
    def effective_ai_provider(self) -> str:
        """Falls back explicitly to 'mock' when no API key is configured."""
        if self.AI_PROVIDER in ("gemini", "openai") and self.AI_API_KEY:
            return self.AI_PROVIDER
        return "mock"

    @property
    def effective_reasoning_model(self) -> str:
        if self.effective_ai_provider == "mock":
            return "deterministic-local-planner-v2"
        if self.effective_ai_provider == "openai" and self.AI_REASONING_MODEL.startswith("gemini"):
            return "gpt-4o"
        return self.AI_REASONING_MODEL

    @property
    def effective_fast_model(self) -> str:
        if self.effective_ai_provider == "mock":
            return "deterministic-local-classifier-v2"
        if self.effective_ai_provider == "openai" and self.AI_FAST_MODEL.startswith("gemini"):
            return "gpt-4o-mini"
        return self.AI_FAST_MODEL

    @property
    def effective_ai_model(self) -> str:
        return self.effective_reasoning_model


settings = Settings()
