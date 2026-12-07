"""Utilidades de natilleras: código permanente, pertenencia y datos de usuario."""
import re
import unicodedata
from datetime import datetime

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.timeutils import now_utc
from app.models.natillera import Natillera, NatilleraMember
from app.models.user import User


def slugify(text: str, max_len: int = 14) -> str:
    text = unicodedata.normalize("NFKD", text)
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"[^A-Z0-9]", "", text.upper())[:max_len] or "NATI"


async def generate_join_code(session: AsyncSession, name: str) -> str:
    """Código permanente del estilo NATI-BELLO-26."""
    year = datetime.now().strftime("%y")
    base = f"NATI-{slugify(name)}-{year}"
    code, n = base, 1
    while (await session.execute(select(Natillera.id).where(Natillera.join_code == code))).first():
        n += 1
        code = f"{base}-{n}"
    return code


async def admin_natillera(session: AsyncSession, admin: User) -> Natillera:
    nat = (await session.execute(select(Natillera).where(Natillera.admin_id == admin.id))).scalars().first()
    if nat is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No tienes una natillera asignada")
    if not nat.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Tu natillera está inactiva")
    return nat


async def socio_natillera(session: AsyncSession, socio: User) -> Natillera:
    nat = (
        await session.execute(
            select(Natillera)
            .join(NatilleraMember, NatilleraMember.natillera_id == Natillera.id)
            .where(NatilleraMember.socio_id == socio.id)
        )
    ).scalars().first()
    if nat is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No perteneces a ninguna natillera")
    return nat


async def ensure_member(session: AsyncSession, natillera_id: int, socio_id: int) -> User:
    row = (
        await session.execute(
            select(User)
            .join(NatilleraMember, NatilleraMember.socio_id == User.id)
            .where(NatilleraMember.natillera_id == natillera_id, User.id == socio_id)
        )
    ).scalar_one_or_none()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "El socio no pertenece a tu natillera")
    return row


def join_window_open(nat: Natillera) -> bool:
    return nat.join_deadline is None or now_utc() <= nat.join_deadline
