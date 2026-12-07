"""Reglas de cálculo de préstamos.

La tasa configurada (%) se aplica por periodo (mensual) sobre el capital pendiente.
Cada abono cubre primero el interés del periodo y el resto amortiza capital.
"""
from decimal import ROUND_HALF_UP, Decimal

CENT = Decimal("0.01")


def money(value) -> Decimal:
    return Decimal(value).quantize(CENT, rounding=ROUND_HALF_UP)


def interest_due(remaining_principal: Decimal, rate_percent: Decimal) -> Decimal:
    return money(Decimal(remaining_principal) * Decimal(rate_percent) / Decimal(100))


def split_payment(remaining_principal: Decimal, rate_percent: Decimal, payment: Decimal) -> dict:
    """Desglosa un abono en interés cubierto y amortización a capital.

    Lanza ValueError si el abono excede lo adeudado (capital + interés del periodo).
    """
    remaining = money(remaining_principal)
    payment = money(payment)
    due = interest_due(remaining, rate_percent)
    max_payment = remaining + due
    if payment > max_payment:
        raise ValueError(
            f"El abono excede lo adeudado. Máximo permitido: {max_payment} "
            f"(capital {remaining} + interés {due})."
        )
    interest_covered = min(payment, due)
    principal_covered = payment - interest_covered
    return {
        "interest_due": due,
        "interest_covered": interest_covered,
        "principal_covered": principal_covered,
        "balance_after": remaining - principal_covered,
    }
