"""Cálculo de ahorro neto y ranking de una natillera."""
from decimal import Decimal

from sqlalchemy import and_, case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.natillera import NatilleraMember
from app.models.saving import SavingMovement as SM
from app.models.user import User

ZERO = Decimal("0")


def _sum_of(kind: str):
    return func.coalesce(func.sum(case((SM.movement_type == kind, SM.amount), else_=0)), 0)


async def socio_totals(session: AsyncSession, natillera_id: int, socio_id: int) -> dict:
    row = (
        await session.execute(
            select(_sum_of("abono"), _sum_of("descuento"), _sum_of("premio")).where(
                SM.natillera_id == natillera_id, SM.socio_id == socio_id
            )
        )
    ).one()
    abonos, descuentos, premios = (Decimal(v) for v in row)
    return {
        "abonos": abonos,
        "descuentos": descuentos,
        "premios": premios,
        "neto": abonos + premios - descuentos,
    }


async def natillera_ranking(session: AsyncSession, natillera_id: int) -> list[dict]:
    """Socios ordenados de mayor a menor ahorro neto, con % de participación."""
    ab, de, pr = _sum_of("abono"), _sum_of("descuento"), _sum_of("premio")
    rows = (
        await session.execute(
            select(User.id, User.full_name, User.username, ab, de, pr)
            .select_from(NatilleraMember)
            .join(User, User.id == NatilleraMember.socio_id)
            .outerjoin(SM, and_(SM.socio_id == User.id, SM.natillera_id == NatilleraMember.natillera_id))
            .where(NatilleraMember.natillera_id == natillera_id)
            .group_by(User.id, User.full_name, User.username)
        )
    ).all()

    items = []
    for socio_id, full_name, username, abonos, descuentos, premios in rows:
        abonos, descuentos, premios = Decimal(abonos), Decimal(descuentos), Decimal(premios)
        items.append(
            {
                "socio_id": socio_id,
                "full_name": full_name,
                "username": username,
                "abonos": abonos,
                "descuentos": descuentos,
                "premios": premios,
                "neto": abonos + premios - descuentos,
            }
        )
    items.sort(key=lambda i: (-i["neto"], i["full_name"].lower()))
    total = sum((i["neto"] for i in items if i["neto"] > 0), ZERO)
    for pos, item in enumerate(items, start=1):
        item["posicion"] = pos
        item["participacion"] = (
            float((item["neto"] / total * 100).quantize(Decimal("0.01"))) if total > 0 and item["neto"] > 0 else 0.0
        )
    return items


async def global_capital(session: AsyncSession) -> Decimal:
    value = (
        await session.execute(select(_sum_of("abono") + _sum_of("premio") - _sum_of("descuento")))
    ).scalar_one()
    return Decimal(value)
