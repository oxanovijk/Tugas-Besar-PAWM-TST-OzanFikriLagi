import os
import re
import sqlite3
from hashlib import sha256
from pathlib import Path
from secrets import token_urlsafe
from threading import BoundedSemaphore
from time import time
from typing import Annotated, Literal
from uuid import uuid4

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, Field, SecretStr

from .database import connect, initialize


SESSION_SECONDS = 3600
JWT_ALGORITHM = "HS256"
JWT_ISSUER = "jejaknusantara"
ATTEMPT_LIMIT = 5
ATTEMPT_WINDOW_SECONDS = 300
NO_STORE = {"Cache-Control": "no-store"}
PASSWORDS = PasswordHasher(memory_cost=19 * 1024, time_cost=2, parallelism=1)
DUMMY_HASH = PASSWORDS.hash(token_urlsafe(32))
# Each Argon2 verification uses memory and must fit alongside the catalog on the STB.
PASSWORD_CHECKS = BoundedSemaphore(2)
BEARER = HTTPBearer(bearerFormat="JWT", auto_error=False)


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str = Field(min_length=1, max_length=254)
    password: SecretStr = Field(min_length=1, max_length=128)


class RegisterRequest(LoginRequest):
    username: str = Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9._-]+$")
    password: SecretStr = Field(min_length=15, max_length=128)


class Account(BaseModel):
    id: str
    email: str
    username: str | None = None


class LoginResult(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int = SESSION_SECONDS
    user: Account


def _normalize_email(email: str) -> str:
    return email.strip().casefold()


def _digest(value: str) -> str:
    return sha256(value.encode("utf-8")).hexdigest()


def load_signing_key(path: Path) -> str:
    configured = os.environ.get("JEJAK_JWT_SECRET")
    if configured:
        if len(configured.encode("utf-8")) < 32:
            raise ValueError("JEJAK_JWT_SECRET harus berisi sedikitnya 32 byte.")
        return configured

    with connect(path) as database:
        database.execute(
            "INSERT INTO auth_signing_key (id, secret) VALUES (1, ?) ON CONFLICT (id) DO NOTHING",
            (token_urlsafe(32),),
        )
        return database.execute("SELECT secret FROM auth_signing_key WHERE id = 1").fetchone()["secret"]


def _registration_email(email: str) -> str:
    email = _normalize_email(email)
    if len(email) > 254 or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
        raise ValueError("Masukkan alamat email yang valid.")
    return email


def _insert_account(database: sqlite3.Connection, account: Account, password_hash: str) -> None:
    database.execute(
        "INSERT INTO auth_users (id, email, password_hash, username) VALUES (?, ?, ?, ?)",
        (account.id, account.email, password_hash, account.username),
    )


def create_account(path: Path, email: str, password: str) -> Account:
    email = _registration_email(email)
    if not 15 <= len(password) <= 128:
        raise ValueError("Kata sandi harus berisi 15 sampai 128 karakter.")

    account = Account(id=uuid4().hex, email=email)
    password_hash = PASSWORDS.hash(password)
    initialize(path)
    with connect(path) as database:
        _insert_account(database, account, password_hash)
    return account


def _reserve_attempt(path: Path, email_key: str, now: int) -> int:
    with connect(path) as database:
        database.execute("DELETE FROM auth_attempts WHERE reset_at <= ?", (now,))
        result = database.execute("""
            INSERT INTO auth_attempts (email_key, attempts, reset_at)
            VALUES (?, 1, ?)
            ON CONFLICT (email_key) DO UPDATE SET attempts = attempts + 1
            WHERE auth_attempts.attempts < ?
        """, (email_key, now + ATTEMPT_WINDOW_SECONDS, ATTEMPT_LIMIT))
        if result.rowcount == 1:
            return 0
        reset_at = database.execute(
            "SELECT reset_at FROM auth_attempts WHERE email_key = ?", (email_key,),
        ).fetchone()["reset_at"]
        return reset_at - now


def _rate_limited(retry_after: int) -> HTTPException:
    return HTTPException(
        status_code=429,
        detail="Terlalu banyak percobaan. Coba lagi nanti.",
        headers={**NO_STORE, "Retry-After": str(retry_after)},
    )


def _session_required() -> HTTPException:
    return HTTPException(
        status_code=401,
        detail="Sesi tidak valid atau sudah berakhir.",
        headers={**NO_STORE, "WWW-Authenticate": "Bearer"},
    )


def _verify_password(password_hash: str, password: str) -> bool:
    try:
        return PASSWORDS.verify(password_hash, password)
    except (VerificationError, InvalidHashError):
        return False


def _create_session(database: sqlite3.Connection, account: Account, signing_key: str) -> LoginResult:
    now = int(time())
    expires_at = now + SESSION_SECONDS
    token = jwt.encode({
        "iss": JWT_ISSUER,
        "sub": account.id,
        "jti": uuid4().hex,
        "iat": now,
        "exp": expires_at,
    }, signing_key, algorithm=JWT_ALGORITHM)
    database.execute("DELETE FROM auth_sessions WHERE expires_at <= ?", (now,))
    database.execute(
        "INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
        (_digest(token), account.id, expires_at),
    )
    return LoginResult(access_token=token, user=account)


def _active_session(
    path: Path, signing_key: str, credentials: HTTPAuthorizationCredentials | None,
) -> tuple[str, Account]:
    if credentials is None or len(credentials.credentials) > 1024:
        raise _session_required()
    token = credentials.credentials
    token_hash = _digest(token)
    with connect(path) as database:
        user = database.execute("""
            SELECT u.id, u.email, u.username
            FROM auth_sessions AS s
            JOIN auth_users AS u ON u.id = s.user_id
            WHERE s.token_hash = ? AND s.expires_at > ?
        """, (token_hash, int(time()))).fetchone()
    if user is None:
        raise _session_required()

    # Already-issued opaque tokens remain usable until their stored expiry.
    if not re.fullmatch(r"[A-Za-z0-9_-]{43}", token):
        try:
            claims = jwt.decode(
                token, signing_key, algorithms=[JWT_ALGORITHM], issuer=JWT_ISSUER,
                options={"require": ["iss", "sub", "jti", "iat", "exp"]},
            )
        except jwt.InvalidTokenError as error:
            raise _session_required() from error
        if claims["sub"] != user["id"]:
            raise _session_required()
    return token_hash, Account(**dict(user))


def account_dependency(path: Path):
    def current_account(
        request: Request,
        credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(BEARER)],
    ) -> Account:
        _, account = _active_session(path, request.app.state.signing_key, credentials)
        return account

    return current_account


