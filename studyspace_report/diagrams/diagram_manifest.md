# Diagram manifest

Cập nhật 17/12/2026: các ảnh `export/CL01.png`, `export/ER01.png` và `export/DP01.png` trong `chapters/chapter5.tex` đã được xuất lại từ nguồn SVG tương ứng trong `source/` và kiểm tra trực quan. Nguồn PlantUML của ba sơ đồ cũng đã được cập nhật; các tệp Visual Paradigm `.vpp` chưa được đồng bộ trong lần sửa này. CL01/ER01 phản ánh SQLite cùng bảng chia sẻ và báo cáo; DP01 phân biệt MPP/MPRS theo thiết kế với đường gọi dịch vụ của demo.

Phần dưới là biên bản tạo nguồn ban đầu, không phản ánh trạng thái xuất ảnh hiện tại.

**Kết luận về Visual Paradigm:** không tạo được `StudySpace_UML.vpp`. Máy thực hiện không cài Visual Paradigm (không có trong `/Applications`), không có Java Runtime, PlantUML hay Graphviz. Không tạo tệp `.vpp` giả. Số sơ đồ chỉnh sửa được trong Visual Paradigm: **0**. Mọi sơ đồ dưới đây là **nguồn PlantUML (văn bản, chỉnh sửa được)**, **chưa render** và **chưa kiểm tra cú pháp bằng PlantUML** (không có công cụ). Thư mục `export/` rỗng.

| ID | Loại | Caption trong báo cáo | Nguồn | Ảnh | Trạng thái | Bước thủ công còn lại |
|---|---|---|---|---|---|---|
| UC01 | Use Case | Hình 5.1 | `source/UC01_usecase_overview.puml` | chưa có | Nguồn viết xong, chưa render | Render, import/dựng lại trong VP |
| UC02 | Use Case | Hình 5.2 | `source/UC02_document_translation_reader.puml` | chưa có | như trên | như trên |
| UC03 | Use Case | Hình 5.3 | `source/UC03_assistant_practice_analytics.puml` | chưa có | như trên | như trên |
| UC04 | Use Case | Hình 5.4 | `source/UC04_planner_resources_admin.puml` | chưa có | như trên | như trên |
| CP01 | Component | Hình 5.5 | `source/CP01_architecture.puml` | chưa có | Kết hợp thành phần đã xác minh [V] và đề xuất | như trên |
| CL01 | Class (miền) | Hình 5.6 | `source/CL01_domain_class.puml` | chưa có | Thiết kế đề xuất | như trên |
| ER01 | ERD | Hình 5.7 | `source/ER01_erd.puml` | chưa có | Thiết kế đề xuất, không có migration | như trên |
| CL02 | Class | Hình 5.8 | `source/CL02_translation_class.puml` | chưa có | Một phần đối chiếu `app/` | như trên |
| AC01 | Activity | Hình 5.9 | `source/AC01_import_translate.puml` | chưa có | Đối chiếu `app/main.py`; phần lưu trữ là đề xuất | như trên |
| AC02 | Activity | Hình 5.10 | `source/AC02_reader_qa.puml` | chưa có | Đề xuất | như trên |
| AC03 | Activity | Hình 5.11 | `source/AC03_practice_analytics.puml` | chưa có | Đề xuất | như trên |
| AC04 | Activity | Hình 5.12 | `source/AC04_study_planner.puml` | chưa có | Đề xuất | như trên |
| SQ01 | Sequence | Hình 5.13 | `source/SQ01_upload_translate.puml` | chưa có | Xử lý theo demo; polling/nền là đề xuất | như trên |
| SQ02 | Sequence | Hình 5.14 | `source/SQ02_view_retranslate.puml` | chưa có | Đề xuất | như trên |
| SQ03 | Sequence | Hình 5.15 | `source/SQ03_document_qa.puml` | chưa có | Đề xuất | như trên |
| SQ04 | Sequence | Hình 5.16 | `source/SQ04_practice.puml` | chưa có | Đề xuất | như trên |
| SQ05 | Sequence | Hình 5.17 | `source/SQ05_study_plan.puml` | chưa có | Đề xuất | như trên |
| DP01 | Deployment | Hình 5.18 | `source/DP01_deployment_demo.puml` | chưa có | Bản demo, đã đối chiếu README/mã | như trên |
| DP02 | Deployment | Hình 5.19 | `source/DP02_deployment_target.puml` | chưa có | Đề xuất; topology chưa xác nhận | như trên |

Kiểm tra nhất quán đã làm bằng tay: mã use case CS-xx trong UC01–UC04 khớp bảng đặc tả; thực thể CL01/ER01 khớp từ điển dữ liệu; lớp `verified` trong CL02 và khối `[V]` trong CP01 khớp tên hàm trong `app/`. Chưa kiểm tra bằng công cụ.
