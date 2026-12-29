FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    BROWSER_HEADLESS=true \
    PORT=8000

WORKDIR /app

# Install Python dependencies first for better Docker layer caching
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

# Install Playwright's bundled Chromium + all required Linux system libraries
RUN playwright install --with-deps chromium

# Copy application source
COPY app ./app

# Create default writable storage directories (overridden by DATA_DIR=/var/data when a disk is mounted)
RUN mkdir -p /app/screenshots /app/reports

EXPOSE 8000

# Honor Render's dynamically injected $PORT
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
