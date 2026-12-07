from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel

from app.schemas.common import Money


class SocioSummary(BaseModel):
    natillera_name: str
    join_code: str
    abonos: Money
    descuentos: Money
    premios: Money
    ahorro_neto: Money
    posicion: int | None = None
    total_socios: int = 0
    saldo_prestamos: Money = Decimal("0")
    intereses_pagados: Money = Decimal("0")
    prestamos_activos: int = 0
    full_name: str
    username: str
    email: str
    whatsapp: str
    banco: str | None = None
    numero_cuenta_bancaria: str | None = None


class SocioParticipation(BaseModel):
    event_id: int
    entry_id: int
    title: str
    event_type: str
    event_date: date
    assigned_number: str
    amount_due: Money
    is_paid: bool
    prize_amount: Money | None = None
    won: bool
    prize_added_to_savings: bool
    won_at: datetime | None = None
