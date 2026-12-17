# Hướng dẫn tạo `StudySpace_UML.vpp` từ nguồn PlantUML

Chưa xác minh trong môi trường này: việc Visual Paradigm (VP) nhập PlantUML phụ thuộc phiên bản/edition. Hãy kiểm tra trong VP (menu import/PlantUML của phiên bản đang dùng) hoặc tài liệu chính thức của VP trước khi dựa vào cách 1.

## Bước 0 – Render ảnh để chèn báo cáo
1. Cài Java và PlantUML (hoặc dùng PlantUML server/extension VS Code).
2. Với từng tệp trong `source/`, xuất PNG (độ phân giải cao) và SVG vào `export/` với tên `UC01.png`, `UC02.png`, …, `DP02.png`. `chapter_x.tex` và `system_implementation.md` tự dùng ảnh khi tệp tồn tại.
3. Kiểm tra cú pháp: các tệp chưa chạy qua PlantUML nên có thể cần sửa nhỏ.

## Cách 1 – Nhập vào VP (nếu phiên bản hỗ trợ)
1. Tạo project mới, lưu `StudySpace_UML.vpp`.
2. Dùng chức năng nhập PlantUML/văn bản của VP cho từng tệp.
3. Nếu VP tạo ra sơ đồ có phần tử mô hình thật (class, actor, use case…), kiểm tra bằng cách chọn và đổi tên phần tử.
4. Nếu chỉ nhận được hình ảnh, dùng cách 2.

## Cách 2 – Dựng lại thủ công
Dùng nguồn `.puml` làm bản vẽ: mỗi `actor`, `usecase`, `class`, `entity`, `participant`, `node` là một phần tử cần tạo trong VP; mũi tên là quan hệ tương ứng. Tổ chức package: Requirements (UC01–UC04), Architecture (CP01), Data Model (CL01, ER01), Behavioral Design (CL02, AC01–04, SQ01–05), Deployment (DP01, DP02). Tái sử dụng phần tử mô hình giữa các sơ đồ (ví dụ actor *Người học*, class `Document`).

## Sau khi dựng
Mở lại project, kiểm tra từng sơ đồ, lưu, xuất PNG/SVG vào `export/`, cập nhật `diagram_manifest.md`. Quy cách: nền trắng, nét đen/xám, không gradient.
