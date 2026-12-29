"""SQLAlchemy SQLite engine, session helpers, and safe additive schema migration."""
from __future__ import annotations

import logging
from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import settings

logger = logging.getLogger("trustcase.db")

connect_args = {"check_same_thread": False} if settings.DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    future=True,
    pool_pre_ping=True,
)


# Enable SQLite foreign keys and WAL mode for safer concurrent reads during background jobs.
if settings.DATABASE_URL.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


class Base(DeclarativeBase):
    """Base declarative class for all ORM entities."""


def get_db():
    """FastAPI dependency yielding a database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _ensure_additive_columns() -> None:
    """Safely add newly introduced nullable/default columns to existing SQLite tables."""
    if not settings.DATABASE_URL.startswith("sqlite"):
        return

    additions = {
        "test_runs": [
            ("current_url", "VARCHAR(1000) DEFAULT ''"),
            ("current_test_code", "VARCHAR(50) DEFAULT ''"),
            ("completed_steps", "INTEGER DEFAULT 0"),
            ("total_steps", "INTEGER DEFAULT 0"),
            ("testing_depth", "VARCHAR(30) DEFAULT 'deep'"),
            ("max_pages_limit", "INTEGER DEFAULT 15"),
            ("max_depth_limit", "INTEGER DEFAULT 3"),
            ("max_tests_limit", "INTEGER DEFAULT 16"),
            ("control_state", "VARCHAR(20) DEFAULT 'running'"),
            ("exploration_stop_reason", "VARCHAR(300) DEFAULT ''"),
            ("navigation_edges", "JSON DEFAULT '[]'"),
        ],
        "discovered_pages": [
            ("aria_snapshot", "TEXT DEFAULT ''"),
            ("depth", "INTEGER DEFAULT 0"),
            ("content_hash", "VARCHAR(64) DEFAULT ''"),
        ],
        "discovered_elements": [
            ("is_disabled", "BOOLEAN DEFAULT 0"),
            ("test_id", "VARCHAR(200) DEFAULT ''"),
        ],
        "test_cases": [
            ("test_objective", "TEXT DEFAULT ''"),
            ("test_data", "JSON DEFAULT '{}'"),
            ("verification_method", "VARCHAR(200) DEFAULT 'DOM & HTTP assertion'"),
            ("priority_reason", "TEXT DEFAULT ''"),
            ("dependencies", "JSON DEFAULT '[]'"),
            ("verification_conditions", "JSON DEFAULT '[]'"),
            ("is_regression", "BOOLEAN DEFAULT 0"),
        ],
        "test_results": [
            ("attempt_count", "INTEGER DEFAULT 1"),
            ("verification_class", "VARCHAR(60) DEFAULT ''"),
        ],
        "bug_reports": [
            ("confidence_score", "INTEGER DEFAULT 0"),
            ("verification_status", "VARCHAR(60) DEFAULT 'Potential bug'"),
            ("console_errors", "JSON DEFAULT '[]'"),
            ("execution_logs", "JSON DEFAULT '[]'"),
            ("reproduced_count", "INTEGER DEFAULT 1"),
            ("original_screenshot_path", "VARCHAR(500)"),
        ],
    }

    insp = inspect(engine)
    existing_tables = set(insp.get_table_names())
    with engine.begin() as conn:
        for table, cols in additions.items():
            if table not in existing_tables:
                continue
            present = {c["name"] for c in insp.get_columns(table)}
            for col_name, col_def in cols:
                if col_name not in present:
                    logger.info("Migrating %s.%s (%s)", table, col_name, col_def)
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_def}"))


def init_db() -> None:
    """Create database tables if missing and apply safe additive migrations."""
    from app.models import entities  # noqa: F401
    Base.metadata.create_all(bind=engine)
    _ensure_additive_columns()
