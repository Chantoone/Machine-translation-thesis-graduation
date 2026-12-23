"""Small SQLite-backed account store and opaque cookie sessions."""

import hashlib
import hmac
import os
import secrets
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path

from fastapi import HTTPException, Request

DB_PATH = Path(os.getenv("STUDYSPACE_DB_PATH", Path(__file__).with_name("studyspace.sqlite3")))
SESSION_SECONDS = 60 * 60 * 24 * 7


@contextmanager
def _connect():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def _hash_password(password: str, salt: bytes | None = None) -> str:
    salt = salt or os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 310_000)
    return f"{salt.hex()}:{digest.hex()}"


def _verify_password(password: str, stored: str) -> bool:
    try:
        salt, digest = stored.split(":", 1)
        calculated = _hash_password(password, bytes.fromhex(salt)).split(":", 1)[1]
        return hmac.compare_digest(calculated, digest)
    except (ValueError, TypeError):
        return False


def initialize() -> None:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with _connect() as connection:
        connection.execute("CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('user', 'admin')), active INTEGER NOT NULL DEFAULT 1)")
        connection.execute("CREATE TABLE IF NOT EXISTS user_state (user_id INTEGER NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (user_id, key))")
        connection.execute("""CREATE TABLE IF NOT EXISTS sessions (
            token_hash BLOB PRIMARY KEY NOT NULL,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            expires_at REAL NOT NULL
        )""")
        connection.execute("CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at)")
        email = os.getenv("STUDYSPACE_ADMIN_EMAIL", "").strip().lower()
        password = os.getenv("STUDYSPACE_ADMIN_PASSWORD", "")
        if email and password:
            existing = connection.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
            if not existing:
                connection.execute("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')", ("Administrator", email, _hash_password(password)))


def public_user(user) -> dict:
    return {"id": user["id"], "name": user["name"], "email": user["email"], "role": user["role"], "active": bool(user["active"])}


def get_user_state(user_id: int) -> dict[str, str]:
    with _connect() as connection:
        return dict(connection.execute("SELECT key, value FROM user_state WHERE user_id = ?", (user_id,)).fetchall())


def put_user_state(user_id: int, key: str, value: str) -> None:
    with _connect() as connection:
        connection.execute("INSERT INTO user_state VALUES (?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value", (user_id, key, value))


def remove_user_state(user_id: int, key: str) -> None:
    with _connect() as connection:
        connection.execute("DELETE FROM user_state WHERE user_id = ? AND key = ?", (user_id, key))


def create_user(name: str, email: str, password: str) -> dict:
    initialize()
    with _connect() as connection:
        try:
            cursor = connection.execute("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'user')", (name.strip(), email.strip().lower(), _hash_password(password)))
        except sqlite3.IntegrityError as exc:
            raise HTTPException(409, "Email already registered.") from exc
        return public_user(connection.execute("SELECT * FROM users WHERE id = ?", (cursor.lastrowid,)).fetchone())


def authenticate(email: str, password: str) -> dict:
    initialize()
    with _connect() as connection:
        user = connection.execute("SELECT * FROM users WHERE email = ?", (email.strip().lower(),)).fetchone()
    if not user or not _verify_password(password, user["password_hash"]):
        raise HTTPException(401, "Invalid email or password.")
    if not user["active"]:
        raise HTTPException(403, "Account suspended.")
    return public_user(user)


def _session_hash(token: str) -> bytes:
    return hashlib.sha256(token.encode()).digest()


def create_session(user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    now = time.time()
    with _connect() as connection:
        connection.execute("DELETE FROM sessions WHERE expires_at <= ?", (now,))
        connection.execute("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
                           (_session_hash(token), user_id, now + SESSION_SECONDS))
    return token


def end_session(token: str | None) -> None:
    if token:
        with _connect() as connection:
            connection.execute("DELETE FROM sessions WHERE token_hash = ?", (_session_hash(token),))


def current_user(request: Request) -> dict:
    token = request.cookies.get("studyspace_session")
    if not token:
        raise HTTPException(401, "Sign in required.")
    with _connect() as connection:
        user = connection.execute("""
            SELECT users.id, users.name, users.email, users.role, users.active
            FROM sessions JOIN users ON users.id = sessions.user_id
            WHERE sessions.token_hash = ? AND sessions.expires_at > ? AND users.active = 1
        """, (_session_hash(token), time.time())).fetchone()
    if not user:
        raise HTTPException(401, "Sign in required.")
    return public_user(user)


def admin_user(request: Request) -> dict:
    user = current_user(request)
    if user["role"] != "admin":
        raise HTTPException(403, "Administrator access required.")
    return user


def list_users() -> list[dict]:
    with _connect() as connection:
        return [public_user(row) for row in connection.execute("SELECT * FROM users ORDER BY id DESC")]


def set_user_active(user_id: int, active: bool) -> dict:
    with _connect() as connection:
        connection.execute("UPDATE users SET active = ? WHERE id = ? AND role = 'user'", (int(active), user_id))
        user = connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if user and not user["active"]:
            connection.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
    if not user or user["role"] == "admin":
        raise HTTPException(404, "User not found.")
    return public_user(user)
