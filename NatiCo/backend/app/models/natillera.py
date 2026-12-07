from datetime import date, datetime

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Natillera(Base):
    __tablename__ = "natilleras"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    join_code: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    join_deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    admin_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date | None] = mapped_column(Date)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default="true")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class NatilleraMember(Base):
    __tablename__ = "natillera_members"
    __table_args__ = (UniqueConstraint("natillera_id", "socio_id"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    natillera_id: Mapped[int] = mapped_column(ForeignKey("natilleras.id", ondelete="CASCADE"), nullable=False)
    socio_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
