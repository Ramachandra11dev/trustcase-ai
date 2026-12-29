"""TRUSTCASE AI FastAPI entrypoint."""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.routes import router as api_router
from app.config import REPORTS_DIR, SCREENSHOTS_DIR, settings
from app.database.session import init_db

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Autonomous AI QA Engineer — Explore. Test. Prove. Retest.",
    lifespan=lifespan,
)

cors_origins = list(
    dict.fromkeys(
        settings.CORS_ORIGINS + ["http://localhost:5173", "http://127.0.0.1:5173"]
    )
)
cors_kwargs = {
    "allow_origins": cors_origins,
    "allow_credentials": False,
    "allow_methods": ["*"],
    "allow_headers": ["*"],
}
if settings.CORS_ORIGIN_REGEX:
    cors_kwargs["allow_origin_regex"] = settings.CORS_ORIGIN_REGEX

app.add_middleware(CORSMiddleware, **cors_kwargs)

app.include_router(api_router)
app.mount("/screenshots", StaticFiles(directory=str(SCREENSHOTS_DIR)), name="screenshots")
app.mount("/reports-static", StaticFiles(directory=str(REPORTS_DIR)), name="reports-static")


@app.get("/")
def root():
    return {
        "name": settings.APP_NAME,
        "tagline": "Explore. Test. Prove. Retest.",
        "docs": "/docs",
        "health": "/api/health",
    }
