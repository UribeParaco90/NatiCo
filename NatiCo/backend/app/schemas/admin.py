from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from app.core.timeutils import as_aware
from app.schemas.common import Money, ORM, clean_text


# ----------------------------- natillera -----------------------------
class JoinWindowUpdate(BaseModel):
    join_deadline: datetime | None = None

    @field_validator("join_deadline")
    @classmethod
    def _tz(cls, v):
        return as_aware(v)


class NatilleraOut(ORM):
    id: int
    name: str
    description: str | None = None
    join_code: str
    join_deadline: datetime | None = None
    start_date: date
    is_active: bool
    join_open: bool = True
    members_count: int = 0
    total_savings: Money = Decimal("0")
    active_loans_balance: Money = Decimal("0")


class MemberOut(BaseModel):
    socio_id: int
    full_name: str
    username: str
    email: str
    whatsapp: str
    banco: str | None = None
    numero_cuenta_bancaria: str | None = None
    joined_at: datetime


# ------------------------------- ahorros -------------------------------
class DepositRequest(BaseModel):
    socio_id: int
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    occurred_at: datetime
    payment_method: Literal["efectivo", "transferencia"]
    notes: str | None = Field(default=None, max_length=500)

    @field_validator("occurred_at")
    @classmethod
    def _tz(cls, v):
        return as_aware(v)

    @field_validator("notes")
    @classmethod
    def _n(cls, v):
        return clean_text(v)


class DeductRequest(BaseModel):
    socio_id: int
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    reason: str = Field(max_length=500)
    occurred_at: datetime | None = None
    notes: str | None = Field(default=None, max_length=500)

    @field_validator("reason")
    @classmethod
    def _reason(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 5:
            raise ValueError("El motivo es obligatorio (mínimo 5 caracteres)")
        return v

    @field_validator("occurred_at")
    @classmethod
    def _tz(cls, v):
        return as_aware(v)

    @field_validator("notes")
    @classmethod
    def _n(cls, v):
        return clean_text(v)


class MovementOut(ORM):
    id: int
    socio_id: int
    socio_name: str | None = None
    movement_type: str
    amount: Money
    occurred_at: datetime
    payment_method: str | None = None
    reason: str | None = None
    notes: str | None = None


class RankingItem(BaseModel):
    posicion: int
    socio_id: int
    full_name: str
    username: str
    abonos: Money
    descuentos: Money
    premios: Money
    neto: Money
    participacion: float


class RankingOut(BaseModel):
    total: Money
    items: list[RankingItem]


# ------------------------------ préstamos ------------------------------
class LoanCreate(BaseModel):
    socio_id: int
    principal_amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    interest_rate_percent: Decimal = Field(ge=0, le=100, max_digits=5, decimal_places=2)
    term_months: int = Field(default=1, ge=1, le=120)
    disbursed_at: date | None = None


class LoanPaymentCreate(BaseModel):
    payment_amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    payment_date: date | None = None


class LoanPaymentOut(ORM):
    id: int
    loan_id: int
    payment_amount: Money
    interest_covered: Money
    principal_covered: Money
    balance_after: Money
    payment_date: date


class LoanOut(ORM):
    id: int
    socio_id: int
    socio_name: str | None = None
    principal_amount: Money
    interest_rate_percent: Money
    term_months: int
    remaining_principal: Money
    total_interest_paid: Money
    status: str
    disbursed_at: date
    interest_due: Money = Decimal("0")


# ------------------------------- eventos -------------------------------
class EventCreate(BaseModel):
    event_type: Literal["general", "rifa", "polla"] = "general"
    title: str = Field(min_length=3, max_length=150)
    description: str | None = Field(default=None, max_length=1000)
    event_date: date
    location: str | None = Field(default=None, max_length=150)
    ticket_price: Decimal = Field(default=Decimal("0"), ge=0, max_digits=14, decimal_places=2)
    prize_amount: Decimal = Field(default=Decimal("0"), ge=0, max_digits=14, decimal_places=2)
    uses_natillera_fund: bool = False
    natillera_investment: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)

    @field_validator("title")
    @classmethod
    def _t(cls, v):
        return " ".join(v.split())

    @field_validator("description", "location")
    @classmethod
    def _c(cls, v):
        return clean_text(v)

    @model_validator(mode="after")
    def _rules(self):
        if self.event_type in ("rifa", "polla") and self.ticket_price <= 0:
            raise ValueError("Una rifa o polla necesita un valor de boleta mayor a 0")
        if self.event_type == "general":
            self.ticket_price = Decimal("0")
            self.prize_amount = Decimal("0")
        if not self.uses_natillera_fund:
            self.natillera_investment = None
        elif self.natillera_investment is None:
            raise ValueError("Indica el monto de inversión de la natillera")
        return self


class EntryCreate(BaseModel):
    socio_id: int
    assigned_number: str = Field(min_length=1, max_length=20)
    amount_due: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)

    @field_validator("assigned_number")
    @classmethod
    def _num(cls, v: str) -> str:
        return v.strip()


class EntryPaymentUpdate(BaseModel):
    is_paid: bool


class WinnerRequest(BaseModel):
    entry_id: int


class EntryOut(ORM):
    id: int
    socio_id: int
    socio_name: str | None = None
    assigned_number: str
    amount_due: Money
    is_paid: bool
    paid_at: datetime | None = None
    prize_added_to_savings: bool


class EventOut(ORM):
    id: int
    event_type: str
    title: str
    description: str | None = None
    event_date: date
    location: str | None = None
    ticket_price: Money | None = None
    prize_amount: Money | None = None
    winning_number: str | None = None
    winner_socio_id: int | None = None
    winner_name: str | None = None
    won_at: datetime | None = None
    uses_natillera_fund: bool
    natillera_investment: Money | None = None
    entries_count: int = 0
    paid_count: int = 0
    collected: Money = Decimal("0")


class EventDetail(EventOut):
    entries: list[EntryOut] = []
