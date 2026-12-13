"""FastAPI application entrypoint with lifespan initialization, seeding, scheduler, and bot."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.api.routes import limiter, router
from app.bot.telegram_bot import start_telegram_bot, stop_telegram_bot
from app.core.config import get_settings
from app.core.redis_client import close_redis
from app.db.seed import seed_database
from app.db.session import AsyncSessionLocal, init_db
from app.services.scheduler import start_scheduler, stop_scheduler, sync_magma_official_job

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logging.getLogger("httpx").setLevel(logging.WARNING)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Inisialisasi database PostGIS dan seeder Gunung Lawu...")
    await init_db()
    async with AsyncSessionLocal() as session:
        await seed_database(session)

    # Initial MAGMA sync on startup (respecting Redis token & response cache)
    await sync_magma_official_job()
    start_scheduler()
    await start_telegram_bot()
    try:
        yield
    finally:
        await stop_telegram_bot()
        stop_scheduler()
        await close_redis()


settings = get_settings()

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Platform Peringatan Dini, Evakuasi Spasial, Bot Warga, & IoT EWS Gunung Lawu (Karanganyar & Magetan) berbasis PVMBG MAGMA Open API v2.",
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=r"https://([a-z0-9-]+\.)?siagalawu\.pages\.dev",
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(router)
