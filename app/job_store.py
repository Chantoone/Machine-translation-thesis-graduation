"""Durable storage for document jobs used by the local demo."""

import json
import os
import sqlite3
import time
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
    return connection


def save(job):
    details = {key: value for key, value in job.items() if key not in _BLOB_KEYS}
    with _connect() as connection:
        connection.execute("""INSERT OR REPLACE INTO jobs
            (id, owner_id, created_at, details, original, original_file, translated)
            VALUES (?, ?, ?, ?, ?, ?, ?)""", (
            job["id"], job["owner_id"], job["created_at"], json.dumps(details),
            job["original"], job["original_file"], job["translated"],
        ))


def load_recent(ttl_seconds):
    cutoff = time.time() - ttl_seconds
    with _connect() as connection:
        rows = connection.execute(
            "SELECT details, original, original_file, translated FROM jobs WHERE created_at >= ?", (cutoff,)
        ).fetchall()
    return [dict(json.loads(details), original=original, original_file=original_file, translated=translated)
            for details, original, original_file, translated in rows]


def delete_expired(ttl_seconds):
    with _connect() as connection:
        connection.execute("DELETE FROM jobs WHERE created_at < ?", (time.time() - ttl_seconds,))


def delete(job_id):
    with _connect() as connection:
        connection.execute("DELETE FROM jobs WHERE id = ?", (job_id,))
