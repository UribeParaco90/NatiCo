"""Autenticación pública: login, registro de socio y recuperación de contraseña."""
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.core.security import (
    client_ip, create_token, decode_token, get_current_user, hash_password, rate_limit, verify_password,
)
from app.models.natillera import Natillera, NatilleraMember
from app.models.user import User
from app.schemas.auth import (
    JoinCodeCheck, LoginRequest, RecoverResetRequest, RecoverVerifyRequest, RegisterSocioRequest,
    ResetTokenResponse, TokenResponse, UserOut, UsernameCheck, UsernameSuggestions,
)
from app.schemas.common import Message
from app.services.natillera_service import join_window_open
from app.services.username_service import (
    is_valid_username, normalize_username, suggest_usernames, username_exists,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


async def build_user_out(session: AsyncSession, user: User) -> UserOut:
    out = UserOut.model_validate(user)
    nat = None
    if user.role == "admin":
        nat = (await session.execute(select(Natillera).where(Natillera.admin_id == user.id))).scalars().first()
    elif user.role == "socio":
        nat = (
            await session.execute(
                select(Natillera)
                .join(NatilleraMember, NatilleraMember.natillera_id == Natillera.id)
                .where(NatilleraMember.socio_id == user.id)
            )
        ).scalars().first()
    if nat:
        out.natillera_id, out.natillera_name = nat.id, nat.name
    return out


@router.post("/login", response_model=TokenResponse)
async def login(data: LoginRequest, request: Request, session: AsyncSession = Depends(get_session)):
    rate_limit(f"login:{client_ip(request)}:{data.username}", max_attempts=10, window_seconds=600)
    # Un @usuario siempre empieza por "@"; si no, es un correo electrónico.
    column = User.username if data.username.startswith("@") else func.lower(User.email)
    user = (await session.execute(select(User).where(column == data.username))).scalar_one_or_none()
    if user is None or not verify_password(data.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Usuario o contraseña incorrectos")
    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Tu cuenta está suspendida. Contacta al administrador.")
    return TokenResponse(
        access_token=create_token(user.id, user.role),
        user=await build_user_out(session, user),
    )


@router.get("/me", response_model=UserOut)
async def me(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)):
    return await build_user_out(session, user)


@router.get("/username-suggestions", response_model=UsernameSuggestions)
async def username_suggestions(full_name: str, session: AsyncSession = Depends(get_session)):
    return UsernameSuggestions(suggestions=await suggest_usernames(session, full_name))


@router.get("/username-check", response_model=UsernameCheck)
async def username_check(username: str, session: AsyncSession = Depends(get_session)):
    normalized = normalize_username(username)
    valid = is_valid_username(normalized)
    available = valid and not await username_exists(session, normalized)
    return UsernameCheck(username=normalized, valid=valid, available=available)


@router.get("/join-code-check", response_model=JoinCodeCheck)
async def join_code_check(code: str, request: Request, session: AsyncSession = Depends(get_session)):
    rate_limit(f"code:{client_ip(request)}", max_attempts=30, window_seconds=600)
    nat = (
        await session.execute(select(Natillera).where(Natillera.join_code == code.strip().upper()))
    ).scalar_one_or_none()
    if nat is None or not nat.is_active:
        return JoinCodeCheck(valid=False)
    return JoinCodeCheck(
        valid=True, natillera_name=nat.name, open=join_window_open(nat), join_deadline=nat.join_deadline
    )


@router.post("/register-socio", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register_socio(data: RegisterSocioRequest, request: Request, session: AsyncSession = Depends(get_session)):
    rate_limit(f"register:{client_ip(request)}", max_attempts=15, window_seconds=900)

    nat = (
        await session.execute(select(Natillera).where(Natillera.join_code == data.join_code))
    ).scalar_one_or_none()
    if nat is None or not nat.is_active:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "El código de la natillera no existe")
    if not join_window_open(nat):
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "El plazo para unirse a esta natillera ya terminó. Habla con tu administrador.",
        )

    for column, value, label in (
        (User.username, data.username, "El usuario"),
        (User.cedula, data.cedula, "La cédula"),
        (User.email, data.email, "El correo"),
    ):
        if (await session.execute(select(User.id).where(column == value))).first():
            raise HTTPException(status.HTTP_409_CONFLICT, f"{label} ya está registrado")

    user = User(
        role="socio",
        username=data.username,
        full_name=data.full_name,
        cedula=data.cedula,
        fecha_nacimiento=data.fecha_nacimiento,
        fecha_expedicion_cedula=data.fecha_expedicion_cedula,
        email=data.email,
        whatsapp=data.whatsapp,
        banco=data.banco,
        numero_cuenta_bancaria=data.numero_cuenta_bancaria,
        password_hash=hash_password(data.password),
    )
    session.add(user)
    try:
        await session.flush()
        session.add(NatilleraMember(natillera_id=nat.id, socio_id=user.id))
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya existe un usuario con esos datos")

    return TokenResponse(
        access_token=create_token(user.id, user.role),
        user=await build_user_out(session, user),
    )


@router.post("/recover-password/verify", response_model=ResetTokenResponse)
async def recover_verify(data: RecoverVerifyRequest, request: Request, session: AsyncSession = Depends(get_session)):
    rate_limit(f"recover:{client_ip(request)}", max_attempts=6, window_seconds=900)
    rate_limit(f"recover-id:{data.cedula}", max_attempts=6, window_seconds=900)
    user = (
        await session.execute(
            select(User).where(
                User.cedula == data.cedula,
                User.fecha_expedicion_cedula == data.fecha_expedicion_cedula,
            )
        )
    ).scalar_one_or_none()
    if user is None or not user.is_active:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Los datos no coinciden con ninguna cuenta")
    return ResetTokenResponse(
        reset_token=create_token(user.id, user.role, purpose="reset", minutes=10),
        full_name=user.full_name,
    )


@router.post("/recover-password/reset", response_model=Message)
async def recover_reset(data: RecoverResetRequest, session: AsyncSession = Depends(get_session)):
    payload = decode_token(data.reset_token, purpose="reset")
    user = (await session.execute(select(User).where(User.id == int(payload["sub"])))).scalar_one_or_none()
    if user is None or not user.is_active:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "No se pudo restablecer la contraseña")
    user.password_hash = hash_password(data.new_password)
    await session.commit()
    return Message(message="Contraseña actualizada. Ya puedes iniciar sesión.")
