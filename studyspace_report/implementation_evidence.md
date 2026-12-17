# Bằng chứng triển khai và truy vết

## 1. Phạm vi khảo sát
- Đã đọc: `data/# Product Design Brief_StudySpace.md`, `data/da.md`, `app/main.py`, `app/document_layout.py` (chỉ liệt kê hàm), `app/README.md`, `app/requirements.txt`, `app/.env.example` (không đọc giá trị khóa), `chapters/chapter4.tex`, `main.tex`.
- Kho mã **không có**: FastAPI router/OpenAPI, React, PostgreSQL schema/migration, Docker/cấu hình triển khai, kiểm thử (`test_*.py` được README nhắc nhưng không có), ảnh chụp màn hình.
- Chưa chạy ứng dụng (cần khóa API dịch vụ dịch và Tesseract); không có kết quả test.

## 2. Khác biệt giữa yêu cầu và mã nguồn
| Nội dung | Yêu cầu/giả định | Thực trạng mã |
|---|---|---|
| Framework | FastAPI + React | Gradio (`app/main.py`, dòng `import gradio as gr`) |
| CSDL | PostgreSQL | Không có CSDL; cache RAM `lru_cache` |
| Định dạng nhập | text, PDF, Word, PPT, ảnh | PDF, PNG, JPG/JPEG (`process`) |
| Ngôn ngữ | đa ngôn ngữ | English, Tiếng Việt (`SOURCE_LANGUAGES`, `TARGET_LANGUAGES`) |
| Phương pháp dịch | nghiên cứu MPP/MPRS | Gọi mô hình ngôn ngữ ngoài bằng prompt (`request_batch`); không có MPP/MPRS |
| Tài khoản, môn học, AI, luyện tập… | có trong brief | không có |

## 3. Truy vết chức năng
| FR | Nguồn | Use case | Sơ đồ | API/Schema | Trạng thái |
|---|---|---|---|---|---|
| FR-01 | Brief §8 | CS-01..03 | UC01 | `/auth/*`, `users` | Chưa triển khai |
| FR-02 | Brief Product Architecture | CS-04 | UC01, CL01, ER01 | `/subjects`, `subjects` | Chưa triển khai |
| FR-03/06 | `app/main.py` `process`, `MAX_BYTES`, `MAX_PAGES` | CS-05, CS-06 | UC02, AC01, SQ01 | `/subjects/{id}/documents` | Demo ĐX; API đề xuất |
| FR-05 | `process`: kiểm tra nguồn = đích | CS-06 | AC01 | — | ĐX |
| FR-07 | `build_layout_pdf`, `extract_regions` | CS-06 | UC02, AC01, SQ01, CL02 | `text_regions` | ĐX |
| FR-08 | `translate_many`, `translate_batch`, `request_batch` | CS-06 | SQ01, CL02 | — | ĐX |
| FR-09 | `render_regions`, `append_overflow` | CS-06 | AC01, CL02 | — | ĐX |
| FR-10 | `PROGRESS`, `progress(...)` | CS-07 | AC01, SQ01 | `/translations/{jobId}` | ĐX (Gradio); API đề xuất |
| FR-11/12 | `preview`, `gr.File` | CS-08, CS-09 | UC02 | — | ĐX một phần |
| FR-14 | Brief §2 | CS-10..14 | UC02, AC02, SQ02 | `notes`, `highlights` | Chưa triển khai |
| FR-15/16 | Brief §3 | CS-15, CS-16 | UC03, SQ03 | `conversations`, `messages`, `citations` | Chưa triển khai |
| FR-17/18 | Brief §4 | CS-17, CS-18 | UC03, AC03, SQ04 | `practice_*`, `questions` | Chưa triển khai |
| FR-19 | Brief §5 | CS-19 | UC03, AC03 | `attempt_answers` | Chưa triển khai |
| FR-20 | Brief §6 | CS-20, CS-21 | UC04, AC04, SQ05 | `study_*` | Chưa triển khai |
| FR-21 | Brief §7 | CS-22..25 | UC04 | `shared_resources`… | Chưa triển khai |
| FR-22 | Brief §8 | CS-26, CS-27 | UC04 | `/admin/*` | Chưa triển khai |

## 4. Bằng chứng mã cho các hành vi demo
- Giới hạn 10 MB, 10 trang: `MAX_BYTES`, `MAX_PAGES` trong `app/main.py`.
- Lô dịch tối đa 40 vùng / 4000 ký tự: `BATCH_ITEMS`, `BATCH_CHARS`.
- Thử lại một lần khi sai ánh xạ: `translate_batch` (vòng `for attempt in range(2)`).
- Cache RAM 16 tài liệu, 256 lô: `lru_cache(maxsize=16)`, `lru_cache(maxsize=256)`.
- Biến môi trường `CLAUDE_API_KEY`, `CLAUDE_MODEL` (mặc định `claude-sonnet-4-6`), `CLAUDE_BASE_URL`.
- PDF dựng ở 250 DPI cho trang cần OCR (`get_pixmap(dpi=250)`).

## 5. Test
Không có test tự động, không có kết quả chạy. Các TC-01..08 trong chương là kế hoạch, trạng thái "Chưa chạy".
