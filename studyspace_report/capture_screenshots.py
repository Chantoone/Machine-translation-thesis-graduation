"""Capture report fixtures through the real API, without calling a translation model.

Run with a Python environment containing Playwright and its Chromium browser.
The backend uses app/.venv; account/job databases live in a temporary directory.
"""
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'studyspace_report/screenshots'
SEED = r'''
import sys, time
from pathlib import Path
import auth, job_store
folder = Path(sys.argv[1])
auth.initialize()
user = auth.create_user('Report Student', 'report@example.test', 'report-fixture-only')
admin = auth.create_user('Report Admin', 'admin@example.test', 'report-fixture-only')
with auth._connect() as db:
    db.execute("UPDATE users SET role='admin' WHERE id=?", (admin['id'],))
job = dict(id='report-neural-networks', filename='Neural-Networks-Sample.pdf',
    owner_id=user['id'], created_at=time.time(), status='complete', stage='Hoàn tất',
    source='English', target='Tiếng Việt', page_count=1, error='',
    summary='Mạng nơ-ron học các mẫu từ dữ liệu huấn luyện.',
    original=(folder/'original.pdf').read_bytes(), original_file=(folder/'original.pdf').read_bytes(),
    translated=(folder/'translated.pdf').read_bytes(), mime='application/pdf',
    original_mime='application/pdf', passages=[], conversation=[])
job_store.save(job)
job_store.save_note(job['id'], user['id'], dict(id='report-note', kind='note', page=1, created='2026-12-17',
    text='Dữ liệu kiểm chứng giúp phát hiện quá khớp.', note='Cần ôn lại vai trò của tập kiểm chứng.', rects=[]))
import json
auth.put_user_state(user['id'], 'ss-documents', json.dumps([{k:v for k,v in job.items() if k not in ('original','original_file','translated')}]))
print(json.dumps({'user': user, 'job': {k:v for k,v in job.items() if k not in ('original','original_file','translated')}}))
'''


def main():
    with tempfile.TemporaryDirectory(prefix='studyspace-report-') as folder, sync_playwright() as pw:
        env = dict(os.environ, STUDYSPACE_DB_PATH=f'{folder}/accounts.sqlite3',
                   STUDYSPACE_JOBS_DB_PATH=f'{folder}/jobs.sqlite3', PYTHONPATH=str(ROOT/'app'))
        browser = pw.chromium.launch(headless=True)
        page = browser.new_page(viewport={'width': 2160, 'height': 1350}, device_scale_factor=1)
        for name, title, lines in [
            ('original', 'Neural Networks: Core Concepts', [
                'A neural network learns patterns from training data.',
                'Each layer transforms its input into useful features.',
                'Validation data helps detect overfitting.']),
            ('translated', 'Mạng nơ-ron: Khái niệm cơ bản', [
                'Mạng nơ-ron học các mẫu từ dữ liệu huấn luyện.',
                'Mỗi lớp chuyển đổi đầu vào thành các đặc trưng hữu ích.',
                'Dữ liệu kiểm chứng giúp phát hiện quá khớp.'])]:
            page.set_content('<meta charset="utf-8"><style>body{font-family:"DejaVu Sans",sans-serif;color:#24334d;padding:65px 52px}h1{font-size:25px;font-weight:500;margin-bottom:42px}p{font-size:14px;margin:18px 0}</style>' + f'<h1>{title}</h1>' + ''.join(f'<p>{line}</p>' for line in lines))
            page.pdf(path=f'{folder}/{name}.pdf', format='A4', print_background=True)
        seed = subprocess.check_output([str(ROOT/'app/.venv/bin/python'), '-c', SEED, folder], env=env, text=True)
        fixture = json.loads(seed)
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0)); port = sock.getsockname()[1]
        server = subprocess.Popen([str(ROOT/'app/.venv/bin/python'), '-m', 'uvicorn', 'api:app', '--host', '127.0.0.1', '--port', str(port)], cwd=ROOT/'app', env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            base = f'http://127.0.0.1:{port}'
            for _ in range(100):
                try:
                    with socket.create_connection(('127.0.0.1', port), timeout=.2): break
                except OSError: time.sleep(.1)
            else: raise RuntimeError('Screenshot backend did not start')
            response = page.request.post(base+'/api/auth/login', data={'email': 'report@example.test', 'password': 'report-fixture-only'})
            assert response.ok, response.text()
            page.goto(base+'/auth')
            page.evaluate('fixture => { sessionStorage.setItem("studyspace-user-id", String(fixture.user.id)); sessionStorage.setItem("studyspace-job", JSON.stringify(fixture.job)); localStorage.setItem("ss-language", "EN") }', fixture)
            page.goto(base+'/reader')
            page.wait_for_selector('.reader-document canvas', timeout=30000)
            page.wait_for_function('document.querySelectorAll(".reader-document canvas").length === 2 && [...document.querySelectorAll(".reader-document canvas")].every(c => c.width > 0)')
            page.wait_for_timeout(1500)
            page.screenshot(path=str(OUT/'07-trinh-doc.png'), full_page=True)
            page.goto(base+'/notes'); page.wait_for_selector('.product-review')
            page.screenshot(path=str(OUT/'08-ghi-chu.png'), full_page=True)
            page.goto(base+'/resources')
            page.get_by_role('button', name='Share a resource', exact=True).click()
            page.get_by_label('Document', exact=True).select_option(fixture['job']['id'])
            page.get_by_label('Public title', exact=True).fill('Mạng nơ-ron: Khái niệm cơ bản')
            with page.expect_response(lambda response: response.url == base+'/api/resources' and response.request.method == 'POST') as created:
                page.get_by_role('button', name='Submit for review', exact=True).click()
            assert created.value.status == 201, created.value.text()
            resource = created.value.json()
            admin = browser.new_context()
            response = admin.request.post(base+'/api/auth/login', data={'email': 'admin@example.test', 'password': 'report-fixture-only'})
            assert response.ok, response.text()
            response = admin.request.patch(base+'/api/admin/resources/'+resource['id'], data={'status': 'approved', 'note': 'Approved for the report fixture.'})
            assert response.ok, response.text()
            page.goto(base+'/resources'); page.wait_for_selector('.resource-tile')
            page.screenshot(path=str(OUT/'13-tai-nguyen.png'), full_page=True)
            admin.close()
            print('Captured reader, notes and shared resources using isolated fixture databases.')
        finally:
            server.terminate(); server.wait(timeout=10); browser.close()


if __name__ == '__main__':
    main()
