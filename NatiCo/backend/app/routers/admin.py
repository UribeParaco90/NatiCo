"""Rol Administrador (líder de natillera): ahorros, préstamos, eventos y rifas."""
from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.core.security import require_roles
from app.core.timeutils import now_utc
from app.models.event import Event, EventEntry
from app.models.loan import Loan, LoanPayment
from app.models.natillera import Natillera, NatilleraMember
from app.models.saving import SavingMovement
from app.models.user import User
from app.schemas.admin import (
    DeductRequest, DepositRequest, EntryCreate, EntryOut, EntryPaymentUpdate, EventCreate, EventDetail,
    EventOut, JoinWindowUpdate, LoanCreate, LoanOut, LoanPaymentCreate, LoanPaymentOut, MemberOut,
    MovementOut, NatilleraOut, RankingItem, RankingOut, WinnerRequest,
)
from app.services.loan_calculator import interest_due, money, split_payment
from app.services.natillera_service import admin_natillera, ensure_member, join_window_open
from app.services.savings_stats import natillera_ranking, socio_totals

router = APIRouter(prefix="/api/admin", tags=["admin"])
only_admin = require_roles("admin")


async def current_natillera(user: User = Depends(only_admin), session: AsyncSession = Depends(get_session)) -> Natillera:
    return await admin_natillera(session, user)


# ============================ natillera ============================
@router.get("/natillera", response_model=NatilleraOut)
async def get_natillera(nat: Natillera = Depends(current_natillera), session: AsyncSession = Depends(get_session)):
    members = (
        await session.execute(select(func.count()).select_from(NatilleraMember).where(NatilleraMember.natillera_id == nat.id))
    ).scalar_one()
    ranking = await natillera_ranking(session, nat.id)
    loans_balance = (
        await session.execute(
            select(func.coalesce(func.sum(Loan.remaining_principal), 0)).where(
                Loan.natillera_id == nat.id, Loan.status != "pagado"
            )
        )
    ).scalar_one()
    out = NatilleraOut.model_validate(nat)
    out.join_open = join_window_open(nat)
    out.members_count = members
    out.total_savings = sum((i["neto"] for i in ranking), Decimal("0"))
    out.active_loans_balance = Decimal(loans_balance)
    return out


@router.patch("/natillera/join-window", response_model=NatilleraOut)
async def set_join_window(
    data: JoinWindowUpdate, nat: Natillera = Depends(current_natillera), session: AsyncSession = Depends(get_session)
):
    nat.join_deadline = data.join_deadline
    await session.commit()
    return await get_natillera(nat, session)


@router.get("/members", response_model=list[MemberOut])
async def list_members(nat: Natillera = Depends(current_natillera), session: AsyncSession = Depends(get_session)):
    rows = (
        await session.execute(
            select(User, NatilleraMember.joined_at)
            .join(NatilleraMember, NatilleraMember.socio_id == User.id)
            .where(NatilleraMember.natillera_id == nat.id)
            .order_by(User.full_name)
        )
    ).all()
    return [
        MemberOut(
            socio_id=u.id, full_name=u.full_name, username=u.username, email=u.email, whatsapp=u.whatsapp,
            banco=u.banco, numero_cuenta_bancaria=u.numero_cuenta_bancaria, joined_at=joined,
        )
        for u, joined in rows
    ]


# ============================== ahorros ==============================
@router.post("/savings/deposit", response_model=MovementOut, status_code=status.HTTP_201_CREATED)
async def deposit(
    data: DepositRequest, nat: Natillera = Depends(current_natillera),
    admin: User = Depends(only_admin), session: AsyncSession = Depends(get_session),
):
    socio = await ensure_member(session, nat.id, data.socio_id)
    mv = SavingMovement(
        natillera_id=nat.id, socio_id=socio.id, movement_type="abono", amount=data.amount,
        occurred_at=data.occurred_at, payment_method=data.payment_method, notes=data.notes, recorded_by=admin.id,
    )
    session.add(mv)
    await session.commit()
    out = MovementOut.model_validate(mv)
    out.socio_name = socio.full_name
    return out


