"""Rol SuperAdmin (programador): métricas globales y gestión de administradores."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.core.security import hash_password, require_roles
from app.models.natillera import Natillera, NatilleraMember
from app.models.user import User
from app.schemas.superadmin import AdminCreate, AdminOut, AdminStatus, GlobalMetrics
from app.services.natillera_service import generate_join_code
from app.services.savings_stats import global_capital

router = APIRouter(prefix="/api/superadmin", tags=["superadmin"])
only_superadmin = require_roles("superadmin")


async def _admin_rows(session: AsyncSession, admin_id: int | None = None) -> list[AdminOut]:
    members = (
        select(NatilleraMember.natillera_id, func.count().label("n"))
        .group_by(NatilleraMember.natillera_id)
        .subquery()
    )
    q = (
        select(User, Natillera, func.coalesce(members.c.n, 0))
        .outerjoin(Natillera, Natillera.admin_id == User.id)
        .outerjoin(members, members.c.natillera_id == Natillera.id)
        .where(User.role == "admin")
        .order_by(User.created_at.desc())
    )
    if admin_id is not None:
        q = q.where(User.id == admin_id)
    out = []
    for user, nat, n in (await session.execute(q)).all():
        out.append(
            AdminOut(
                id=user.id, username=user.username, full_name=user.full_name, cedula=user.cedula,
                email=user.email, whatsapp=user.whatsapp, is_active=user.is_active, created_at=user.created_at,
                natillera_id=nat.id if nat else None, natillera_name=nat.name if nat else None,
                join_code=nat.join_code if nat else None, members_count=int(n),
            )
        )
    return out


@router.get("/metrics", response_model=GlobalMetrics)
async def metrics(session: AsyncSession = Depends(get_session), _: User = Depends(only_superadmin)):
    count = lambda q: session.execute(q)  # noqa: E731
    nat_total = (await count(select(func.count()).select_from(Natillera))).scalar_one()
    nat_active = (await count(select(func.count()).select_from(Natillera).where(Natillera.is_active))).scalar_one()
    admins = (await count(select(func.count()).select_from(User).where(User.role == "admin"))).scalar_one()
    admins_active = (
        await count(select(func.count()).select_from(User).where(User.role == "admin", User.is_active))
    ).scalar_one()
    socios = (await count(select(func.count()).select_from(User).where(User.role == "socio"))).scalar_one()
    return GlobalMetrics(
        capital_consolidado=await global_capital(session),
        natilleras_activas=nat_active,
        natilleras_total=nat_total,
        administradores=admins,
        administradores_activos=admins_active,
        socios=socios,
    )


@router.get("/admins", response_model=list[AdminOut])
async def list_admins(session: AsyncSession = Depends(get_session), _: User = Depends(only_superadmin)):
    return await _admin_rows(session)


@router.post("/admins", response_model=AdminOut, status_code=status.HTTP_201_CREATED)
async def create_admin(
    data: AdminCreate, session: AsyncSession = Depends(get_session), me: User = Depends(only_superadmin)
):
    for column, value, label in (
        (User.username, data.username, "El usuario"),
        (User.cedula, data.cedula, "La cédula"),
        (User.email, data.email, "El correo"),
    ):
        if (await session.execute(select(User.id).where(column == value))).first():
            raise HTTPException(status.HTTP_409_CONFLICT, f"{label} ya está registrado")

    if data.join_code:
        if (await session.execute(select(Natillera.id).where(Natillera.join_code == data.join_code))).first():
            raise HTTPException(status.HTTP_409_CONFLICT, "Ese código de natillera ya existe")
        code = data.join_code
    else:
        code = await generate_join_code(session, data.natillera_name)

    admin = User(
        role="admin", username=data.username, full_name=data.full_name, cedula=data.cedula,
        fecha_nacimiento=data.fecha_nacimiento, fecha_expedicion_cedula=data.fecha_expedicion_cedula,
        email=data.email, whatsapp=data.whatsapp, password_hash=hash_password(data.password),
        created_by=me.id,
    )
    session.add(admin)
    try:
        await session.flush()
        session.add(
            Natillera(
                name=data.natillera_name, description=data.natillera_description, join_code=code,
                join_deadline=data.join_deadline, admin_id=admin.id, start_date=data.start_date,
            )
        )
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya existe un registro con esos datos")
    return (await _admin_rows(session, admin.id))[0]


@router.patch("/admins/{admin_id}/status", response_model=AdminOut)
async def set_admin_status(
    admin_id: int, data: AdminStatus,
    session: AsyncSession = Depends(get_session), _: User = Depends(only_superadmin),
):
    admin = (
        await session.execute(select(User).where(User.id == admin_id, User.role == "admin"))
    ).scalar_one_or_none()
    if admin is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Administrador no encontrado")
    admin.is_active = data.is_active
    nat = (await session.execute(select(Natillera).where(Natillera.admin_id == admin.id))).scalars().first()
    if nat:
        nat.is_active = data.is_active
    await session.commit()
    return (await _admin_rows(session, admin.id))[0]
