"""Modelos de entrada/salida (Pydantic) con validaciones de primer nivel."""
from pydantic import BaseModel, EmailStr, Field, field_validator


class RegisterIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=80)
    username: str = Field(min_length=3, max_length=30)
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

    @field_validator("full_name", "username")
    @classmethod
    def strip_spaces(cls, v: str) -> str:
        return v.strip()


class LoginIn(BaseModel):
    username: str = Field(min_length=1, max_length=254)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("username")
    @classmethod
    def strip_spaces(cls, v: str) -> str:
        return v.strip()


class ForgotIn(BaseModel):
    email: EmailStr


class VerifyIn(BaseModel):
    email: EmailStr
    purpose: str = Field(pattern="^(signup|recover)$")
    code: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")


class ResendIn(BaseModel):
    email: EmailStr
    purpose: str = Field(pattern="^(signup|recover)$")


class ResetIn(BaseModel):
    reset_token: str
    new_password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
    id: str
    username: str
    email: str
    full_name: str
    email_verified: bool


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