@router.post("/savings/deduct", response_model=MovementOut, status_code=status.HTTP_201_CREATED)
async def deduct(
    data: DeductRequest, nat: Natillera = Depends(current_natillera),
    admin: User = Depends(only_admin), session: AsyncSession = Depends(get_session),
):
    socio = await ensure_member(session, nat.id, data.socio_id)
    # Bloquea la fila de pertenencia para que dos descuentos simultáneos no dejen saldo negativo.
    await session.execute(
        select(NatilleraMember.id)
        .where(NatilleraMember.natillera_id == nat.id, NatilleraMember.socio_id == socio.id)
        .with_for_update()
    )
    totals = await socio_totals(session, nat.id, socio.id)
    if data.amount > totals["neto"]:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            f"Saldo insuficiente: el ahorro neto de {socio.full_name} es {totals['neto']:,.2f}.",
        )
    mv = SavingMovement(
        natillera_id=nat.id, socio_id=socio.id, movement_type="descuento", amount=data.amount,
        occurred_at=data.occurred_at or now_utc(), reason=data.reason, notes=data.notes, recorded_by=admin.id,
    )
    session.add(mv)
    await session.commit()
    out = MovementOut.model_validate(mv)
    out.socio_name = socio.full_name
    return out


@router.get("/savings/ranking", response_model=RankingOut)
async def ranking(nat: Natillera = Depends(current_natillera), session: AsyncSession = Depends(get_session)):
    items = await natillera_ranking(session, nat.id)
    return RankingOut(total=sum((i["neto"] for i in items), Decimal("0")), items=[RankingItem(**i) for i in items])


@router.get("/savings/movements", response_model=list[MovementOut])
async def movements(
    socio_id: int | None = None, limit: int = 100,
    nat: Natillera = Depends(current_natillera), session: AsyncSession = Depends(get_session),
):
    q = (
        select(SavingMovement, User.full_name)
        .join(User, User.id == SavingMovement.socio_id)
        .where(SavingMovement.natillera_id == nat.id)
        .order_by(SavingMovement.occurred_at.desc(), SavingMovement.id.desc())
        .limit(min(max(limit, 1), 500))
    )
    if socio_id:
        q = q.where(SavingMovement.socio_id == socio_id)
    result = []
    for mv, name in (await session.execute(q)).all():
        item = MovementOut.model_validate(mv)
        item.socio_name = name
        result.append(item)
    return result


# ============================= préstamos =============================
def _loan_out(loan: Loan, socio_name: str | None = None) -> LoanOut:
    out = LoanOut.model_validate(loan)
    out.socio_name = socio_name
    out.interest_due = interest_due(loan.remaining_principal, loan.interest_rate_percent) if loan.status != "pagado" else Decimal("0")
    return out


@router.post("/loans", response_model=LoanOut, status_code=status.HTTP_201_CREATED)
async def create_loan(
    data: LoanCreate, nat: Natillera = Depends(current_natillera),
    admin: User = Depends(only_admin), session: AsyncSession = Depends(get_session),
):
    socio = await ensure_member(session, nat.id, data.socio_id)
    loan = Loan(
        natillera_id=nat.id, socio_id=socio.id, principal_amount=data.principal_amount,
        interest_rate_percent=data.interest_rate_percent, term_months=data.term_months,
        remaining_principal=data.principal_amount, disbursed_at=data.disbursed_at or date.today(),
        approved_by=admin.id,
    )
    session.add(loan)
    await session.commit()
    return _loan_out(loan, socio.full_name)


@router.get("/loans", response_model=list[LoanOut])
async def list_loans(
    socio_id: int | None = None, nat: Natillera = Depends(current_natillera), session: AsyncSession = Depends(get_session)
):
    q = (
        select(Loan, User.full_name)
        .join(User, User.id == Loan.socio_id)
        .where(Loan.natillera_id == nat.id)
        .order_by(Loan.status, Loan.disbursed_at.desc(), Loan.id.desc())
    )
    if socio_id:
        q = q.where(Loan.socio_id == socio_id)
    return [_loan_out(loan, name) for loan, name in (await session.execute(q)).all()]


