from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Integer, Numeric, Text, func
from sqlalchemy.dialects.postgresql import ENUM
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base

saving_movement_type = ENUM("abono", "descuento", "premio", name="saving_movement_type", create_type=False)
payment_method_type = ENUM("efectivo", "transferencia", name="payment_method_type", create_type=False)


class SavingMovement(Base):
    __tablename__ = "savings_movements"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    natillera_id: Mapped[int] = mapped_column(ForeignKey("natilleras.id", ondelete="CASCADE"), nullable=False)
    socio_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    movement_type: Mapped[str] = mapped_column(saving_movement_type, nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    payment_method: Mapped[str | None] = mapped_column(payment_method_type)
    reason: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    recorded_by: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
