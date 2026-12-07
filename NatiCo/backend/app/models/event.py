from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, Numeric, String, Text, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import ENUM
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base

event_type_enum = ENUM("general", "rifa", "polla", name="event_type_enum", create_type=False)


class Event(Base):
    __tablename__ = "events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    natillera_id: Mapped[int] = mapped_column(ForeignKey("natilleras.id", ondelete="CASCADE"), nullable=False)
    event_type: Mapped[str] = mapped_column(event_type_enum, nullable=False, default="general", server_default="general")
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    event_date: Mapped[date] = mapped_column(Date, nullable=False)
    location: Mapped[str | None] = mapped_column(String(150))
    ticket_price: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), default=0, server_default="0")
    prize_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), default=0, server_default="0")
    winning_number: Mapped[str | None] = mapped_column(String(20))
    winner_socio_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    won_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    uses_natillera_fund: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    natillera_investment: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class EventEntry(Base):
    __tablename__ = "event_entries"
    __table_args__ = (UniqueConstraint("event_id", "assigned_number"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    event_id: Mapped[int] = mapped_column(ForeignKey("events.id", ondelete="CASCADE"), nullable=False)
    socio_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    assigned_number: Mapped[str] = mapped_column(String(20), nullable=False)
    amount_due: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    is_paid: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    prize_added_to_savings: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
