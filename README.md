# StudySpace web demo

Web demo FastAPI + React theo [Product Design Brief](docs/design-brief-audit.md). Các màn hình trong brief đã có đường dẫn tương ứng; phần quản trị được tách thành trang Tổng quan, Người dùng và Kiểm duyệt. Landing page dựa trên Stitch, các luồng chính dùng React. Máy dịch tài liệu của luận văn vẫn là khả năng trung tâm.

## Tài khoản demo local

Hai tài khoản dưới đây đã được tạo trong cơ sở dữ liệu local `app/studyspace.sqlite3`. Mở `/auth` để đăng nhập.

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Admin | `demo-admin@studyspace.local` | `MaOHlf6Tk-mEwEU7FEi-IaXw` |
| User | `demo-user@studyspace.local` | `fu9AOQv62hc451slFzMku07T` |

Các thông tin này chỉ dành cho bản demo local. Trước khi đưa ứng dụng lên internet, hãy thay mật khẩu và bỏ thông tin đăng nhập khỏi README công khai. Tài khoản admin được khởi tạo từ `STUDYSPACE_ADMIN_EMAIL` và `STUDYSPACE_ADMIN_PASSWORD` trong `app/.env`; file này không được đưa vào Git. Tài khoản user cũng có thể được tạo qua `/register`.

## Tính năng đã triển khai

- **Tài khoản và phân quyền:** đăng ký, đăng nhập bằng cookie HttpOnly; vai trò `user` và `admin`. API kiểm tra chủ sở hữu tài liệu. Quản trị viên xem tổng quan ở `/admin`, quản lý tài khoản ở `/admin/users` và xem báo cáo kiểm duyệt ở `/admin/moderation`.
- **Môn học:** tạo, tìm kiếm, lưu trữ và khôi phục môn học. Tạo thành công sẽ mở ngay trang môn học mới.
- **Nhập và dịch tài liệu:** PDF, PNG, JPG, TXT UTF-8, DOCX, PPTX; chọn ngôn ngữ nguồn và đích trong bảy ngôn ngữ hỗ trợ. Job chạy nền; cửa sổ nhập tự đóng sau khi tạo job và hàng đợi dịch thu gọn ở góc màn hình. Có tóm tắt và PDF bản dịch giữ bố cục gần đúng.
- **Trình đọc:** PDF.js render bản gốc và bản dịch theo luồng trang cuộn liên tục. Danh sách trang dọc dùng chung, hai bản đồng bộ khi chọn trang hoặc cuộn; có chế độ xem một bản/hai bản, zoom, tải PDF và tay nắm chỉnh độ rộng giữa tài liệu với chat AI.
- **Trợ lý theo tài liệu:** hỏi đáp và tóm tắt bằng ngôn ngữ đích đã chọn; câu trả lời hiển thị Markdown và liên kết đến trang nguồn khi nhận diện được. Enter gửi tin nhắn, Shift+Enter xuống dòng. Người dùng có thể chọn đoạn trích để hỏi, ghi chú hoặc tô sáng.
- **Học tập và quản lý tài liệu:** tạo bài luyện tập, xem kết quả, phân tích, lập lịch học; xóa tài liệu và ghi chú liên quan sau khi xác nhận.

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

Tác vụ dịch, tài liệu và hội thoại AI được lưu trong SQLite (`app/studyspace_jobs.sqlite3`) tối đa một giờ và có thể đọc lại sau khi backend khởi động lại. Tác vụ đang xử lý khi khởi động lại được đánh dấu lỗi; hãy tải tài liệu lên lại để chạy dịch. Tài khoản được lưu trong SQLite, phiên đăng nhập dùng cookie HttpOnly. Tài khoản mới có quyền `user`; đặt `STUDYSPACE_ADMIN_EMAIL` và `STUDYSPACE_ADMIN_PASSWORD` trong `app/.env` trước khi khởi động lần đầu để tạo tài khoản `admin`. Admin có thể xem và tạm khóa tài khoản user. API tài liệu kiểm tra chủ sở hữu. Môn học, ghi chú, bài luyện tập và lịch học vẫn được lưu theo từng tài khoản trong trình duyệt, chưa đồng bộ giữa các thiết bị. Xem [bảng đối chiếu brief](docs/design-brief-audit.md) để biết phạm vi còn lại.

Kiểm tra backend không gọi API AI thật:

```powershell
cd app
.\.venv\Scripts\python.exe -m unittest test_api -v
```
