"""Normalización y sugerencias de @usuario."""
import re
import unicodedata

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User

USERNAME_BODY = re.compile(r"^[a-z0-9._]{3,30}$")


def _ascii(text: str) -> str:
    text = unicodedata.normalize("NFKD", text)
    return "".join(c for c in text if not unicodedata.combining(c))


def normalize_username(raw: str) -> str:
    """'  Juan.Perez ' -> '@juan.perez'  (siempre minúsculas y con @ al inicio)."""
    body = _ascii(raw or "").strip().lower().lstrip("@").replace(" ", "")
    return f"@{body}"


def is_valid_username(username: str) -> bool:
    return bool(USERNAME_BODY.match(username.lstrip("@")))


async def username_exists(session: AsyncSession, username: str) -> bool:
    row = await session.execute(select(User.id).where(User.username == username))
    return row.first() is not None


async def suggest_usernames(session: AsyncSession, full_name: str, limit: int = 6) -> list[str]:
    """Genera sugerencias disponibles a partir del nombre completo."""
    words = [re.sub(r"[^a-z0-9]", "", _ascii(w).lower()) for w in (full_name or "").split()]
    words = [w for w in words if w]
    if not words:
        return []
    first, last = words[0], words[-1] if len(words) > 1 else ""
    bases: list[str] = []
    if last:
        bases += [f"{first}.{last}", f"{first}{last}", f"{first[0]}{last}", f"{first}_{last}", f"{last}.{first}"]
    else:
        bases.append(first)
    suggestions: list[str] = []
    for base in bases:
        for candidate in (base, *(f"{base}{n}" for n in (7, 21, 99))):
            if len(candidate) < 3 or len(candidate) > 30:
                continue
            username = f"@{candidate}"
            if username not in suggestions and not await username_exists(session, username):
                suggestions.append(username)
                break
        if len(suggestions) >= limit:
            break
    return suggestions
