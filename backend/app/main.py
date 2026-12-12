"""FastAPI application entrypoint."""

import logging

from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.config import settings
from app.exceptions import AppError
from app.rate_limit import limiter

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

app = FastAPI(title=settings.APP_NAME, version="1.0.0")
app.state.limiter = limiter
app.add_middleware(SlowAPIMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    """Return rate-limit errors in the same {"detail": ...} shape as every other error."""
    logger.info("Rate limit hit on %s", request.url.path)
    return JSONResponse(
        status_code=429,
        content={"detail": "Too many requests. Please try again in a minute."},
        headers={"Retry-After": "60"},
    )


@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError) -> JSONResponse:
    """Map custom exceptions to JSON error responses."""
    logger.info("%s on %s: %s", type(exc).__name__, request.url.path, exc.detail)
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


@app.get("/health")
async def health() -> dict[str, str]:
    """Liveness check."""
    return {"status": "healthy"}


api_v1 = APIRouter(prefix="/api/v1")

# --- Phase 2: include module routers on api_v1 below -------------------------
# from app.routers import auth, questionnaires, public, analytics
from app.routers.auth import router as auth_router  # noqa: E402

api_v1.include_router(auth_router, prefix="/auth", tags=["auth"])
from app.routers.questionnaires import router as questionnaires_router  # noqa: E402

api_v1.include_router(questionnaires_router, prefix="/questionnaires", tags=["questionnaires"])
from app.routers.public import router as public_router  # noqa: E402

api_v1.include_router(public_router, prefix="/public", tags=["public"])
# api_v1.include_router(public.router)
# api_v1.include_router(analytics.router)
from app.routers.results import router as results_router  # noqa: E402

api_v1.include_router(results_router, prefix="/questionnaires", tags=["results"])
# -----------------------------------------------------------------------------

app.include_router(api_v1)
