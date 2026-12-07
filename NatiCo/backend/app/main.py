"""NatiCo API · FastAPI."""
import logging
from contextlib import asynccontextmanager
from datetime import date

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select, text

from app.core.config import settings
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.user import User
from app.routers import admin, auth, socio, superadmin
from app.services.username_service import normalize_username

log = logging.getLogger("natico")


async def bootstrap_superadmin() -> None:
    """Crea el SuperAdmin inicial (variables SUPERADMIN_*) si todavía no existe ninguno."""
    if not (settings.SUPERADMIN_USERNAME and settings.SUPERADMIN_PASSWORD):
        return
    async with SessionLocal() as session:
        exists = (await session.execute(select(User.id).where(User.role == "superadmin"))).first()
        if exists:
            return
        session.add(
            User(
                role="superadmin",
                username=normalize_username(settings.SUPERADMIN_USERNAME),
                full_name=settings.SUPERADMIN_FULL_NAME,
                cedula="0000000000",
                fecha_nacimiento=date(1990, 1, 1),
                fecha_expedicion_cedula=date(2008, 1, 1),
                email=settings.SUPERADMIN_EMAIL.lower(),
                whatsapp="+570000000000",
                password_hash=hash_password(settings.SUPERADMIN_PASSWORD),
            )
        )
        await session.commit()
        log.info("SuperAdmin inicial creado: %s", settings.SUPERADMIN_USERNAME)


@asynccontextmanager
async def lifespan(_: FastAPI):
    try:
        await bootstrap_superadmin()
    except Exception:  # noqa: BLE001  (p. ej. tablas aún no creadas)
        log.exception("No se pudo crear el SuperAdmin inicial. ¿Ejecutaste schema_neon.sql?")
    yield


app = FastAPI(title="NatiCo API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (auth.router, superadmin.router, admin.router, socio.router):
    app.include_router(r)


@app.get("/", tags=["health"])
async def root():
    return {"app": "NatiCo API", "status": "ok"}


@app.get("/health", tags=["health"])
async def health():
    async with SessionLocal() as session:
        await session.execute(text("SELECT 1"))
    return {"status": "ok", "database": "ok"}
