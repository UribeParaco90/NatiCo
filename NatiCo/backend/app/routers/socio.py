"""Rol Socio: consulta individual de ahorros, préstamos y participaciones."""
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.core.security import require_roles
from app.core.timeutils import now_utc
from app.models.event import Event, EventEntry
from app.models.loan import Loan, LoanPayment
from app.models.saving import SavingMovement
from app.models.user import User
from app.schemas.admin import LoanOut, LoanPaymentOut, MovementOut
from app.schemas.common import Message
from app.schemas.socio import SocioParticipation, SocioSummary
from app.services.loan_calculator import interest_due
from app.services.natillera_service import socio_natillera
from app.services.savings_stats import natillera_ranking, socio_totals

router = APIRouter(prefix="/api/socio", tags=["socio"])
only_socio = require_roles("socio")


@router.get("/me/summary", response_model=SocioSummary)
async def summary(me: User = Depends(only_socio), session: AsyncSession = Depends(get_session)):
    nat = await socio_natillera(session, me)
    totals = await socio_totals(session, nat.id, me.id)
    ranking = await natillera_ranking(session, nat.id)
    pos = next((i["posicion"] for i in ranking if i["socio_id"] == me.id), None)
    loans = (
        await session.execute(select(Loan).where(Loan.natillera_id == nat.id, Loan.socio_id == me.id))
    ).scalars().all()
    return SocioSummary(
        natillera_name=nat.name, join_code=nat.join_code,
        abonos=totals["abonos"], descuentos=totals["descuentos"], premios=totals["premios"],
        ahorro_neto=totals["neto"], posicion=pos, total_socios=len(ranking),
        saldo_prestamos=sum((l.remaining_principal for l in loans if l.status != "pagado"), Decimal("0")),
        intereses_pagados=sum((l.total_interest_paid for l in loans), Decimal("0")),
        prestamos_activos=sum(1 for l in loans if l.status != "pagado"),
        full_name=me.full_name, username=me.username, email=me.email, whatsapp=me.whatsapp,
        banco=me.banco, numero_cuenta_bancaria=me.numero_cuenta_bancaria,
    )


@router.get("/me/movements", response_model=list[MovementOut])
async def my_movements(limit: int = 200, me: User = Depends(only_socio), session: AsyncSession = Depends(get_session)):
    nat = await socio_natillera(session, me)
    rows = (
        await session.execute(
            select(SavingMovement)
            .where(SavingMovement.natillera_id == nat.id, SavingMovement.socio_id == me.id)
            .order_by(SavingMovement.occurred_at.desc(), SavingMovement.id.desc())
            .limit(min(max(limit, 1), 500))
        )
    ).scalars().all()
    return rows


@router.get("/me/loans", response_model=list[dict])
async def my_loans(me: User = Depends(only_socio), session: AsyncSession = Depends(get_session)):
    nat = await socio_natillera(session, me)
    loans = (
        await session.execute(
            select(Loan).where(Loan.natillera_id == nat.id, Loan.socio_id == me.id).order_by(Loan.disbursed_at.desc(), Loan.id.desc())
        )
    ).scalars().all()
    result = []
    for loan in loans:
        out = LoanOut.model_validate(loan)
        out.interest_due = interest_due(loan.remaining_principal, loan.interest_rate_percent) if loan.status != "pagado" else Decimal("0")
        pays = (
            await session.execute(
                select(LoanPayment).where(LoanPayment.loan_id == loan.id).order_by(LoanPayment.payment_date.desc(), LoanPayment.id.desc())
            )
        ).scalars().all()
        result.append(
            {
                **out.model_dump(mode="json"),
                "payments": [LoanPaymentOut.model_validate(p).model_dump(mode="json") for p in pays],
            }
        )
    return result


@router.get("/me/events", response_model=list[SocioParticipation])
async def my_events(me: User = Depends(only_socio), session: AsyncSession = Depends(get_session)):
    rows = (
        await session.execute(
            select(EventEntry, Event)
            .join(Event, Event.id == EventEntry.event_id)
            .where(EventEntry.socio_id == me.id)
            .order_by(Event.event_date.desc(), EventEntry.id.desc())
        )
    ).all()
    return [
        SocioParticipation(
            event_id=ev.id, entry_id=en.id, title=ev.title, event_type=ev.event_type, event_date=ev.event_date,
            assigned_number=en.assigned_number, amount_due=en.amount_due, is_paid=en.is_paid,
            prize_amount=ev.prize_amount,
            won=ev.winner_socio_id == me.id and ev.winning_number == en.assigned_number,
            prize_added_to_savings=en.prize_added_to_savings, won_at=ev.won_at,
        )
        for en, ev in rows
    ]


@router.post("/events/{event_id}/claim-to-savings", response_model=Message)
async def claim_to_savings(event_id: int, me: User = Depends(only_socio), session: AsyncSession = Depends(get_session)):
    nat = await socio_natillera(session, me)
    ev = (
        await session.execute(select(Event).where(Event.id == event_id, Event.natillera_id == nat.id))
    ).scalar_one_or_none()
    if ev is None or ev.winner_socio_id != me.id or not ev.winning_number:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Este premio no te corresponde")
    entry = (
        await session.execute(
            select(EventEntry)
            .where(
                EventEntry.event_id == ev.id,
                EventEntry.socio_id == me.id,
                EventEntry.assigned_number == ev.winning_number,
            )
            .with_for_update()
        )
    ).scalar_one_or_none()
    if entry is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Este premio no te corresponde")
    if entry.prize_added_to_savings:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Este premio ya fue agregado a tus ahorros")
    prize = ev.prize_amount or Decimal("0")
    if prize <= 0:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Este evento no tiene un premio en dinero")
    session.add(
        SavingMovement(
            natillera_id=nat.id, socio_id=me.id, movement_type="premio", amount=prize, occurred_at=now_utc(),
            reason=f"Premio {ev.event_type}: {ev.title} (número {entry.assigned_number})", recorded_by=me.id,
        )
    )
    entry.prize_added_to_savings = True
    await session.commit()
    return Message(message=f"¡Listo! Se sumaron {prize:,.0f} a tus ahorros.")
