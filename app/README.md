# Demo OCR và dịch tài liệu

Tài liệu này dành cho giao diện Gradio độc lập trong `app/main.py`. Ứng dụng StudySpace React + FastAPI và các tính năng mới được mô tả tại [README gốc](../README.md).

Web demo một trang: tải PDF/PNG/JPG lên, xem bản tóm tắt bằng ngôn ngữ đích do LLM tạo từ nội dung OCR, xem tài liệu gốc khi cần đối chiếu và tải PDF bản dịch giữ bố cục. Bản dịch được ghép theo vùng, giữ màu chữ và nền ước lượng từ ảnh. Chữ dịch tự co để vừa vùng; vùng có nhiều chữ có thể hiển thị rất nhỏ. Không bảo đảm khôi phục chính xác font hoặc nền có họa tiết.

## Chạy trên Linux (Ubuntu/Debian)

1. Cài Python 3.10+ và Tesseract cùng dữ liệu ngôn ngữ OCR cần dùng. Ví dụ Ubuntu/Debian:

   ```bash
   sudo apt-get install build-essential tesseract-ocr tesseract-ocr-vie tesseract-ocr-eng \
     tesseract-ocr-chi-sim tesseract-ocr-kor tesseract-ocr-jpn \
     tesseract-ocr-fra tesseract-ocr-deu fonts-noto-cjk
   ```

2. Cài thư viện và tải [mô hình MPP](../README.md). Chỉ cần đặt `CLAUDE_API_KEY` trong `app/.env` nếu muốn tóm tắt tự động qua Claude.

   ```bash
   cd app
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   python main.py
   ```

3. Mở địa chỉ local được in ra ở terminal.

## Chạy trên Windows (PowerShell)

1. Cài Python 3.10+ và Tesseract OCR. Nếu pip biên dịch llama-cpp-python từ mã nguồn, cần Visual Studio Build Tools với bộ công cụ Desktop development with C++. Khi cài Tesseract, chọn dữ liệu ngôn ngữ **English, Vietnamese, Chinese Simplified, Korean, Japanese, French, German** cho những ngôn ngữ nguồn cần OCR. Cài font hỗ trợ chữ Trung, Hàn, Nhật để PDF hiển thị bản dịch. Thêm thư mục chứa `tesseract.exe` vào biến môi trường `Path`. Mở lại PowerShell và kiểm tra:

   ```powershell
   tesseract --version
   tesseract --list-langs
   ```

   Danh sách ngôn ngữ tương ứng là `eng`, `vie`, `chi_sim`, `kor`, `jpn`, `fra`, `deu`. Chỉ cần cài dữ liệu OCR cho các ngôn ngữ dùng làm nguồn; ngôn ngữ đích không cần dữ liệu Tesseract.

2. Cấu hình tùy chọn tóm tắt như trên. Từ thư mục gốc dự án, cài thư viện và chạy app.

   ```powershell
   cd app
   py -3 -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   .\.venv\Scripts\python.exe main.py
   ```

3. Mở địa chỉ local được in ra trong PowerShell.

Ứng dụng hỗ trợ một file tối đa 10 MB và PDF tối đa 10 trang. Trang PDF chỉ có text được trích xuất trực tiếp; trang có ảnh hoặc không có text được OCR toàn trang để không bỏ sót nội dung ảnh trên PDF hỗn hợp. File tải lên và kết quả tạm được Gradio quản lý trong bộ nhớ đệm. Không đưa tài liệu nhạy cảm vào dịch vụ dịch bên ngoài nếu chưa được phép.

## Hiệu năng và kiểm tra

- MPP chia vùng dài thành các đoạn khoảng 350 ký tự, dịch trực tiếp và qua tối đa 5 ngôn ngữ trung gian bằng Qwen3.5-0.8B (GGUF Q8_0, chạy cục bộ qua llama.cpp). COMET-QE chọn bản dịch có điểm cao nhất.
- Cache trong RAM giữ tối đa 16 kết quả OCR, 16 bản tóm tắt, 16 PDF đã dịch và 256 đoạn dịch. Khởi động lại ứng dụng để xóa cache.
- OCR dùng Tesseract PSM 11, PDF render ở 250 DPI, ảnh giới hạn 5.000 pixel mỗi chiều. Có timeout 60 giây; vùng tin cậy thấp được thử lại bằng crop PSM 7 và đảo nền tối. Ảnh xử lý hướng EXIF; chưa tự sửa mọi góc nghiêng của scan. Ghép dòng theo tọa độ, khoảng cách và dấu hiệu tiếp nối câu để tránh trộn cột.
- Hiển thị bản gốc ngay, cập nhật tiến độ từng trang và ghi thời gian OCR, dịch, dàn trang trong terminal.

Chạy kiểm tra không cần API thật từ thư mục gốc:

```bash
app/.venv/bin/python -m unittest discover -s app -p 'test_*.py' -v
```