async def _get_loan(session: AsyncSession, nat: Natillera, loan_id: int, lock: bool = False) -> Loan:
    q = select(Loan).where(Loan.id == loan_id, Loan.natillera_id == nat.id)
    if lock:
        q = q.with_for_update()
    loan = (await session.execute(q)).scalar_one_or_none()
    if loan is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Préstamo no encontrado")
    return loan


@router.post("/loans/{loan_id}/payments", response_model=LoanPaymentOut, status_code=status.HTTP_201_CREATED)
async def pay_loan(
    loan_id: int, data: LoanPaymentCreate, nat: Natillera = Depends(current_natillera),
    admin: User = Depends(only_admin), session: AsyncSession = Depends(get_session),
):
    loan = await _get_loan(session, nat, loan_id, lock=True)
    if loan.status == "pagado" or loan.remaining_principal <= 0:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Este préstamo ya está pagado")
    try:
        split = split_payment(loan.remaining_principal, loan.interest_rate_percent, data.payment_amount)
    except ValueError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc))
    payment = LoanPayment(
        loan_id=loan.id, payment_amount=money(data.payment_amount), interest_covered=split["interest_covered"],
        principal_covered=split["principal_covered"], balance_after=split["balance_after"],
        payment_date=data.payment_date or date.today(), recorded_by=admin.id,
    )
    loan.remaining_principal = split["balance_after"]
    loan.total_interest_paid = money(loan.total_interest_paid + split["interest_covered"])
    if loan.remaining_principal <= 0:
        loan.status = "pagado"
    elif loan.status == "mora":
        loan.status = "activo"
    session.add(payment)
    await session.commit()
    return payment


@router.get("/loans/{loan_id}/payments", response_model=list[LoanPaymentOut])
async def loan_payments(
    loan_id: int, nat: Natillera = Depends(current_natillera), session: AsyncSession = Depends(get_session)
):
    await _get_loan(session, nat, loan_id)
    rows = await session.execute(
        select(LoanPayment).where(LoanPayment.loan_id == loan_id).order_by(LoanPayment.payment_date.desc(), LoanPayment.id.desc())
    )
    return rows.scalars().all()


@router.patch("/loans/{loan_id}/mora", response_model=LoanOut)
async def toggle_mora(loan_id: int, nat: Natillera = Depends(current_natillera), session: AsyncSession = Depends(get_session)):
    loan = await _get_loan(session, nat, loan_id, lock=True)
    if loan.status == "pagado":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Este préstamo ya está pagado")
    loan.status = "activo" if loan.status == "mora" else "mora"
    await session.commit()
    name = (await session.execute(select(User.full_name).where(User.id == loan.socio_id))).scalar_one()
    return _loan_out(loan, name)


# ======================== eventos, rifas y pollas ========================
async def _event_out(session: AsyncSession, ev: Event, detail: bool = False):
    rows = (
        await session.execute(
            select(EventEntry, User.full_name)
            .join(User, User.id == EventEntry.socio_id)
            .where(EventEntry.event_id == ev.id)
            .order_by(EventEntry.assigned_number)
        )
    ).all()
    entries = []
    for entry, name in rows:
        e = EntryOut.model_validate(entry)
        e.socio_name = name
        entries.append(e)
    winner_name = None
    if ev.winner_socio_id:
        winner_name = (await session.execute(select(User.full_name).where(User.id == ev.winner_socio_id))).scalar_one_or_none()
    base = dict(
        id=ev.id, event_type=ev.event_type, title=ev.title, description=ev.description, event_date=ev.event_date,
        location=ev.location, ticket_price=ev.ticket_price, prize_amount=ev.prize_amount,
        winning_number=ev.winning_number, winner_socio_id=ev.winner_socio_id, winner_name=winner_name,
        won_at=ev.won_at, uses_natillera_fund=ev.uses_natillera_fund, natillera_investment=ev.natillera_investment,
        entries_count=len(entries), paid_count=sum(1 for e in entries if e.is_paid),
        collected=sum((e.amount_due for e in entries if e.is_paid), Decimal("0")),
    )
    return EventDetail(**base, entries=entries) if detail else EventOut(**base)


