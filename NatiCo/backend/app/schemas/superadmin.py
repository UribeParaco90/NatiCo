import re
from datetime import date, datetime

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

from app.schemas.common import Money, ORM
from app.services.username_service import is_valid_username, normalize_username


class AdminCreate(BaseModel):
    # Datos del administrador
    full_name: str = Field(min_length=5, max_length=150)
    cedula: str = Field(min_length=5, max_length=20)
    fecha_nacimiento: date
    fecha_expedicion_cedula: date
    username: str = Field(min_length=3, max_length=50)
    email: EmailStr
    whatsapp: str = Field(min_length=7, max_length=20)
    password: str = Field(min_length=8, max_length=64)
    # Natillera asignada
    natillera_name: str = Field(min_length=3, max_length=150)
    natillera_description: str | None = Field(default=None, max_length=500)
    start_date: date
    join_code: str | None = Field(default=None, min_length=4, max_length=24)
    join_deadline: datetime | None = None

    @field_validator("full_name", "natillera_name")
    @classmethod
    def _squash(cls, v: str) -> str:
        return " ".join(v.split())

    @field_validator("cedula")
    @classmethod
    def _cedula(cls, v: str) -> str:
        digits = re.sub(r"[.\s]", "", v)
        if not digits.isdigit():
            raise ValueError("La cédula solo debe contener números")
        return digits

    @field_validator("whatsapp")
    @classmethod
    def _wa(cls, v: str) -> str:
        cleaned = re.sub(r"[\s\-()]", "", v)
        if not re.fullmatch(r"\+?\d{7,15}", cleaned):
            raise ValueError("Número de WhatsApp inválido")
        return cleaned

    @field_validator("username")
    @classmethod
    def _user(cls, v: str) -> str:
        username = normalize_username(v)
        if not is_valid_username(username):
            raise ValueError("Usuario inválido: usa 3 a 30 letras, números, punto o guion bajo")
        return username

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        return v.lower()

    @field_validator("join_code")
    @classmethod
    def _code(cls, v: str | None) -> str | None:
        return v.strip().upper() if v else None

    @field_validator("password")
    @classmethod
    def _pwd(cls, v: str) -> str:
        if not (re.search(r"[A-Za-z]", v) and re.search(r"\d", v)):
            raise ValueError("La contraseña debe combinar letras y números")
        return v

    @model_validator(mode="after")
    def _dates(self):
        if self.fecha_nacimiento >= date.today():
            raise ValueError("La fecha de nacimiento no es válida")
        if self.fecha_expedicion_cedula <= self.fecha_nacimiento:
            raise ValueError("La fecha de expedición debe ser posterior al nacimiento")
        return self


class AdminStatus(BaseModel):
    is_active: bool


class AdminOut(ORM):
    id: int
    username: str
    full_name: str
    cedula: str
    email: str
    whatsapp: str
    is_active: bool
    created_at: datetime
    natillera_id: int | None = None
    natillera_name: str | None = None
    join_code: str | None = None
    members_count: int = 0


class GlobalMetrics(BaseModel):
    capital_consolidado: Money
    natilleras_activas: int
    natilleras_total: int
    administradores: int
    administradores_activos: int
    socios: int
