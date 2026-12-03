"""Smoke tests for document ingestion and read-only API behavior."""

import io
import os
import unittest
import tempfile
from pathlib import Path
from unittest.mock import patch
from types import SimpleNamespace

import pymupdf
from docx import Document
from pptx import Presentation
from fastapi.testclient import TestClient

from api import app, _jobs
import auth
import job_store


class DocumentApiTests(unittest.TestCase):
    def setUp(self):
        self.database = tempfile.TemporaryDirectory()
        self.path_patch = patch.object(auth, "DB_PATH", Path(self.database.name) / "users.sqlite3")
        self.path_patch.start()
        self.jobs_path_patch = patch.object(job_store, "DB_PATH", Path(self.database.name) / "jobs.sqlite3")
        self.jobs_path_patch.start()
        _jobs.clear()
        self.client = TestClient(app)
        response = self.client.post("/api/auth/register", json={"name": "Student", "email": "student@example.com", "password": "password123"})
        self.assertEqual(response.status_code, 200)

    def tearDown(self):
        self.client.close()
        _jobs.clear()
        self.jobs_path_patch.stop()
        self.path_patch.stop()
        self.database.cleanup()

    def submit(self, name, data):
        with patch("api._executor.submit"):
            return self.client.post(
                "/api/jobs",
                files={"file": (name, data)},
                data={"source": "English", "target": "Tiếng Việt"},
            )

    def test_txt_gets_pdf_preview_and_original_download(self):
        response = self.submit("notes.txt", "Hello StudySpace".encode())
        self.assertEqual(response.status_code, 202)
        job_id = response.json()["id"]
        preview = self.client.get(f"/api/jobs/{job_id}/original")
        self.assertEqual(preview.headers["content-type"], "application/pdf")
        partial = self.client.get(f"/api/jobs/{job_id}/original", headers={"Range": "bytes=0-99"})
        self.assertEqual(partial.status_code, 206)
        self.assertEqual(partial.content, preview.content[:100])
        self.assertEqual(partial.headers["content-range"], f"bytes 0-99/{len(preview.content)}")
        self.assertEqual(self.client.get(f"/api/jobs/{job_id}/original", headers={"Range": "bytes=999999-"}).status_code, 416)
        with pymupdf.open(stream=preview.content, filetype="pdf") as document:
            self.assertIn("Hello StudySpace", document[0].get_text())
        self.assertEqual(self.client.get(f"/api/jobs/{job_id}/original_file").content,
                         b"Hello StudySpace")
        self.assertEqual(self.client.get(f"/api/jobs/{job_id}/thumbnail/1").headers["content-type"],
                         "image/png")
        saved = job_store.load_all()
        self.assertEqual(len(saved), 1)
        self.assertEqual(saved[0]["id"], job_id)
        self.assertEqual(saved[0]["original"], preview.content)

    def test_docx_keeps_text_in_preview(self):
        document = Document()
        document.add_heading("StudySpace", 1)
        document.add_paragraph("Attention is all you need.")
        buffer = io.BytesIO()
        document.save(buffer)
        response = self.submit("paper.docx", buffer.getvalue())
        self.assertEqual(response.status_code, 202)
        job_id = response.json()["id"]
        with pymupdf.open(stream=self.client.get(f"/api/jobs/{job_id}/original").content,
                          filetype="pdf") as preview:
            self.assertIn("Attention is all you need", preview[0].get_text())

    def test_pptx_keeps_slide_text_in_preview(self):
        presentation = Presentation()
        slide = presentation.slides.add_slide(presentation.slide_layouts[6])
        slide.shapes.add_textbox(914400, 914400, 5000000, 500000).text = "Transformer architecture"
        buffer = io.BytesIO()
        presentation.save(buffer)
        response = self.submit("slides.pptx", buffer.getvalue())
        self.assertEqual(response.status_code, 202)
        job_id = response.json()["id"]
        with pymupdf.open(stream=self.client.get(f"/api/jobs/{job_id}/original").content,
                          filetype="pdf") as preview:
            self.assertIn("Transformer architecture", preview[0].get_text().replace("\u00a0", " "))

    def test_rejects_invalid_document_and_language_pair(self):
        self.assertEqual(self.submit("bad.pdf", b"%PDF-not-valid").status_code, 400)
        self.assertEqual(self.submit("bad.exe", b"x").status_code, 400)
        response = self.client.post("/api/jobs", files={"file": ("a.txt", b"Hello")},
                                    data={"source": "English", "target": "English"})
        self.assertEqual(response.status_code, 400)

    def test_assistant_citation_links_to_document_page(self):
        response = self.submit("notes.txt", b"Attention scales by square root of dimension.")
        job_id = response.json()["id"]
        _jobs[job_id]["passages"] = [{"page": 1, "text": "Attention scales by square root of dimension."}]
        calls = []
        def answer_from_ai(**kwargs):
            calls.append(kwargs)
            return SimpleNamespace(content=[SimpleNamespace(type="text", text="The scale controls gradients (p. 1).")])
        fake = SimpleNamespace(messages=SimpleNamespace(create=answer_from_ai))
        with patch.dict(os.environ, {"CLAUDE_API_KEY": "test"}), patch("api.get_client", return_value=fake):
            answer = self.client.post(f"/api/jobs/{job_id}/ask", json={"question": "Why scale?"})
        self.assertEqual(answer.status_code, 200)
        self.assertEqual(answer.json()["citations"], [{"document": "notes.txt", "page": 1}])
        self.assertIn("Vietnamese", calls[0]["system"])

    def test_assistant_summary_uses_document_target_language(self):
        job_id = self.submit("notes.txt", b"Attention scales by square root of dimension.").json()["id"]
        _jobs[job_id]["target"] = "English"
        _jobs[job_id]["passages"] = [{"page": 1, "text": "Attention scales by square root of dimension."}]
        calls = []
        def answer_from_ai(**kwargs):
            calls.append(kwargs)
            return SimpleNamespace(content=[SimpleNamespace(type="text", text="Attention is scaled (p. 1).")])
        fake = SimpleNamespace(messages=SimpleNamespace(create=answer_from_ai))
        with patch.dict(os.environ, {"CLAUDE_API_KEY": "test"}), patch("api.get_client", return_value=fake):
            response = self.client.post(f"/api/jobs/{job_id}/ask", json={
                "question": "Hãy tóm tắt tài liệu.", "target": "Tiếng Việt", "summary": True,
            })
        self.assertEqual(response.status_code, 200)
        self.assertIn("Write the entire summary in English", calls[0]["system"])
        self.assertIn("Respond in English", calls[0]["system"])

    def test_session_role_and_document_ownership(self):
        job_id = self.submit("private.txt", b"Private notes").json()["id"]
        other = TestClient(app)
        self.assertEqual(other.get(f"/api/jobs/{job_id}").status_code, 401)
        self.assertEqual(other.get("/api/admin/users").status_code, 401)
        other.post("/api/auth/register", json={"name": "Other", "email": "other@example.com", "password": "password123"})
        self.assertEqual(other.get(f"/api/jobs/{job_id}").status_code, 404)
        self.assertEqual(other.get(f"/api/jobs/{job_id}/original").status_code, 404)
        self.assertEqual(other.get("/api/admin/users").status_code, 403)
        self.assertEqual(self.client.post("/api/auth/logout").status_code, 204)
        self.assertEqual(self.client.get(f"/api/jobs/{job_id}").status_code, 401)
        other.close()

    def test_delete_document_removes_saved_job_and_checks_owner(self):
        job_id = self.submit("remove.txt", b"Private notes").json()["id"]
        other = TestClient(app)
        other.post("/api/auth/register", json={"name": "Other", "email": "other@example.com", "password": "password123"})
        self.assertEqual(other.delete(f"/api/jobs/{job_id}").status_code, 404)
        self.assertEqual(self.client.delete(f"/api/jobs/{job_id}").status_code, 204)
        self.assertEqual(self.client.get(f"/api/jobs/{job_id}").status_code, 404)
        self.assertFalse(any(job["id"] == job_id for job in job_store.load_all()))
        other.close()

    def test_admin_can_manage_users(self):
        with patch.dict(os.environ, {"STUDYSPACE_ADMIN_EMAIL": "admin@example.com", "STUDYSPACE_ADMIN_PASSWORD": "admin-password"}):
            auth.initialize()
        admin = TestClient(app)
        login = admin.post("/api/auth/login", json={"email": "admin@example.com", "password": "admin-password"})
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.json()["role"], "admin")
        users = admin.get("/api/admin/users").json()
        student = next(user for user in users if user["email"] == "student@example.com")
        self.assertEqual(admin.patch(f"/api/admin/users/{student['id']}", json={"active": False}).status_code, 200)
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)
        admin.close()


if __name__ == "__main__":
    unittest.main()
