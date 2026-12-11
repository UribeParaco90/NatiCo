import re
from datetime import date, datetime

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

from app.schemas.common import ORM
from app.services.username_service import is_valid_username, normalize_username


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=1, max_length=64)

        @field_validator("username")
    @classmethod
    def _norm(cls, v: str) -> str:
        """Acepta '@usuario' (se normaliza) o un correo electrónico (queda sin '@' inicial)."""
        v = (v or "").strip().lower()
        body = v.lstrip("@")
        return body if "@" in body else normalize_username(v)


class RegisterSocioRequest(BaseModel):
    full_name: str = Field(min_length=5, max_length=150)
    cedula: str = Field(min_length=5, max_length=20)
    fecha_nacimiento: date
    fecha_expedicion_cedula: date
    username: str = Field(min_length=3, max_length=50)
    email: EmailStr
    whatsapp: str = Field(min_length=7, max_length=20)
    banco: str = Field(min_length=2, max_length=80)
    numero_cuenta_bancaria: str = Field(min_length=5, max_length=40)
    join_code: str = Field(min_length=4, max_length=24)
    password: str = Field(min_length=8, max_length=64)

    @field_validator("full_name")
    @classmethod
    def _name(cls, v: str) -> str:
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

    @field_validator("numero_cuenta_bancaria")
    @classmethod
    def _acct(cls, v: str) -> str:
        cleaned = re.sub(r"[\s\-]", "", v)
        if not cleaned.isdigit():
            raise ValueError("El número de cuenta solo debe contener números")
        return cleaned

    @field_validator("username")
    @classmethod
    def _user(cls, v: str) -> str:
        username = normalize_username(v)
        if not is_valid_username(username):
            raise ValueError("Usuario inválido: usa 3 a 30 letras, números, punto o guion bajo")
        return username

    @field_validator("join_code")
    @classmethod
    def _code(cls, v: str) -> str:
        return v.strip().upper()

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        return v.lower()

    @field_validator("password")
    @classmethod
    def _pwd(cls, v: str) -> str:
        if not (re.search(r"[A-Za-z]", v) and re.search(r"\d", v)):
            raise ValueError("La contraseña debe combinar letras y números")
        return v

    @model_validator(mode="after")
    def _dates(self):
        today = date.today()
        if self.fecha_nacimiento >= today:
            raise ValueError("La fecha de nacimiento no es válida")
        if self.fecha_expedicion_cedula > today:
            raise ValueError("La fecha de expedición no puede ser futura")
        if self.fecha_expedicion_cedula <= self.fecha_nacimiento:
            raise ValueError("La fecha de expedición debe ser posterior al nacimiento")
        return self


class RecoverVerifyRequest(BaseModel):
    cedula: str = Field(min_length=5, max_length=20)
    fecha_expedicion_cedula: date

    @field_validator("cedula")
    @classmethod
    def _c(cls, v: str) -> str:
        return re.sub(r"[.\s]", "", v)


class RecoverResetRequest(BaseModel):
    reset_token: str
    new_password: str = Field(min_length=8, max_length=64)

    @field_validator("new_password")
    @classmethod
    def _pwd(cls, v: str) -> str:
        if not (re.search(r"[A-Za-z]", v) and re.search(r"\d", v)):
            raise ValueError("La contraseña debe combinar letras y números")
        return v


class UserOut(ORM):
    id: int
    role: str
    username: str
    full_name: str
    cedula: str
    email: str
    whatsapp: str
    banco: str | None = None
    numero_cuenta_bancaria: str | None = None
    is_active: bool = True
    natillera_id: int | None = None
    natillera_name: str | None = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ResetTokenResponse(BaseModel):
    reset_token: str
    full_name: str


class UsernameSuggestions(BaseModel):
    suggestions: list[str]


class UsernameCheck(BaseModel):
    username: str
    valid: bool
    available: bool


class JoinCodeCheck(BaseModel):
    valid: bool
    natillera_name: str | None = None
    open: bool = False
    join_deadline: datetime | None = None
