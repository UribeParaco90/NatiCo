"""Utilidades de fecha/hora (zona horaria de Colombia)."""
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

BOGOTA = ZoneInfo("America/Bogota")


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def as_aware(dt: datetime | None) -> datetime | None:
    """Si llega una fecha sin zona horaria, se interpreta como hora de Colombia."""
    if dt is None:
        return None
    return dt.replace(tzinfo=BOGOTA) if dt.tzinfo is None else dt
