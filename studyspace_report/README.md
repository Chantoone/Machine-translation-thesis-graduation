# studyspace_report

Phần "Triển khai hệ thống StudySpace" của đồ án (số chương tạm thời **5**).

| Tệp | Nội dung |
|---|---|
| `system_implementation.md` | Nội dung chương (Markdown) |
| `chapter_x.tex` | Bản LaTeX (tạo từ Markdown, biên dịch thử được trong preamble của `main.tex`; chưa thêm vào `main.tex`) |
| `implementation_evidence.md` | Bằng chứng mã nguồn, truy vết |
| `missing_information.md` | Thông tin cần bổ sung |
| `diagrams/source/*.puml` | 19 sơ đồ PlantUML |
| `diagrams/diagram_manifest.md`, `visual_paradigm_import.md` | Trạng thái sơ đồ, hướng dẫn tạo `.vpp` |

## Trạng thái
- **Không có `StudySpace_UML.vpp`** (không có Visual Paradigm trong môi trường). 0 sơ đồ chỉnh sửa trong VP.
- Sơ đồ mới ở dạng nguồn PlantUML, **chưa render, chưa kiểm cú pháp** (không có Java/PlantUML). `diagrams/export/` rỗng; chương dùng placeholder `[CẦN BỔ SUNG HÌNH ...]` cho đến khi có ảnh.
- Không có ảnh chụp màn hình (`screenshots/` rỗng).
- **Phát hiện chính:** kho mã `app/` chỉ là bản demo Gradio dịch PDF/ảnh. Không có FastAPI/React/PostgreSQL; phần lớn chương là thiết kế dựa trên brief, được gắn nhãn [ĐX]/[BR]/[ĐXT].

## Dùng `chapter_x.tex`
`\input{studyspace_report/chapter_x.tex}` sau `chapter4.tex`. Bảng và hình có nhãn `tab:5.n`, `fig:5.n`, đánh số tự động bởi LaTeX (có thể lệch số trong tên "Hình 5.n" của Markdown nhưng tham chiếu trong LaTeX dùng `\ref`). Khi có ảnh PNG tại `diagrams/export/`, cần bỏ dòng `\RenewDocumentCommand{\includegraphics}...` trong `main.tex` để ảnh hiển thị.