def create_auth_router(path: Path) -> APIRouter:
    router = APIRouter(prefix="/api/auth", tags=["Akun"])
    current_account = account_dependency(path)
    invalid_session = {401: {"description": "Sesi tidak valid atau sudah berakhir"}}

    @router.post(
        "/register",
        status_code=201,
        response_model=LoginResult,
        responses={
            409: {"description": "Data akun tidak tersedia"},
            422: {"description": "Data pendaftaran tidak valid"},
            429: {"description": "Terlalu banyak percobaan pendaftaran"},
        },
    )
    def register(body: RegisterRequest, request: Request, response: Response):
        try:
            email = _registration_email(body.email)
        except ValueError as error:
            raise HTTPException(422, "Data pendaftaran tidak valid.", headers=NO_STORE) from error

        if not PASSWORD_CHECKS.acquire(blocking=False):
            raise _rate_limited(1)
        try:
            retry_after = _reserve_attempt(path, _digest("register:" + email), int(time()))
            if retry_after:
                raise _rate_limited(retry_after)

            account = Account(id=uuid4().hex, email=email, username=body.username)
            password_hash = PASSWORDS.hash(body.password.get_secret_value())
            with connect(path) as database:
                try:
                    _insert_account(database, account, password_hash)
                except sqlite3.IntegrityError as error:
                    if error.sqlite_errorcode != sqlite3.SQLITE_CONSTRAINT_UNIQUE:
                        raise
                    raise HTTPException(409, "Data akun tidak tersedia.", headers=NO_STORE) from error
                result = _create_session(database, account, request.app.state.signing_key)
            response.headers.update(NO_STORE)
            return result
        finally:
            PASSWORD_CHECKS.release()

    @router.post(
        "/login",
        response_model=LoginResult,
        response_model_exclude_none=True,
        responses={
            401: {"description": "Email atau kata sandi salah"},
            422: {"description": "Data login tidak valid"},
            429: {"description": "Terlalu banyak percobaan login"},
        },
    )
    def login(body: LoginRequest, request: Request, response: Response):
        email = _normalize_email(body.email)
        email_key = _digest(email)
        if not PASSWORD_CHECKS.acquire(blocking=False):
            raise _rate_limited(1)
        try:
            retry_after = _reserve_attempt(path, email_key, int(time()))
            if retry_after:
                raise _rate_limited(retry_after)

            with connect(path) as database:
                user = database.execute(
                    "SELECT id, email, username, password_hash FROM auth_users WHERE email = ?", (email,),
                ).fetchone()
            password_hash = user["password_hash"] if user is not None else DUMMY_HASH
            verified = _verify_password(password_hash, body.password.get_secret_value())
            if user is None or not verified:
                raise HTTPException(
                    status_code=401, detail="Email atau kata sandi salah.", headers=NO_STORE,
                )
            account = Account(id=user["id"], email=user["email"], username=user["username"])
            with connect(path) as database:
                result = _create_session(database, account, request.app.state.signing_key)
                database.execute("DELETE FROM auth_attempts WHERE email_key = ?", (email_key,))
            response.headers.update(NO_STORE)
            return result
        finally:
            PASSWORD_CHECKS.release()

    @router.get("/me", response_model=Account, response_model_exclude_none=True, responses=invalid_session)
    def profile(response: Response, account: Annotated[Account, Depends(current_account)]):
        response.headers.update(NO_STORE)
        return account

    @router.post("/logout", status_code=204, responses=invalid_session)
    def logout(request: Request, credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(BEARER)]):
        token_hash, _ = _active_session(path, request.app.state.signing_key, credentials)
        with connect(path) as database:
            result = database.execute(
                "DELETE FROM auth_sessions WHERE token_hash = ? AND expires_at > ?",
                (token_hash, int(time())),
            )
            revoked = result.rowcount == 1
        if not revoked:
            raise _session_required()
        return Response(status_code=204, headers=NO_STORE)

    return router
