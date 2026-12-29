FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    BROWSER_HEADLESS=true \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    DATA_DIR=/data \
    CORS_ORIGINS=https://trustcase-ai.vercel.app \
    CORS_ORIGIN_REGEX=https://.*\.vercel\.app \
    PORT=7860

WORKDIR /app

# Create a non-root user (UID 1000 matches Hugging Face Spaces runtime requirement)
RUN useradd -m -u 1000 appuser

# Install Python dependencies first for layer caching
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

# Install Playwright Chromium + system libraries into a shared readable path (/ms-playwright)
RUN mkdir -p /ms-playwright \
    && playwright install --with-deps chromium \
    && chmod -R a+rX /ms-playwright

# Copy application source
COPY --chown=appuser:appuser app ./app

# Create writable data directories for SQLite, screenshots, and PDF reports
RUN mkdir -p /data/screenshots /data/reports /app/screenshots /app/reports \
    && chown -R appuser:appuser /data /app \
    && chmod -R 775 /data /app/screenshots /app/reports

USER appuser

EXPOSE 7860

# Honors HF Spaces (7860) and Render ($PORT) automatically
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-7860}"]
