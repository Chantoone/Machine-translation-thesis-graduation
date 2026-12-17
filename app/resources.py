"""Persistent, opt-in document sharing with administrator moderation."""
import time
from uuid import uuid4

from fastapi import HTTPException
import auth


def initialize():
    with auth._connect() as db:
        db.execute("""CREATE TABLE IF NOT EXISTS shared_resources (
            id TEXT PRIMARY KEY, owner_id INTEGER NOT NULL REFERENCES users(id),
            job_id TEXT NOT NULL, title TEXT NOT NULL, category TEXT NOT NULL,
            language TEXT NOT NULL, pages INTEGER NOT NULL,
            status TEXT NOT NULL CHECK(status IN ('pending','approved','hidden','private')),
            moderation_note TEXT NOT NULL DEFAULT '', created_at REAL NOT NULL,
            original BLOB NOT NULL, translated BLOB NOT NULL,
            UNIQUE(owner_id, job_id))""")
        db.execute("""CREATE TABLE IF NOT EXISTS resource_reports (
            id TEXT PRIMARY KEY, resource_id TEXT NOT NULL REFERENCES shared_resources(id),
            reporter_id INTEGER NOT NULL REFERENCES users(id), reason TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending', created_at REAL NOT NULL)""")


def metadata(row):
    return {key: row[key] for key in ('id', 'owner_id', 'job_id', 'title', 'category',
            'language', 'pages', 'status', 'moderation_note', 'created_at')}


def listing(user=None, moderation=False):
    initialize()
    with auth._connect() as db:
        if moderation:
            rows = db.execute("SELECT * FROM shared_resources ORDER BY created_at DESC")
        elif user:
            rows = db.execute("SELECT * FROM shared_resources WHERE status='approved' OR owner_id=? ORDER BY created_at DESC", (user['id'],))
        else:
            rows = db.execute("SELECT * FROM shared_resources WHERE status='approved' ORDER BY created_at DESC")
        return [metadata(row) for row in rows]


def get(resource_id, user=None):
    initialize()
    with auth._connect() as db:
        row = db.execute("SELECT * FROM shared_resources WHERE id=?", (resource_id,)).fetchone()
    if row is None or (row['status'] != 'approved' and (not user or (row['owner_id'] != user['id'] and user['role'] != 'admin'))):
        raise HTTPException(404, 'Resource not found.')
    return dict(row)


def share(job, user, title, category):
    initialize()
    if job.get('owner_id') != user['id']:
        raise HTTPException(403, 'Only the owner can share this document.')
    if job.get('status') != 'complete' or not job.get('translated'):
        raise HTTPException(400, 'Only completed documents can be shared.')
    with auth._connect() as db:
        existing = db.execute('SELECT id FROM shared_resources WHERE owner_id=? AND job_id=?', (user['id'], job['id'])).fetchone()
        resource_id = existing['id'] if existing else uuid4().hex
        db.execute("""INSERT INTO shared_resources
            (id,owner_id,job_id,title,category,language,pages,status,created_at,original,translated)
            VALUES (?,?,?,?,?,?,?,'pending',?,?,?)
            ON CONFLICT(owner_id,job_id) DO UPDATE SET title=excluded.title,
            category=excluded.category,status='pending',moderation_note='',
            original=excluded.original,translated=excluded.translated""",
            (resource_id, user['id'], job['id'], title.strip(), category.strip(),
             f"{job['source']} → {job['target']}", job.get('page_count', 1),
             time.time(), job['original'], job['translated']))
    return metadata(get(resource_id, user))


def change_status(resource_id, user, status, note=''):
    row = get(resource_id, user)
    if status == 'private':
        if row['owner_id'] != user['id']:
            raise HTTPException(403, 'Only the owner can withdraw a resource.')
    elif user['role'] != 'admin' or status not in ('approved', 'hidden'):
        raise HTTPException(403, 'Administrator moderation required.')
    elif row['status'] == 'private':
        raise HTTPException(409, 'The owner has withdrawn this resource.')
    with auth._connect() as db:
        db.execute('UPDATE shared_resources SET status=?, moderation_note=? WHERE id=?', (status, note.strip(), resource_id))
        if status in ('approved', 'hidden'):
            db.execute("UPDATE resource_reports SET status='resolved' WHERE resource_id=?", (resource_id,))
    return metadata(get(resource_id, user))


def report(resource_id, user, reason):
    row = get(resource_id, user)
    if row['status'] != 'approved':
        raise HTTPException(400, 'Only public resources can be reported.')
    with auth._connect() as db:
        db.execute('INSERT INTO resource_reports VALUES (?,?,?,?,?,?)',
                   (uuid4().hex, resource_id, user['id'], reason.strip(), 'pending', time.time()))
    return {'saved': True}


def reports():
    initialize()
    with auth._connect() as db:
        return [dict(row) for row in db.execute('SELECT * FROM resource_reports ORDER BY created_at DESC')]
