"""Motor SQLAlchemy asíncrono para Neon PostgreSQL."""
from collections.abc import AsyncGenerator

from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.core.config import settings


def _prepare_url(raw: str):
    """Convierte la URL de Neon al formato de asyncpg.

    Neon entrega `postgresql://...?sslmode=require&channel_binding=require`;
    asyncpg no entiende esos parámetros, así que se retiran y el SSL se pasa
    como argumento de conexión.
    """
    url = make_url(raw)
    query = dict(url.query)
    sslmode = query.pop("sslmode", None) or query.pop("ssl", None)
    query.pop("channel_binding", None)
    url = url.set(drivername="postgresql+asyncpg", query=query)
    connect_args: dict = {}
    if sslmode and sslmode not in ("disable", "false", "0"):
        connect_args["ssl"] = "require"
    return url, connect_args


_url, _connect_args = _prepare_url(settings.DATABASE_URL)

engine = create_async_engine(
    _url,
    connect_args=_connect_args,
    pool_pre_ping=True,   # Neon duerme las conexiones inactivas
    pool_recycle=300,
    pool_size=5,
    max_overflow=5,
)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


class Base(DeclarativeBase):
    pass


async def get_session() -> AsyncGenerator[AsyncSession, None]:
    async with SessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
