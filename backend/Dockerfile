# ─────────────────────────────────────────────────────────────────────────────
# Backend Dockerfile
# Multi-stage build using a Python venv so packages can be safely copied
# between stages without hardcoded /root/ paths in entrypoint scripts.
# ─────────────────────────────────────────────────────────────────────────────

# ── Stage 1: build dependencies inside a venv ─────────────────────────────────
FROM python:3.12-slim AS builder

WORKDIR /build

# Install build tools required by some native packages (e.g. Pillow)
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    && rm -rf /var/lib/apt/lists/*

# Create a virtual environment at a well-known, portable path
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt


# ── Stage 2: lean runtime image ───────────────────────────────────────────────
FROM python:3.12-slim AS runtime

# Create a non-root user for security
RUN addgroup --system appgroup \
    && adduser --system --ingroup appgroup appuser

# Copy the entire venv – all paths inside venv are self-consistent
COPY --from=builder /opt/venv /opt/venv

WORKDIR /app

# Copy application source
COPY app/ ./app/

# Copy the pydantic-ai agent module
COPY agent/ ./agent/

# Persistent data directory (SQLite DB + uploaded images)
RUN mkdir -p /data/uploads && chown -R appuser:appgroup /data /app

USER appuser

# Activate the venv for the runtime user
ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DATABASE_URL=sqlite:////data/foodsaver.db

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
