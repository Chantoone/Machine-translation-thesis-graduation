"""Durable storage for document jobs used by the local demo."""

import json
import os
import sqlite3
from pathlib import Path

DB_PATH = Path(os.getenv("STUDYSPACE_JOBS_DB_PATH", Path(__file__).with_name("studyspace_jobs.sqlite3")))
_BLOB_KEYS = ("original", "original_file", "translated")


def _connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH, timeout=30)
    os.chmod(DB_PATH, 0o600)
    connection.execute("""CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY,
        owner_id INTEGER NOT NULL,
        created_at REAL NOT NULL,
        details TEXT NOT NULL,
        original BLOB NOT NULL,
        original_file BLOB NOT NULL,
        translated BLOB
    )""")
    connection.execute("""CREATE TABLE IF NOT EXISTS notes (
        id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        owner_id INTEGER NOT NULL, text TEXT NOT NULL, note TEXT NOT NULL,
        kind TEXT NOT NULL, page INTEGER, created_at TEXT NOT NULL,
        rects TEXT NOT NULL DEFAULT '[]'
    )""")
    if not any(column[1] == "rects" for column in connection.execute("PRAGMA table_info(notes)")):
        connection.execute("ALTER TABLE notes ADD COLUMN rects TEXT NOT NULL DEFAULT '[]'")
    connection.execute("""CREATE TABLE IF NOT EXISTS note_answers (
        id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        owner_id INTEGER NOT NULL, question TEXT NOT NULL, answer TEXT NOT NULL,
        created_at TEXT NOT NULL
    )""")
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def save(job):
    details = {key: value for key, value in job.items() if key not in _BLOB_KEYS}
    with _connect() as connection:
        connection.execute("""INSERT INTO jobs
            (id, owner_id, created_at, details, original, original_file, translated)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET details=excluded.details, translated=excluded.translated""", (
            job["id"], job["owner_id"], job["created_at"], json.dumps(details),
            job["original"], job["original_file"], job["translated"],
        ))


def load_all():
    with _connect() as connection:
        rows = connection.execute(
            "SELECT details, original, original_file, translated FROM jobs"
        ).fetchall()
    return [dict(json.loads(details), original=original, original_file=original_file, translated=translated)
            for details, original, original_file, translated in rows]


def list_notes(job_id):
    with _connect() as connection:
        rows = connection.execute("SELECT id, text, note, kind, page, created_at, rects FROM notes WHERE job_id = ? ORDER BY created_at DESC", (job_id,)).fetchall()
    return [dict(zip(("id", "text", "note", "kind", "page", "created"), row[:6]), rects=json.loads(row[6])) for row in rows]


def save_note(job_id, owner_id, item):
    with _connect() as connection:
        connection.execute("""INSERT INTO notes
            (id, job_id, owner_id, text, note, kind, page, created_at, rects)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                           (item["id"], job_id, owner_id, item["text"], item["note"], item["kind"], item["page"], item["created"], json.dumps(item.get("rects", []))))


def delete_note(job_id, note_id):
    with _connect() as connection:
        return connection.execute("DELETE FROM notes WHERE job_id = ? AND id = ?", (job_id, note_id)).rowcount


def list_note_answers(job_id):
    with _connect() as connection:
        rows = connection.execute("SELECT question, answer FROM note_answers WHERE job_id = ? ORDER BY created_at", (job_id,)).fetchall()
    return [{"question": question, "answer": answer} for question, answer in rows]


def save_note_answer(job_id, owner_id, question, answer):
    from uuid import uuid4
    with _connect() as connection:
        connection.execute("INSERT INTO note_answers VALUES (?, ?, ?, ?, ?, datetime('now'))",
                           (uuid4().hex, job_id, owner_id, question, answer))


def delete(job_id):
    with _connect() as connection:
        connection.execute("DELETE FROM jobs WHERE id = ?", (job_id,))
