"""Smoke tests for document ingestion and read-only API behavior."""

import io
import json
import os
import sqlite3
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

    def test_account_state_is_persistent_and_isolated(self):
        payload = {'value': '[{"score": 8}]'}
        self.assertEqual(self.client.put('/api/state/ss-practice-results', json=payload).status_code, 200)
        self.assertEqual(self.client.get('/api/state').json()['ss-practice-results'], payload['value'])
        with auth._connect() as db:
            self.assertEqual(db.execute("SELECT value FROM user_state WHERE key='ss-practice-results'").fetchone()[0], payload['value'])
        with TestClient(app) as other:
            other.post('/api/auth/register', json={'name': 'Other', 'email': 'other@example.com', 'password': 'password123'})
            self.assertEqual(other.get('/api/state').json(), {})
        self.assertEqual(self.client.delete('/api/state/ss-practice-results').status_code, 204)
        self.assertNotIn('ss-practice-results', self.client.get('/api/state').json())

    def test_sharing_moderation_and_withdrawal(self):
        job_id = self.submit('shared.txt', b'Public source').json()['id']
        payload = {'job_id': job_id, 'title': 'Shared notes', 'category': 'Computer Science & AI'}
        self.assertEqual(self.client.post('/api/resources', json=payload).status_code, 400)
        _jobs[job_id].update(status='complete', translated=_jobs[job_id]['original'])
        resource = self.client.post('/api/resources', json=payload)
        self.assertEqual(resource.status_code, 201)
        resource_id = resource.json()['id']
        self.assertEqual(resource.json()['status'], 'pending')
        guest = TestClient(app)
        self.addCleanup(guest.close)
        self.assertEqual(guest.get('/api/resources').json(), [])
        self.assertEqual(guest.get(f'/api/resources/{resource_id}/files/translated').status_code, 404)
        guest.post('/api/auth/register', json={'name': 'Reader', 'email': 'reader@example.com', 'password': 'password123'})
        self.assertEqual(guest.post('/api/resources', json=payload).status_code, 404)
        self.assertEqual(guest.delete(f'/api/resources/{resource_id}').status_code, 404)
        self.assertEqual(self.client.patch(f'/api/admin/resources/{resource_id}', json={'status': 'approved'}).status_code, 403)
        admin = TestClient(app)
        self.addCleanup(admin.close)
        admin.post('/api/auth/register', json={'name': 'Admin', 'email': 'admin@example.com', 'password': 'password123'})
        with auth._connect() as db:
            db.execute("UPDATE users SET role='admin' WHERE email='admin@example.com'")
        self.assertEqual(admin.patch(f'/api/admin/resources/{resource_id}', json={'status': 'approved'}).status_code, 200)
        self.assertEqual(len(guest.get('/api/resources').json()), 1)
        self.assertEqual(guest.get(f'/api/resources/{resource_id}/files/translated').content, _jobs[job_id]['translated'])
        self.assertEqual(guest.get(f'/api/jobs/{job_id}/notes').status_code, 404)
        self.assertEqual(guest.post(f'/api/resources/{resource_id}/reports', json={'reason': 'Review source attribution'}).status_code, 201)
        self.assertEqual(admin.patch(f'/api/admin/resources/{resource_id}', json={'status': 'hidden', 'note': 'Citation required'}).status_code, 200)
        self.assertEqual(guest.get(f'/api/resources/{resource_id}/files/translated').status_code, 404)
        self.assertEqual(self.client.get(f'/api/resources/{resource_id}').json()['moderation_note'], 'Citation required')
        self.assertEqual(admin.get('/api/admin/resources').json()['reports'][0]['status'], 'resolved')
        self.assertEqual(self.client.delete(f'/api/resources/{resource_id}').status_code, 204)
        self.assertEqual(admin.patch(f'/api/admin/resources/{resource_id}', json={'status': 'approved'}).status_code, 409)
        self.assertEqual(self.client.post('/api/resources', json=payload).json()['id'], resource_id)

    def test_document_size_and_page_limits(self):
        self.assertEqual(self.submit('large.txt', b'x' * (10 * 1024 * 1024 + 1)).status_code, 413)
        with pymupdf.open() as document:
            for _ in range(11):
                document.new_page()
            self.assertEqual(self.submit('long.pdf', document.tobytes()).status_code, 400)

    def test_api_translation_pdf(self):
        import engine
        from api import _translate
        job_id = self.submit("notes.txt", b"Hello").json()["id"]
        job = _jobs[job_id]
        self.addCleanup(engine._translate_batch.cache_clear)
        self.addCleanup(engine.cached_document.cache_clear)
        config = {"CLAUDE_API_KEY": "test", "CLAUDE_MODEL": "model", "CLAUDE_BASE_URL": "url"}
        with patch.dict(os.environ, config), patch("api.optional_summary", return_value=""), patch(
            "engine.get_client"
        ) as client:
            create = client.return_value.messages.create
            create.return_value = SimpleNamespace(
                stop_reason="end_turn", content=[SimpleNamespace(type="text", text='{"0":"Xin chao"}')]
            )
            _translate(job_id, job["original"], ".pdf", "English", "Tiếng Việt")
        self.assertEqual(job["status"], "complete")
        self.assertTrue(job["translated"].startswith(b"%PDF"))
        client.assert_called_once_with("test", "url")
        self.assertEqual(create.call_args.kwargs["model"], "model")
        self.assertEqual(json.loads(create.call_args.kwargs["messages"][0]["content"])["items"], {"0": "Hello"})

    def test_retranslate_reuses_document_but_requests_new_translation(self):
        import engine
        from api import _translate
        job_id = self.submit("example.txt", b"Hello").json()["id"]
        job = _jobs[job_id]
        url = f"/api/jobs/{job_id}/retranslate"
        self.assertEqual(self.client.post(url).status_code, 409)
        self.addCleanup(engine._translate_batch.cache_clear)
        self.addCleanup(engine.cached_document.cache_clear)
        job["conversation"].append({"question": "Why?"})
        with patch.dict(os.environ, {"CLAUDE_API_KEY": "test"}), patch(
            "api.optional_summary", return_value="Summary"
        ), patch("engine.get_client") as client, patch("api._executor.submit") as submit:
            create = client.return_value.messages.create
            create.side_effect = [SimpleNamespace(stop_reason="end_turn", content=[
                SimpleNamespace(type="text", text=json.dumps({"0": text}))
            ]) for text in ("Xin chao", "Chao ban")]
            _translate(job_id, job["original"], ".pdf", "English", "Tiếng Việt")
            self.assertEqual(job["status"], "complete")
            previous = job["translated"]
            response = self.client.post(url)
            self.assertEqual(response.status_code, 202)
            self.assertEqual(response.json()["status"], "queued")
            self.assertEqual(self.client.post(url).status_code, 409)
            submit.assert_called_once()
            worker, *args = submit.call_args.args
            self.assertEqual(args[:5], [job_id, job["original"], ".pdf", "English", "Tiếng Việt"])
            worker(*args)
            self.assertEqual(create.call_count, 2)
            self.assertNotEqual(job["translated"], previous)
            self.assertEqual(job["status"], "complete")
            self.assertEqual(job_store.load_all()[0]["conversation"], job["conversation"])

    def test_retranslation_failure_and_retry(self):
        job_id = self.submit("example.txt", b"Hello").json()["id"]
        job = _jobs[job_id]
        url = f"/api/jobs/{job_id}/retranslate"
        job.update(status="failed", error="Old error")
        with patch("api._executor.submit") as submit, patch("api.optional_summary", return_value=""), patch(
            "api.cached_document", side_effect=[b"first PDF", ValueError("Unavailable")]
        ):
            for _ in range(2):
                response = self.client.post(url)
                self.assertEqual(response.status_code, 202)
                self.assertEqual(response.json()["error"], "")
                worker, *args = submit.call_args.args
                worker(*args)
                self.assertEqual(job["status"], "complete")
            self.assertIn("Unavailable", job["error"])
            self.assertEqual(self.client.get(f"/api/jobs/{job_id}/translated").content, b"first PDF")
            job["owner_id"] += 1
            self.assertEqual(self.client.post(url).status_code, 404)

    def test_translation_batches(self):
        import engine
        self.addCleanup(engine._translate_batch.cache_clear)

        def respond(**kwargs):
            items = json.loads(kwargs["messages"][0]["content"])["items"]
            result = {k: "translated " + v for k, v in reversed(items.items())}
            return SimpleNamespace(stop_reason="end_turn", content=[
                SimpleNamespace(type="text", text=json.dumps(result))
            ])

        texts = [str(i) for i in range(49)] + ["", "0"]
        with patch.dict(os.environ, {"CLAUDE_API_KEY": "test"}), patch("engine.get_client") as client:
            create = client.return_value.messages.create
            create.side_effect = respond
            for _ in range(2):
                result = engine.translate_many(texts, "English", "Vietnamese")
                self.assertEqual(result, ["translated " + t if t else "" for t in texts])
            self.assertEqual(create.call_count, 2)
            payloads = [json.loads(call.kwargs["messages"][0]["content"])
                        for call in create.call_args_list]
            first, last = sorted(payloads, key=lambda p: p["items"]["0"])
            self.assertEqual(first["before"], [])
            self.assertEqual(first["after"], ["48", "0"])
            self.assertEqual(last["before"], ["45", "46", "47"])
            self.assertEqual(last["after"], [])
            self.assertEqual(last["items"], {"0": "48", "1": "0"})

    def test_retry_only_invalid_translation_batch(self):
        import engine
        self.addCleanup(engine._translate_batch.cache_clear)
        attempts = []

        def respond(**kwargs):
            items = json.loads(kwargs["messages"][0]["content"])["items"]
            first = items["0"]
            attempts.append(first)
            if first == "48" and attempts.count(first) == 1:
                items = {}
            return SimpleNamespace(stop_reason="end_turn", content=[
                SimpleNamespace(type="text", text=json.dumps(items))
            ])

        texts = [str(i) for i in range(49)]
        with patch.dict(os.environ, {"CLAUDE_API_KEY": "test"}), patch("engine.get_client") as client:
            client.return_value.messages.create.side_effect = respond
            for _ in range(2):
                self.assertEqual(engine.translate_many(texts, "English", "Vietnamese"), texts)
        self.assertCountEqual(attempts, ["0", "48", "48"])

    def test_translation_errors(self):
        import engine
        with patch.dict(os.environ, {"CLAUDE_API_KEY": ""}):
            self.assertFalse(engine.translation_ready())
            with self.assertRaisesRegex(ValueError, "CLAUDE_API_KEY"):
                engine.translate_many(["Hello"], "English", "Vietnamese")
        with patch.dict(os.environ, {"CLAUDE_API_KEY": "test"}), patch("engine.get_client") as client:
            for text, reason in [('{}', 'end_turn'), ('invalid', 'end_turn'),
                                 ('{"0":""}', 'end_turn'), ('{"0":"Hi"}', 'max_tokens')]:
                client.return_value.messages.create.reset_mock()
                client.return_value.messages.create.return_value = SimpleNamespace(
                    stop_reason=reason, content=[SimpleNamespace(type="text", text=text)]
                )
                with self.assertRaises(ValueError):
                    engine.translate_many(["Hello"], "English", "Vietnamese")
                self.assertEqual(client.return_value.messages.create.call_count, 2)

    def test_layout_failure_marks_job_failed(self):
        from api import _translate
        job_id = self.submit('notes.txt', b'Source text').json()['id']
        with patch.dict(os.environ, {'CLAUDE_API_KEY': 'test-key'}), patch('api.optional_summary', return_value='Summary'), patch('api.cached_ocr', return_value=[]), patch('api.cached_document', side_effect=ValueError('Translation does not fit')):
            _translate(job_id, b'Source text', '.txt', 'English', 'Tiếng Việt')
        self.assertEqual(_jobs[job_id]['status'], 'failed')
        self.assertFalse(_jobs[job_id].get('translated'))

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

    def test_subject_assistant_uses_selected_documents_and_resolves_citations(self):
        first = self.submit("first.txt", b"Attention scales by square root.").json()["id"]
        second = self.submit("second.txt", b"Softmax turns scores into weights.").json()["id"]
        for job_id, text in ((first, "Attention scales by square root."),
                             (second, "Softmax turns scores into weights.")):
            _jobs[job_id]["status"] = "complete"
            _jobs[job_id]["passages"] = [{"page": 1, "text": text}]
        calls = []
        def answer_from_ai(**kwargs):
            calls.append(kwargs)
            return SimpleNamespace(content=[SimpleNamespace(type="text", text="Both are related [S1] [S2].")])
        fake = SimpleNamespace(messages=SimpleNamespace(create=answer_from_ai))
        with patch.dict(os.environ, {"CLAUDE_API_KEY": "test"}), patch("api.get_client", return_value=fake):
            response = self.client.post("/api/subjects/ask", json={
                "question": "How do attention and softmax interact?", "job_ids": [first, second],
                "target": "English",
            })
        self.assertEqual(response.status_code, 200)
        self.assertEqual({item["job_id"] for item in response.json()["citations"]}, {first, second})
        self.assertEqual({item["text"] for item in response.json()["citations"]},
                         {"Attention scales by square root.", "Softmax turns scores into weights."})
        self.assertIn("first.txt", calls[0]["messages"][0]["content"])
        self.assertIn("second.txt", calls[0]["messages"][0]["content"])

    def test_locate_cited_passage_returns_page_rects(self):
        with pymupdf.open() as document:
            page = document.new_page(width=300, height=200)
            page.insert_text((30, 50), "Attention scales by dimension.")
            source = document.tobytes()
        job_id = self.submit("source.pdf", source).json()["id"]
        _jobs[job_id]["passages"] = [{"page": 1, "text": "Attention scales by dimension."}]
        response = self.client.post(f"/api/jobs/{job_id}/locate-passage", json={
            "page": 1, "text": "Attention scales by dimension.",
        })
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["rects"])
        self.assertAlmostEqual(response.json()["rects"][0]["x"], 0.1, delta=0.03)
        self.assertEqual(self.client.post(f"/api/jobs/{job_id}/locate-passage", json={
            "page": 1, "text": "Unrelated text",
        }).status_code, 404)

    def test_practice_questions_use_target_language_and_source_page(self):
        job_id = self.submit("notes.txt", b"Attention scales by dimension.").json()["id"]
        _jobs[job_id]["status"] = "complete"
        _jobs[job_id]["passages"] = [{"page": 1, "text": "Attention scales by dimension."}]
        item = {"type": "multiple", "topic": "Attention", "question": "Why scale attention?",
                "options": ["A", "B", "C", "D"], "correct": 1,
                "explanation": "To control scores.", "source_page": 1}
        calls = []
        def answer_from_ai(**kwargs):
            calls.append(kwargs)
            return SimpleNamespace(content=[SimpleNamespace(type="text", text=__import__('json').dumps([item]))])
        fake = SimpleNamespace(messages=SimpleNamespace(create=answer_from_ai))
        with patch.dict(os.environ, {"CLAUDE_API_KEY": "test"}), patch("api.get_client", return_value=fake):
            response = self.client.post(f"/api/jobs/{job_id}/practice", json={
                "count": 1, "difficulty": "Intermediate", "types": ["multiple"],
            })
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["questions"][0]["job_id"], job_id)
        self.assertEqual(response.json()["questions"][0]["source_page"], 1)
        self.assertIn("Vietnamese", calls[0]["system"])

    def test_practice_retries_truncated_or_incomplete_questions(self):
        job_id = self.submit("notes.txt", b"Attention scales by dimension.").json()["id"]
        _jobs[job_id]["status"] = "complete"
        _jobs[job_id]["passages"] = [{"page": 1, "text": "Attention scales by dimension."}]
        item = {"type": "multiple", "topic": "Attention", "question": "Why scale attention?",
                "options": ["A", "B", "C", "D"], "correct": 1,
                "explanation": "To control scores.", "source_page": 1}
        incomplete = item.copy()
        del incomplete["explanation"]
        for raw, reason in [("[{", "max_tokens"), (json.dumps([incomplete]), "end_turn")]:
            with self.subTest(reason=reason):
                responses = iter([
                    SimpleNamespace(content=[SimpleNamespace(type="text", text=raw)], stop_reason=reason),
                    SimpleNamespace(content=[SimpleNamespace(type="text", text=json.dumps([item]))], stop_reason="end_turn"),
                ])
                fake = SimpleNamespace(messages=SimpleNamespace(create=lambda **kwargs: next(responses)))
                with patch.dict(os.environ, {"CLAUDE_API_KEY": "test"}), patch("api.get_client", return_value=fake):
                    response = self.client.post(f"/api/jobs/{job_id}/practice", json={
                        "count": 1, "difficulty": "Intermediate", "types": ["multiple"],
                    })
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["questions"][0]["explanation"], item["explanation"])

    def test_subject_assistant_rejects_unfinished_document(self):
        job_id = self.submit("pending.txt", b"Not finished").json()["id"]
        response = self.client.post("/api/subjects/ask", json={
            "question": "What is this?", "job_ids": [job_id], "target": "English",
        })
        self.assertEqual(response.status_code, 409)

    def test_subject_assistant_rejects_another_users_document(self):
        job_id = self.submit("private.txt", b"Private notes").json()["id"]
        _jobs[job_id]["status"] = "complete"
        other = TestClient(app)
        try:
            other.post("/api/auth/register", json={
                "name": "Other", "email": "other@example.com", "password": "password123",
            })
            response = other.post("/api/subjects/ask", json={
                "question": "What is this?", "job_ids": [job_id], "target": "English",
            })
            self.assertEqual(response.status_code, 404)
        finally:
            other.close()

    def test_note_saves_translated_text_position(self):
        job_id = self.submit("notes.txt", b"A translated passage").json()["id"]
        rects = [{"x": 0.2, "y": 0.3, "width": 0.4, "height": 0.05}]
        response = self.client.post(f"/api/jobs/{job_id}/notes", json={
            "text": "A translated passage", "note": "Review this", "kind": "note",
            "page": 1, "rects": rects,
        })
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["rects"], rects)
        self.assertEqual(self.client.get(f"/api/jobs/{job_id}/notes").json()["notes"][0]["rects"], rects)

    def test_existing_notes_table_accepts_positioned_notes(self):
        with sqlite3.connect(job_store.DB_PATH) as connection:
            connection.execute("""CREATE TABLE notes (
                id TEXT PRIMARY KEY, job_id TEXT NOT NULL, owner_id INTEGER NOT NULL,
                text TEXT NOT NULL, note TEXT NOT NULL, kind TEXT NOT NULL,
                page INTEGER, created_at TEXT NOT NULL
            )""")
        job_id = self.submit("legacy.txt", b"Existing document").json()["id"]
        response = self.client.post(f"/api/jobs/{job_id}/notes", json={
            "text": "Existing document", "note": "New note", "kind": "note", "page": 1,
            "rects": [{"x": 0.1, "y": 0.2, "width": 0.3, "height": 0.04}],
        })
        self.assertEqual(response.status_code, 201)
        self.assertEqual(len(job_store.list_notes(job_id)[0]["rects"]), 1)

    def test_session_persists_and_logout_revokes_cookie(self):
        token = self.client.cookies["studyspace_session"]
        auth.initialize()
        with sqlite3.connect(auth.DB_PATH) as db:
            stored, = db.execute("SELECT token_hash FROM sessions").fetchone()
            self.assertEqual(stored, auth._session_hash(token))
        self.assertEqual(self.client.get("/api/auth/me").status_code, 200)
        self.assertEqual(self.client.post("/api/auth/logout").status_code, 204)
        self.client.cookies.set("studyspace_session", token)
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)

    def test_expired_session_is_rejected(self):
        with sqlite3.connect(auth.DB_PATH) as db:
            db.execute("UPDATE sessions SET expires_at = 0")
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)

    def test_suspension_revokes_session_after_reactivation(self):
        user_id = self.client.get("/api/auth/me").json()["id"]
        auth.set_user_active(user_id, False)
        auth.set_user_active(user_id, True)
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)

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
