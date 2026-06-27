"""
FastAPI application entry point.

Responsibilities:
- Create the FastAPI app instance with metadata.
- Register CORS middleware.
- Mount all API routers.
- Initialise the database on startup.
- Expose a /health endpoint.
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.logging import setup_logging
from app.db.database import init_db
from app.db.schemas import HealthResponse
from app.api.routes import users, products, images

# ── Logging ───────────────────────────────────────────────────────────────────
setup_logging()

settings = get_settings()


# ── Lifespan (startup / shutdown) ─────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Run startup tasks before yielding control to the app, then teardown."""
    init_db()
    yield
    # Add teardown logic here when needed (e.g. close connection pools)


# ── App instance ──────────────────────────────────────────────────────────────
app = FastAPI(
    title=settings.APP_NAME,
    version="0.1.0",
    description="AI-powered food expiry tracking API",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

# ── CORS ──────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ───────────────────────────────────────────────────────────────────
API_PREFIX = "/api"

app.include_router(users.router, prefix=API_PREFIX)
app.include_router(products.router, prefix=API_PREFIX)
app.include_router(images.router, prefix=API_PREFIX)


# ── Health check ──────────────────────────────────────────────────────────────
@app.get(
    "/health",
    response_model=HealthResponse,
    tags=["meta"],
    summary="Health check",
)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        environment=settings.APP_ENV,
    )


# ── Root redirect hint ────────────────────────────────────────────────────────
@app.get("/", include_in_schema=False)
def root():
    return {"message": "FoodSaver API is running. See /docs for the API reference."}
