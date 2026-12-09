import argparse
import re
import sqlite3
from hashlib import sha256
from pathlib import Path
from secrets import token_urlsafe
from typing import Annotated

from fastapi import Depends, HTTPException, Response
from fastapi.security import APIKeyHeader

from .auth import NO_STORE
from .database import connect, default_database_path, initialize


API_KEY_HEADER = "X-API-Key"
PARTNER_KEY = APIKeyHeader(name=API_KEY_HEADER, scheme_name="PartnerApiKey", auto_error=False)
KEY_PREFIX = "jnk_"


def _group_id(group: str) -> str:
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", group):
        raise ValueError("ID kelompok harus berisi 1–64 huruf, angka, tanda hubung, atau garis bawah.")
    return group.lower()


def _key_hash(key: str) -> str:
    return sha256(key.encode("ascii")).hexdigest()


def create_key(path: Path, group: str) -> str:
    group = _group_id(group)
    key = KEY_PREFIX + token_urlsafe(32)
    initialize(path)
    with connect(path) as database:
        result = database.execute("""
            INSERT INTO partner_api_keys (group_id, key_hash) VALUES (?, ?)
            ON CONFLICT (group_id) DO NOTHING
        """, (group, _key_hash(key)))
        if result.rowcount == 0:
            raise ValueError("Kelompok sudah memiliki API key aktif. Cabut key tersebut sebelum membuat ulang.")
    return key


def revoke_key(path: Path, group: str) -> bool:
    group = _group_id(group)
    initialize(path)
    with connect(path) as database:
        result = database.execute("DELETE FROM partner_api_keys WHERE group_id = ?", (group,))
        return result.rowcount == 1


def partner_key_dependency(path: Path):
    def require_partner_key(response: Response, key: Annotated[str | None, Depends(PARTNER_KEY)]):
        if key is not None and re.fullmatch(KEY_PREFIX + r"[A-Za-z0-9_-]{43}", key):
            with connect(path) as database:
                active = database.execute(
                    "SELECT 1 FROM partner_api_keys WHERE key_hash = ?", (_key_hash(key),),
                ).fetchone()
            if active is not None:
                response.headers.update(NO_STORE)
                return
        raise HTTPException(
            status_code=401, detail="API key mitra tidak valid.",
            headers={**NO_STORE, "WWW-Authenticate": "APIKey"},
        )

    return require_partner_key


def main() -> None:
    parser = argparse.ArgumentParser(description="Kelola satu API key aktif per kelompok mitra.")
    parser.add_argument("action", choices=("create", "revoke"))
    parser.add_argument("group", help="ID kelompok mitra")
    args = parser.parse_args()
    path = default_database_path()
    try:
        if args.action == "create":
            print(create_key(path, args.group))
        elif revoke_key(path, args.group):
            print("API key mitra berhasil dicabut.")
        else:
            parser.exit(2, "Kelompok tidak memiliki API key aktif.\n")
    except ValueError as error:
        parser.exit(2, f"{error}\n")
    except (OSError, sqlite3.Error) as error:
        parser.exit(1, f"Gagal mengelola API key mitra. {error}\n")


if __name__ == "__main__":
    main()