async def _get_event(session: AsyncSession, nat: Natillera, event_id: int) -> Event:
    ev = (
        await session.execute(select(Event).where(Event.id == event_id, Event.natillera_id == nat.id))
    ).scalar_one_or_none()
    if ev is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Evento no encontrado")
    return ev


@router.post("/events", response_model=EventOut, status_code=status.HTTP_201_CREATED)
async def create_event(
    data: EventCreate, nat: Natillera = Depends(current_natillera),
    admin: User = Depends(only_admin), session: AsyncSession = Depends(get_session),
):
    ev = Event(natillera_id=nat.id, created_by=admin.id, **data.model_dump())
    session.add(ev)
    await session.commit()
    return await _event_out(session, ev)


@router.get("/events", response_model=list[EventOut])
async def list_events(nat: Natillera = Depends(current_natillera), session: AsyncSession = Depends(get_session)):
    events = (
        await session.execute(select(Event).where(Event.natillera_id == nat.id).order_by(Event.event_date.desc(), Event.id.desc()))
    ).scalars().all()
    return [await _event_out(session, ev) for ev in events]


@router.get("/events/{event_id}", response_model=EventDetail)
async def get_event(event_id: int, nat: Natillera = Depends(current_natillera), session: AsyncSession = Depends(get_session)):
    return await _event_out(session, await _get_event(session, nat, event_id), detail=True)


@router.post("/events/{event_id}/entries", response_model=EventDetail, status_code=status.HTTP_201_CREATED)
async def add_entry(
    event_id: int, data: EntryCreate, nat: Natillera = Depends(current_natillera),
    session: AsyncSession = Depends(get_session),
):
    ev = await _get_event(session, nat, event_id)
    if ev.event_type == "general":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Los eventos generales no usan números")
    if ev.winner_socio_id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "El evento ya tiene ganador")
    await ensure_member(session, nat.id, data.socio_id)
    taken = (
        await session.execute(
            select(EventEntry.id).where(EventEntry.event_id == ev.id, EventEntry.assigned_number == data.assigned_number)
        )
    ).first()
    if taken:
        raise HTTPException(status.HTTP_409_CONFLICT, f"El número {data.assigned_number} ya está asignado")
    session.add(
        EventEntry(
            event_id=ev.id, socio_id=data.socio_id, assigned_number=data.assigned_number,
            amount_due=data.amount_due if data.amount_due is not None else (ev.ticket_price or Decimal("0")),
        )
    )
    await session.commit()
    return await _event_out(session, ev, detail=True)


@router.patch("/events/{event_id}/entries/{entry_id}/payment", response_model=EventDetail)
async def mark_entry_paid(
    event_id: int, entry_id: int, data: EntryPaymentUpdate,
    nat: Natillera = Depends(current_natillera), session: AsyncSession = Depends(get_session),
):
    ev = await _get_event(session, nat, event_id)
    entry = (
        await session.execute(select(EventEntry).where(EventEntry.id == entry_id, EventEntry.event_id == ev.id))
    ).scalar_one_or_none()
    if entry is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Número no encontrado")
    if not data.is_paid and ev.winning_number == entry.assigned_number:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "No puedes quitar el pago del número ganador")
    entry.is_paid = data.is_paid
    entry.paid_at = now_utc() if data.is_paid else None
    await session.commit()
    return await _event_out(session, ev, detail=True)


@router.post("/events/{event_id}/winner", response_model=EventDetail)
async def declare_winner(
    event_id: int, data: WinnerRequest, nat: Natillera = Depends(current_natillera),
    session: AsyncSession = Depends(get_session),
):
    ev = await _get_event(session, nat, event_id)
    if ev.event_type == "general":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Los eventos generales no tienen ganador")
    if ev.winner_socio_id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "El evento ya tiene un ganador declarado")
    entry = (
        await session.execute(select(EventEntry).where(EventEntry.id == data.entry_id, EventEntry.event_id == ev.id))
    ).scalar_one_or_none()
    if entry is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Número no encontrado")
    if not entry.is_paid:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "El número ganador debe tener la boleta pagada")
    ev.winning_number = entry.assigned_number
    ev.winner_socio_id = entry.socio_id
    ev.won_at = now_utc()
    await session.commit()
    return await _event_out(session, ev, detail=True)
