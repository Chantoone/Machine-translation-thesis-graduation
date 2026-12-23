# StudySpace web demo

Web demo FastAPI + React theo [Product Design Brief](docs/design-brief-audit.md). Các màn hình trong brief đã có đường dẫn tương ứng; phần quản trị được tách thành trang Tổng quan, Người dùng và Kiểm duyệt. Landing page dựa trên Stitch, các luồng chính dùng React. Máy dịch tài liệu của luận văn vẫn là khả năng trung tâm.

## Tài khoản

Mở `/auth` để đăng nhập. Tài khoản admin được khởi tạo từ `STUDYSPACE_ADMIN_EMAIL` và `STUDYSPACE_ADMIN_PASSWORD` trong `app/.env`; file này không được đưa vào Git. Tài khoản user có thể được tạo qua `/register`. Trước khi mở ứng dụng ra Internet, hãy đổi hoặc vô hiệu hóa các tài khoản demo đã tạo trước đó.

## Tính năng đã triển khai

- **Tài khoản và phân quyền:** đăng ký, đăng nhập bằng cookie HttpOnly; vai trò `user` và `admin`. API kiểm tra chủ sở hữu tài liệu. Quản trị viên xem tổng quan ở `/admin`, quản lý tài khoản ở `/admin/users` và xem báo cáo kiểm duyệt ở `/admin/moderation`.
- **Môn học:** tạo, tìm kiếm, lưu trữ và khôi phục môn học. Tạo thành công sẽ mở ngay trang môn học mới.
- **Nhập và dịch tài liệu:** PDF, PNG, JPG, TXT UTF-8, DOCX, PPTX; chọn ngôn ngữ nguồn và đích trong bảy ngôn ngữ hỗ trợ. Job chạy nền; cửa sổ nhập tự đóng sau khi tạo job và hàng đợi dịch thu gọn ở góc màn hình. Có tóm tắt và PDF bản dịch giữ bố cục gần đúng.
- **Trình đọc:** PDF.js render bản gốc và bản dịch theo luồng trang cuộn liên tục. Danh sách trang dọc dùng chung, hai bản đồng bộ khi chọn trang hoặc cuộn; có chế độ xem một bản/hai bản, zoom, tải PDF và tay nắm chỉnh độ rộng giữa tài liệu với chat AI.
- **Trợ lý theo tài liệu:** hỏi đáp và tóm tắt bằng ngôn ngữ đích đã chọn; câu trả lời hiển thị Markdown và liên kết đến trang nguồn khi nhận diện được. Enter gửi tin nhắn, Shift+Enter xuống dòng. Người dùng có thể chọn đoạn trích để hỏi, ghi chú hoặc tô sáng.
- **Học tập và quản lý tài liệu:** tạo bài luyện tập, xem kết quả, phân tích, lập lịch học; xóa tài liệu và ghi chú liên quan sau khi xác nhận.

## Chạy local trên Windows

Cần Python 3.10+, Node.js 20+ và Tesseract OCR với dữ liệu ngôn ngữ nguồn. Dịch tài liệu bằng MPP chạy cục bộ, không cần khóa Claude. Lần dịch đầu tiên tải `unsloth/Qwen3.5-0.8B-GGUF` (Q8_0, khoảng 812 MB) và `Unbabel/wmt20-comet-qe-da` từ Hugging Face. Mỗi đoạn được dịch trực tiếp và qua 5 ngôn ngữ trung gian, sau đó COMET-QE chọn bản dịch có điểm cao nhất.

Để bật tóm tắt tự động, hỏi đáp và tạo bài luyện tập, đặt `CLAUDE_API_KEY` trong `app/.env`. Khi bật tóm tắt tự động, app gửi nội dung OCR đến Claude. Có thể cấu hình thêm `CLAUDE_MODEL` và `CLAUDE_BASE_URL`.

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

## Chạy nền và Cloudflare Tunnel trên máy Linux hiện tại

Trên Linux, tạo môi trường `app/.venv-mpp` và cài `app/requirements.txt` vào đó trước khi dùng systemd. Chạy thử dịch bằng MPP một lần với tài khoản chạy dịch vụ để tải mô hình trước khi bật service vì service dùng `HF_HUB_OFFLINE=1`. Cấu hình đã thử trên GPU NVIDIA dùng Python 3.10, Torch 2.6.0 và Transformers 4.49.0.

Với Linux x86_64 (glibc 2.35 trở lên) và PyTorch CUDA 12.4, cài bản llama.cpp hỗ trợ CUDA vào môi trường của dịch vụ từ thư mục gốc dự án. Bản chỉ hỗ trợ CPU không thể chuyển Qwen lên GPU dù PyTorch nhận CUDA.

