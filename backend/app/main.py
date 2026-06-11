"""Sésamo Auth API — FastAPI + Supabase.

Arranque (desde la carpeta backend/):
    uvicorn app.main:app --reload --port 8000
"""
import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from . import config, logger
from .routers import auth

logging.basicConfig(level=logging.INFO)

limiter = Limiter(key_func=get_remote_address, default_limits=["60/minute"])

app = FastAPI(title="Sésamo Auth API", version="1.0.0")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[config.FRONTEND_ORIGIN],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.error("error_servidor",
                 f"Error no controlado en {request.method} {request.url.path}: {exc}",
                 ip=request.client.host if request.client else None,
                 datos={"tipo": type(exc).__name__})
    return JSONResponse(status_code=500,
                        content={"detail": "Error interno del servidor."})


@app.get("/api/health")
def health(request: Request):
    return {"status": "ok", "dev_mode": config.DEV_MODE}
