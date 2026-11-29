# StudySpace web demo

Web demo FastAPI + React theo [Product Design Brief](docs/design-brief-audit.md). Có đủ 21 loại màn hình được yêu cầu; landing page dựa trên Stitch, các luồng chính dùng React. Máy dịch tài liệu của luận văn vẫn là khả năng trung tâm.

## Chạy local trên Windows

Cần Python 3.10+, Node.js 20+ và Tesseract OCR với dữ liệu ngôn ngữ nguồn. Tạo `app/.env` từ `app/.env.example`, đặt `CLAUDE_API_KEY` và tùy chọn `CLAUDE_MODEL`, `CLAUDE_BASE_URL`.

Terminal 1:

```powershell
cd app
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn api:app --reload --host 127.0.0.1 --port 8000
```

Terminal 2:

```powershell
cd web
npm install
npm run dev
```

Mở địa chỉ Vite in trong terminal, thường là `http://localhost:5173`. Vite chuyển `/api` tới FastAPI. Để chạy một cổng, dùng `npm run build` trong `web/`, sau đó mở `http://127.0.0.1:8000` từ FastAPI.

## Luồng demo

1. Tạo môn học hoặc chọn môn học mẫu ở `/subjects`.
2. Nhập PDF, PNG, JPG, TXT (UTF-8), DOCX hoặc PPTX tại `/import`, chọn ngôn ngữ và dịch.
3. Xem tài liệu trong `/reader`, chọn đoạn trích để ghi chú, tô sáng hoặc hỏi trợ lý theo nội dung tài liệu.
4. Tạo và làm bài luyện tập, xem kết quả và phân tích điểm yếu.
5. Cấu hình kế hoạch học, xem lịch và đánh dấu phiên học hoàn thành.

Một file tối đa 10 MB và tài liệu PDF tối đa 10 trang. DOCX, PPTX và TXT được chuyển thành PDF trước khi dịch. DOCX giữ thứ tự đoạn, tiêu đề, bảng và ảnh; PPTX giữ vị trí chữ và ảnh. Phông chữ hoặc phân trang Office có thể khác bản gốc.

Tác vụ dịch và hội thoại AI được giữ trong RAM một giờ. Tài khoản được lưu trong SQLite, phiên đăng nhập dùng cookie HttpOnly. Tài khoản mới có quyền `user`; đặt `STUDYSPACE_ADMIN_EMAIL` và `STUDYSPACE_ADMIN_PASSWORD` trong `app/.env` trước khi khởi động lần đầu để tạo tài khoản `admin`. Admin có thể xem và tạm khóa tài khoản user. API tài liệu kiểm tra chủ sở hữu. Môn học, ghi chú, bài luyện tập và lịch học vẫn được lưu theo từng tài khoản trong trình duyệt, chưa đồng bộ giữa các thiết bị. Xem [bảng đối chiếu brief](docs/design-brief-audit.md) để biết phạm vi còn lại.

Kiểm tra backend không gọi API AI thật:

```powershell
cd app
.\.venv\Scripts\python.exe -m unittest test_api -v
```