```bash
uv pip install --python app/.venv-mpp/bin/python https://github.com/abetlen/llama-cpp-python/releases/download/v0.3.37-cu124/llama_cpp_python-0.3.37-py3-none-manylinux_2_35_x86_64.whl
```

Trên máy RTX A1000 của dự án, bản CUDA trên gặp lỗi `Illegal instruction` khi khởi tạo. Sau mỗi lần cài lại gói 0.3.37, biên dịch riêng thư viện CPU với AVX2 bằng trình biên dịch C/C++ và giữ nguyên thư viện CUDA. Dùng `--remove-destination` để tránh thay đổi tệp liên kết cứng trong bộ nhớ đệm của uv.

```bash
work=$(mktemp -d)
curl -fsSL https://files.pythonhosted.org/packages/source/l/llama-cpp-python/llama_cpp_python-0.3.37.tar.gz | tar xz -C "$work" --strip-components=1
uv run --no-project --with cmake --with ninja cmake -S "$work/vendor/llama.cpp" -B "$work/avx" -G Ninja -DGGML_NATIVE=OFF -DGGML_AVX2=ON -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF -DLLAMA_BUILD_TOOLS=OFF
uv run --no-project --with cmake --with ninja cmake --build "$work/avx" --target ggml-cpu -j4
lib=$(app/.venv-mpp/bin/python -c 'import sysconfig; print(sysconfig.get_path("purelib"))')
cp --remove-destination "$work/avx/bin/libggml-cpu.so.1" "$lib/llama_cpp/lib/"
```

Kiểm tra CUDA và chạy thử toàn bộ MPP:

```bash
app/.venv-mpp/bin/python -c 'import torch, llama_cpp; print(torch.cuda.is_available(), llama_cpp.llama_supports_gpu_offload())'
app/.venv-mpp/bin/python -c 'import mpp; print(mpp.translate_mpp("Good morning!", "en", "vi", device="cuda"))'
```

`deploy/studyspace.service` chạy FastAPI tại `127.0.0.1:8001` và tự khởi động lại. `deploy/studyspace-tunnel.service` dành cho tunnel cố định; dịch vụ này chỉ được bật sau khi có tunnel token. Trong Cloudflare Dashboard, tạo Tunnel và đặt public hostname trỏ tới `http://127.0.0.1:8001`. Lưu token vào `/etc/studyspace/cloudflare-tunnel-token` với quyền đọc chỉ cho root, rồi chạy `systemctl enable --now studyspace-tunnel.service`. Không đưa token vào repository hoặc đối số dòng lệnh. Trước khi mở public hostname, đổi hoặc vô hiệu hóa tài khoản demo cũ.

## Luồng demo

1. Tạo môn học hoặc chọn môn học mẫu ở `/subjects`.
2. Nhập PDF, PNG, JPG, TXT (UTF-8), DOCX hoặc PPTX tại `/import`, chọn ngôn ngữ và dịch.
3. Xem tài liệu trong `/reader`, chọn đoạn trích để ghi chú, tô sáng hoặc hỏi trợ lý theo nội dung tài liệu.
4. Tạo và làm bài luyện tập, xem kết quả và phân tích điểm yếu.
5. Cấu hình kế hoạch học, xem lịch và đánh dấu phiên học hoàn thành.

Một file tối đa 10 MB và tài liệu PDF tối đa 10 trang. DOCX, PPTX và TXT được chuyển thành PDF trước khi dịch. DOCX giữ thứ tự đoạn, tiêu đề, bảng và ảnh; PPTX giữ vị trí chữ và ảnh. Phông chữ hoặc phân trang Office có thể khác bản gốc.

Tài liệu, ghi chú và hội thoại AI được lưu lâu dài trong SQLite (`app/studyspace_jobs.sqlite3`). Tác vụ đang xử lý khi backend khởi động lại được đánh dấu lỗi; hãy tải tài liệu lên lại để chạy dịch. Tài khoản và trạng thái học tập được lưu trong `app/studyspace.sqlite3`. Trình duyệt giữ bản sao trạng thái học tập và đồng bộ với server khi đăng nhập. Phiên đăng nhập được lưu trong SQLite, có hiệu lực tối đa 7 ngày và vẫn dùng được sau khi backend khởi động lại.

Kiểm tra backend không gọi API AI thật:

```powershell
cd app
.\.venv\Scripts\python.exe -m unittest test_api -v
```
