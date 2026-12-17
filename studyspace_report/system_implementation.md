# 5. TRIỂN KHAI HỆ THỐNG HỖ TRỢ HỌC TẬP STUDYSPACE TRÊN NỀN TẢNG WEB

> **Quy ước trạng thái xác minh** dùng trong toàn chương:
> **[ĐX]** đã xác minh từ mã nguồn trong `app/` · **[BR]** là yêu cầu nêu trong Product Design Brief, chưa có mã để kiểm chứng · **[ĐXT]** là thiết kế đề xuất của đồ án.
>
> Số chương `5` là số tạm thời theo mục lục hiện tại (Chương 4 đã là ứng dụng dịch tài liệu mẫu); đổi lại nếu cấu trúc đồ án thay đổi.

## 5.1. Giới thiệu hệ thống StudySpace

StudySpace là hệ thống web hỗ trợ sinh viên học với tài liệu ngoại ngữ. Hệ thống đặt **dịch máy** ở vị trí trung tâm: tài liệu được dịch sang ngôn ngữ người học chọn, giữ bố cục trang ở mức thực tế có thể, rồi được dùng làm đầu vào cho các chức năng hiểu tài liệu, luyện tập và lập kế hoạch ôn tập. Chu trình học tập được thiết kế là **Nhập tài liệu → Dịch → Hiểu → Luyện tập → Xác định điểm yếu → Lập kế hoạch và ôn tập** [BR].

**Đối tượng sử dụng** là học sinh, sinh viên có kiến thức công nghệ hạn chế, cần đọc tài liệu học thuật bằng ngoại ngữ hoặc ôn tập kiến thức đã học [BR]. **Phạm vi** gồm chín nhóm chức năng: tài khoản, nhập tài liệu và dịch máy, trình đọc, trợ lý AI, luyện tập, phân tích học tập, lập kế hoạch học, tài nguyên công khai (tùy chọn) và quản trị [BR].

**Lý do chọn nền tảng Web.** Người học thường đọc tài liệu trên máy tính, cần màn hình đủ rộng để đặt bản gốc cạnh bản dịch và bảng trợ lý AI; ứng dụng Web không yêu cầu cài đặt, dễ cập nhật tập trung và dùng được trên nhiều hệ điều hành. Brief định hướng giao diện *desktop-first* với bố cục thích ứng cho màn hình nhỏ hơn [BR].

**Liên hệ với nghiên cứu dịch máy của đồ án.** Các chương trước nghiên cứu phương pháp dịch máy đa ngôn ngữ bằng mô hình ngôn ngữ lớn. StudySpace là bối cảnh ứng dụng của năng lực dịch đó: bài toán dịch từng vùng chữ trong tài liệu có bố cục (Chương 4), được mở rộng thành không gian học tập hoàn chỉnh. Cần nói rõ: bản dịch trong ứng dụng mẫu hiện tại được tạo bằng lời gọi tới một dịch vụ mô hình ngôn ngữ ngoài qua prompt, **không** phải hiện thực hóa phương pháp MPP hay MPRS [ĐX: `app/main.py`, hàm `request_batch`]. Chương này không đưa ra kết quả định lượng nào về chất lượng dịch.

**Kiến trúc lấy môn học và tài liệu làm trung tâm.** Mỗi người học có một không gian riêng gồm nhiều *môn học*; mỗi môn học chứa các *tài liệu*, bản dịch, ghi chú, đánh dấu, hội thoại AI, bộ câu hỏi, kết quả phân tích và kế hoạch học [BR]. Mọi tài liệu và tài nguyên mặc định là riêng tư; chỉ tài nguyên được chủ sở hữu chia sẻ có chủ đích mới công khai [BR].

**Thực trạng triển khai.** Kiểm tra thư mục `app/` cho thấy hiện chỉ có **bản demo một trang** xây dựng bằng Gradio (Python), nhận PDF/PNG/JPG, OCR, dịch theo vùng và xuất PDF giữ bố cục [ĐX]. Các thành phần FastAPI (như một dịch vụ API độc lập), ReactJS, PostgreSQL, tài khoản, môn học, trình đọc, trợ lý AI, luyện tập, phân tích, kế hoạch học, tài nguyên công khai và quản trị **chưa có trong kho mã**. Phần còn lại của chương vì vậy là phân tích và thiết kế dựa trên brief, trong đó phần dịch tài liệu được đối chiếu với mã demo.

## 5.2. Tài nguyên hệ thống và công nghệ sử dụng

### 5.2.1. Mô hình Client–Server và công nghệ

Hệ thống theo mô hình Client–Server: trình duyệt (client) chạy ứng dụng ReactJS và giao tiếp với máy chủ FastAPI qua HTTP; máy chủ ghi dữ liệu có cấu trúc vào PostgreSQL và gọi các dịch vụ xử lý tài liệu, dịch máy. Bộ ba công nghệ này do người thực hiện đồ án xác nhận cho hệ thống StudySpace; các thành phần ngoài bộ ba chưa xác nhận không được xem là một phần của hệ thống.

**Bảng 5.1. Công nghệ sử dụng**

| Thành phần | Công nghệ | Vai trò | Trạng thái |
|---|---|---|---|
| Giao diện Web | ReactJS | Hiển thị dashboard, trình đọc đối chiếu, trợ lý AI, luyện tập, lịch học; quản lý trạng thái giao diện | Công nghệ xác nhận bởi người viết; chưa có mã trong repo [ĐXT] |
| Máy chủ API | FastAPI (Python) | Cung cấp API REST, kiểm tra quyền, điều phối xử lý tài liệu và gọi dịch vụ AI | Công nghệ xác nhận; bản demo dùng Gradio thay vì FastAPI [ĐX] |
| Cơ sở dữ liệu | PostgreSQL | Lưu người dùng, môn học, siêu dữ liệu tài liệu, bản dịch theo vùng, ghi chú, hội thoại, câu hỏi, kế hoạch | Công nghệ xác nhận; chưa có schema/migration [ĐXT] |
| Trích xuất chữ | PyMuPDF (đọc PDF, dàn trang), Pillow | Đọc khối chữ và tọa độ, dựng ảnh trang, xử lý ảnh | [ĐX] `app/requirements.txt` |
| OCR | Tesseract qua pytesseract | Nhận dạng chữ từ ảnh và trang scan | [ĐX] |
| Dịch máy | Dịch vụ mô hình ngôn ngữ qua SDK `anthropic`, model cấu hình bằng biến môi trường (mặc định trong mã: `claude-sonnet-4-6`) | Dịch theo lô các vùng chữ | [ĐX] |
| Demo giao diện | Gradio | Giao diện một trang của bản mẫu | [ĐX] |

**Lý do lựa chọn (lập luận thiết kế).** React phù hợp với giao diện nhiều khung có trạng thái liên kết như trình đọc với ba bảng điều chỉnh kích thước; FastAPI cùng ngôn ngữ Python với phần xử lý tài liệu và OCR đã có trong demo, nên có thể tái sử dụng mã; PostgreSQL cho phép biểu diễn quan hệ giữa người dùng, môn học và tài liệu bằng khóa ngoại và ràng buộc toàn vẹn. Các nhận định về đặc tính cụ thể của từng công nghệ cần dẫn nguồn từ tài liệu chính thức của React, FastAPI và PostgreSQL trước khi nộp [CẦN BỔ SUNG: tài liệu tham khảo].

### 5.2.2. Tài nguyên hệ thống

**Bảng 5.2. Tài nguyên hệ thống**

| Hạng mục | Giá trị |
|---|---|
| Máy chạy backend/demo | [CẦN BỔ SUNG: model máy, CPU, RAM] |
| Hệ điều hành | [CẦN BỔ SUNG] (README hướng dẫn Linux Ubuntu/Debian và Windows) |
| Phiên bản Python | Tối thiểu 3.10 theo README [ĐX]; phiên bản thực tế [CẦN BỔ SUNG] |
| Phiên bản FastAPI, React, PostgreSQL | [CẦN BỔ SUNG] |
| Máy khách / trình duyệt | [CẦN BỔ SUNG] |
| Dịch vụ dịch máy | Dịch vụ ngoài, model và endpoint cấu hình qua `CLAUDE_MODEL`, `CLAUDE_BASE_URL` [ĐX]; giá trị thực tế [CẦN BỔ SUNG] |
| Môi trường triển khai (production) | [CẦN BỔ SUNG: chưa xác nhận] |

## 5.3. Phân tích yêu cầu hệ thống

### 5.3.1. Mô tả hệ thống bằng ngôn ngữ tự nhiên

**Mục đích.** Giúp người học vượt qua rào cản ngôn ngữ khi học với tài liệu ngoại ngữ và chuyển tài liệu thành tài nguyên học tập cá nhân hóa.

**Đối tượng.** Khách chưa đăng nhập (đăng ký, đăng nhập, có thể xem tài nguyên công khai); người học; quản trị viên.

**Dữ liệu đầu vào.** Văn bản thuần, PDF, Word, PowerPoint, ảnh và tài liệu scan; ngôn ngữ nguồn và đích; tham số luyện tập (số câu, độ khó, loại câu, phạm vi); tham số kế hoạch (ngày thi, thời gian khả dụng, mục tiêu) [BR]. Bản demo chỉ nhận PDF, PNG, JPG/JPEG, tối đa 10 MB và 10 trang PDF [ĐX].

**Dữ liệu đầu ra.** Tài liệu đã dịch có thể tải về; bản đối chiếu; câu trả lời AI có trích dẫn; bộ câu hỏi và kết quả chấm; báo cáo điểm yếu; lịch học [BR]. Bản demo xuất một PDF giữ bố cục gần đúng, có trang "Bản dịch bổ sung" khi vùng chữ thiếu chỗ [ĐX].

**Luồng học tập tổng thể.** Người học tạo môn học, tải tài liệu và chọn ngôn ngữ; hệ thống xử lý và dịch, báo tiến trình. Người học đọc ở chế độ bản gốc, bản dịch hoặc đối chiếu, chọn đoạn để dịch lại, đánh dấu, ghi chú hoặc hỏi AI. Từ tài liệu của môn học, người học tạo câu hỏi luyện tập; kết quả được phân tích thành các khái niệm chưa nắm vững, liên kết ngược tới đoạn nguồn. Cuối cùng, hệ thống lập kế hoạch ôn tập theo ngày thi và thời gian khả dụng.

### 5.3.2. Yêu cầu chức năng và phi chức năng

**Bảng 5.3. Yêu cầu chức năng** (Actor: NH = Người học, QT = Quản trị viên, K = Khách; Trạng thái: ĐX = đã xác minh trong demo, BR = chỉ có trong brief)

| Mã | Mô tả | Actor | Trạng thái |
|---|---|---|---|
| FR-01 | Đăng ký, đăng nhập, quản lý hồ sơ và cài đặt | K, NH | BR |
| FR-02 | Tạo, sửa, xóa môn học; tổ chức tài liệu theo môn | NH | BR |
| FR-03 | Tải lên tài liệu PDF, ảnh/scan | NH | ĐX (một phần, không gắn môn học) |
| FR-04 | Tải lên Word, PowerPoint, văn bản thuần | NH | BR; demo chưa hỗ trợ |
| FR-05 | Chọn ngôn ngữ nguồn/đích; chặn nguồn trùng đích | NH | ĐX (chỉ English, Tiếng Việt) |
| FR-06 | Kiểm tra tệp: định dạng, dung lượng, số trang | NH | ĐX (10 MB, 10 trang) |
| FR-07 | Trích xuất chữ trực tiếp từ PDF; OCR cho ảnh và trang có ảnh | NH | ĐX |
| FR-08 | Dịch theo vùng, kiểm tra đủ mã vùng trước khi ghép | NH | ĐX |
| FR-09 | Dàn trang bản dịch giữ vị trí, màu; vùng thiếu chỗ đưa vào phần bổ sung | NH | ĐX |
| FR-10 | Hiển thị tiến độ xử lý theo trang | NH | ĐX (qua Gradio) |
| FR-11 | Xem bản gốc và bản dịch cạnh nhau | NH | ĐX (hai khung); chế độ chỉ gốc/chỉ dịch, thumbnail, zoom, cuộn đồng bộ: BR |
| FR-12 | Tải PDF bản dịch | NH | ĐX |
| FR-13 | Lưu trạng thái tác vụ dịch (thành công, thất bại, đang xử lý) bền vững | NH | BR/ĐXT |
| FR-14 | Chọn đoạn, thanh công cụ: dịch lại, đánh dấu, ghi chú, giải thích AI, thảo luận AI, sao chép | NH | BR |
| FR-15 | Hỏi đáp AI theo tài liệu/môn học, trích dẫn tên tài liệu và trang, phân biệt nguồn | NH | BR |
| FR-16 | Tóm tắt tài liệu, lưu lịch sử hội thoại | NH | BR |
| FR-17 | Tạo bộ câu hỏi (số lượng, độ khó, loại, phạm vi) | NH | BR |
| FR-18 | Làm bài, chấm tự động, giải thích, phản hồi cho tự luận | NH | BR |
| FR-19 | Phân tích học tập: tỷ lệ đúng, khái niệm sai, theo chủ đề, đề xuất ôn tập, lịch sử | NH | BR |
| FR-20 | Lập kế hoạch học: ước lượng, chia phiên, phân bổ ngày; lịch, theo dõi, điều chỉnh | NH | BR |
| FR-21 | Chia sẻ tài nguyên công khai; tìm kiếm, lọc, xem trước, lưu, báo cáo | NH, K | BR (tùy chọn) |
| FR-22 | Quản lý người dùng, hạn mức lưu trữ, kiểm duyệt tài nguyên công khai | QT | BR |

**Bảng 5.4. Yêu cầu phi chức năng**

| Mã | Mô tả | Trạng thái |
|---|---|---|
| NFR-01 | Dễ sử dụng: giao diện ít thao tác, nhãn tiếng Anh/tiếng Việt không bị tràn | BR |
| NFR-02 | Bảo mật: xác thực người dùng, mã hóa mật khẩu; phương thức xác thực cụ thể | ĐXT; [CẦN BỔ SUNG] |
| NFR-03 | Phân quyền: chỉ chủ sở hữu truy cập tài liệu riêng; quản trị tách biệt | BR |
| NFR-04 | Quyền riêng tư: mặc định riêng tư; chỉ công khai khi chủ sở hữu chia sẻ | BR |
| NFR-05 | Hỗ trợ Unicode cho nội dung và tên tệp tiếng Việt, đa ngôn ngữ | BR; demo dùng UTF-8 trong JSON [ĐX] |
| NFR-06 | Xử lý lỗi: thông báo rõ khi tệp không hỗ trợ, vượt hạn mức, dịch thất bại | ĐX (một phần) |
| NFR-07 | Bảo trì: tách router, service, mô hình dữ liệu; có kiểm thử | ĐXT; chưa có kiểm thử trong repo |
| NFR-08 | Khả năng đáp ứng: xử lý dài không chặn giao diện, có tiến độ. Chưa đặt ngưỡng định lượng | ĐX (tiến độ Gradio) / ĐXT |
| NFR-09 | Bảo vệ dữ liệu khi gửi sang dịch vụ dịch bên ngoài, cần có sự cho phép của chủ tài liệu | ĐX (cảnh báo trong README); cơ chế: ĐXT |

### 5.3.3. Mô hình hóa hệ thống bằng UML

Hệ thống có ba actor người dùng: **Khách** (chưa đăng nhập), **Người học** và **Quản trị viên**. Hai actor sau kế thừa (generalization) actor trừu tượng **Người dùng đã đăng nhập**, vì cùng dùng chức năng Đăng nhập. **Dịch vụ dịch máy/LLM** là actor ngoài: hệ thống thực sự gọi một dịch vụ qua mạng và gửi vùng chữ đi, nhận bản dịch về [ĐX]. Tesseract và PyMuPDF là thư viện chạy cùng tiến trình nên không phải actor.

Sơ đồ tổng quan (Hình 5.1) chỉ nêu các nhóm chức năng của từng actor; ba sơ đồ chi tiết tách theo nhóm. Quan hệ `include` chỉ dùng khi hành vi bắt buộc nằm trong use case gốc (dịch tài liệu luôn gồm trích xuất, dịch vùng và dàn trang). Quan hệ `extend` dùng cho hành vi tùy chọn trong ngữ cảnh đọc tài liệu (dịch lại, đánh dấu, ghi chú, giải thích, thảo luận).

![Hình 5.1. Sơ đồ Use Case tổng quan](diagrams/export/UC01.png)
[CẦN BỔ SUNG HÌNH UC01: render từ `diagrams/source/UC01_usecase_overview.puml`]

![Hình 5.2. Use Case quản lý tài liệu, dịch máy và trình đọc](diagrams/export/UC02.png)
[CẦN BỔ SUNG HÌNH UC02: render từ `UC02_document_translation_reader.puml`]

![Hình 5.3. Use Case trợ lý AI, luyện tập và phân tích học tập](diagrams/export/UC03.png)
[CẦN BỔ SUNG HÌNH UC03: render từ `UC03_assistant_practice_analytics.puml`]

![Hình 5.4. Use Case lập kế hoạch, tài nguyên công khai và quản trị](diagrams/export/UC04.png)
[CẦN BỔ SUNG HÌNH UC04: render từ `UC04_planner_resources_admin.puml`]

### 5.3.4. Đặc tả các Use Case

Các bảng dưới đây mô tả use case chính. Trạng thái xác minh của từng use case ghi ở dòng đầu bảng.

**Bảng 5.5. CS-02 Đăng nhập** [BR]

| Mục | Nội dung |
|---|---|
| Actor | Khách |
| Mục tiêu | Truy cập không gian học tập riêng |
| Kích hoạt | Khách chọn "Đăng nhập" |
| Tiền điều kiện | Tài khoản đã được đăng ký và không bị khóa |
| Hậu điều kiện | Có phiên đăng nhập hợp lệ gắn với tài khoản; hệ thống mở dashboard của người dùng |
| Luồng chính | 1. Khách nhập email và mật khẩu. 2. Hệ thống kiểm tra định dạng. 3. Hệ thống đối chiếu thông tin với cơ sở dữ liệu. 4. Hệ thống tạo phiên đăng nhập. 5. Hệ thống chuyển tới dashboard (quản trị viên tới không gian quản trị). |
| Luồng thay thế | 1a. Khách chọn "Đăng ký" → chuyển sang CS-01. |
| Ngoại lệ | 2a. Thiếu trường → báo lỗi tại trường, không gửi. 3a. Sai thông tin → báo lỗi chung, không tạo phiên. 3b. Tài khoản bị khóa → từ chối. |

**Bảng 5.6. CS-04 Quản lý môn học** [BR]

| Mục | Nội dung |
|---|---|
| Actor | Người học |
| Mục tiêu | Tổ chức tài liệu theo môn học |
| Tiền điều kiện | Đã đăng nhập |
| Hậu điều kiện | Bản ghi `subjects` được tạo/sửa/xóa gắn với `user_id` của người học; danh sách môn học phản ánh thay đổi |
| Luồng chính | 1. Người học mở "Môn học của tôi". 2. Hệ thống hiển thị danh sách. 3. Người học chọn "Tạo môn học" và nhập tên, mô tả. 4. Hệ thống kiểm tra và lưu. 5. Hệ thống hiển thị môn học mới. |
| Luồng thay thế | 3a. Chọn sửa môn học có sẵn. 3b. Chọn xóa → hệ thống hiện hộp xác nhận; xác nhận thì xóa môn và các tài liệu thuộc môn. |
| Ngoại lệ | 4a. Tên rỗng hoặc trùng → báo lỗi. 3c. Hủy xác nhận xóa → không thay đổi dữ liệu. |

**Bảng 5.7. CS-06 Tải lên và dịch tài liệu** (chức năng lõi). Phần xử lý PDF/ảnh [ĐX]; môn học, quản lý hạn mức, lưu trữ bền vững [ĐXT]

| Mục | Nội dung |
|---|---|
| Actor | Người học; Dịch vụ dịch máy/LLM (actor ngoài) |
| Mục tiêu | Có bản dịch của tài liệu để đọc và tải về |
| Kích hoạt | Người học chọn "Tải lên và dịch" trong một môn học |
| Tiền điều kiện | Đã đăng nhập; môn học tồn tại và thuộc người học; dịch vụ dịch được cấu hình |
| Hậu điều kiện | Tài liệu và tác vụ dịch có trạng thái `completed`, có tệp kết quả tải được; hoặc tác vụ có trạng thái `failed` kèm thông báo lỗi và không có tệp kết quả sai ghép |
| Luồng chính | 1. Người học chọn tệp, ngôn ngữ nguồn và đích. 2. Hệ thống kiểm tra tệp (tồn tại, định dạng, dung lượng, số trang), ngôn ngữ nguồn khác đích và hạn mức lưu trữ. 3. Hệ thống hiển thị bản gốc và tạo tác vụ dịch. 4. Với mỗi trang, hệ thống trích xuất vùng chữ từ PDF hoặc OCR. 5. Hệ thống chia các vùng thành lô và gửi tới dịch vụ dịch. 6. Hệ thống kiểm tra bản dịch đủ mã vùng, đúng định dạng. 7. Hệ thống che chữ nguồn, chèn bản dịch, cập nhật tiến độ. 8. Sau trang cuối, hệ thống thêm trang "Bản dịch bổ sung" nếu có vùng thiếu chỗ, lưu PDF và đặt trạng thái hoàn tất. 9. Người học xem đối chiếu và tải PDF. |
| Luồng thay thế | 4a. Trang PDF có chữ, không có ảnh → đọc trực tiếp, bỏ OCR. 5a. Kết quả dịch đã có trong bộ nhớ đệm → bỏ qua lời gọi dịch. |
| Ngoại lệ | 2a. Không chọn tệp → báo "Hãy chọn một tệp". 2b. Định dạng không hỗ trợ → từ chối. 2c. Vượt 10 MB hoặc 10 trang → từ chối. 2d. Nguồn trùng đích → từ chối. 2e. Vượt hạn mức lưu trữ → từ chối [ĐXT]. 4b. Không tìm thấy chữ → báo "Không tìm thấy chữ trong tài liệu". 6a. Sai định dạng hoặc thiếu mã vùng → thử lại một lần; vẫn sai → dừng, không tạo PDF. 5b. Dịch vụ dịch lỗi HTTP hoặc mạng → thông báo lỗi và không tạo PDF. 5c. Đầu ra bị cắt do giới hạn → báo lỗi. |

**Bảng 5.8. CS-09/CS-10 Đọc tài liệu và dịch lại đoạn** [BR]

| Mục | Nội dung |
|---|---|
| Actor | Người học; Dịch vụ dịch máy/LLM |
| Tiền điều kiện | Tài liệu thuộc người học, có tác vụ dịch `completed` |
| Hậu điều kiện | Với CS-10: bản dịch của đoạn được thay bằng kết quả mới và lưu; nếu lỗi, bản dịch cũ giữ nguyên |
| Luồng chính | 1. Người học mở tài liệu ở chế độ đối chiếu. 2. Hệ thống hiển thị hai khung. 3. Người học chọn một đoạn. 4. Hệ thống hiện thanh công cụ nổi. 5. Người học chọn "Dịch lại". 6. Hệ thống gửi đoạn tới dịch vụ dịch. 7. Hệ thống lưu và hiển thị bản dịch mới. |
| Luồng thay thế | 5a. Chọn "Đánh dấu" hoặc "Ghi chú" → lưu bản ghi gắn trang và đoạn (CS-11, CS-12). 5b. Chọn "Giải thích" hoặc "Thảo luận" → CS-13, CS-14. 5c. Chọn "Sao chép" → đưa văn bản vào clipboard. |
| Ngoại lệ | 1a. Không có quyền hoặc tài liệu không tồn tại → báo lỗi, không hiển thị nội dung. 6a. Dịch vụ lỗi → hiển thị lỗi, giữ bản dịch cũ. |

**Bảng 5.9. CS-15 Hỏi đáp AI theo tài liệu** [BR]

| Mục | Nội dung |
|---|---|
| Actor | Người học; Dịch vụ LLM |
| Tiền điều kiện | Đã đăng nhập; phạm vi gồm ít nhất một tài liệu thuộc người học |
| Hậu điều kiện | `messages` lưu câu hỏi và câu trả lời; mỗi nhận định dựa vào tài liệu có `citations` ghi tài liệu và trang; nội dung ngoài tài liệu được gắn nhãn |
| Luồng chính | 1. Người học mở bảng trợ lý và nhập câu hỏi. 2. Hệ thống xác định phạm vi (tài liệu đang mở ưu tiên). 3. Hệ thống tìm đoạn liên quan. 4. Hệ thống sinh câu trả lời kèm trích dẫn. 5. Hệ thống lưu vào lịch sử và hiển thị. 6. Người học chọn trích dẫn để mở đúng đoạn. |
| Luồng thay thế | 2a. Người học chọn nhiều tài liệu hoặc cả môn học. |
| Ngoại lệ | 3a. Không có đoạn liên quan → trả lời được gắn nhãn kiến thức bổ sung, không có trích dẫn tài liệu. 4a. Dịch vụ lỗi → báo lỗi, không lưu câu trả lời. 2b. Tài liệu trong phạm vi không thuộc người học → loại khỏi phạm vi. |

**Bảng 5.10. CS-17/CS-18 Tạo và làm bài luyện tập** [BR]

| Mục | Nội dung |
|---|---|
| Actor | Người học; Dịch vụ LLM |
| Tiền điều kiện | Môn học có ít nhất một tài liệu đã xử lý |
| Hậu điều kiện | Có `practice_sets` với đúng số câu yêu cầu (hoặc báo không đạt); sau khi nộp bài có `practice_attempts` và `attempt_answers` cho từng câu đã chấm |
| Luồng chính | 1. Người học chọn phạm vi tài liệu, số câu, độ khó và loại câu. 2. Hệ thống sinh câu hỏi từ nội dung tài liệu. 3. Hệ thống hiển thị bộ câu hỏi. 4. Người học trả lời và nộp. 5. Hệ thống chấm trắc nghiệm, đúng/sai; đánh giá tự luận theo khái niệm đúng, thiếu và đáp án gợi ý. 6. Hệ thống lưu kết quả và hiển thị giải thích kèm nguồn. |
| Ngoại lệ | 2a. Không có tài liệu → thông báo chưa có tài liệu, không tạo bộ câu hỏi. 2b. Sinh thất bại → báo lỗi. 4a. Nộp khi còn câu bỏ trống → xác nhận hoặc tính câu trống là chưa trả lời. |

**Bảng 5.11. CS-19 Xem phân tích học tập** [BR]

| Mục | Nội dung |
|---|---|
| Actor | Người học |
| Tiền điều kiện | Có ít nhất một lượt luyện tập hoàn thành |
| Hậu điều kiện | Hệ thống hiển thị chỉ số tính từ dữ liệu `attempt_answers` của chính người học; mỗi điểm yếu liên kết tới tài liệu và đoạn nguồn |
| Luồng chính | 1. Người học mở "Phân tích học tập" của môn. 2. Hệ thống tổng hợp tỷ lệ đúng, câu sai, khái niệm sai nhiều, kết quả theo chủ đề. 3. Hệ thống hiển thị tài liệu và đoạn nguồn đề xuất ôn tập. 4. Người học mở đoạn nguồn hoặc tạo bài luyện tập mới. |
| Ngoại lệ | 2a. Chưa có lượt luyện tập → hiển thị trạng thái rỗng và liên kết tới trang luyện tập. |

**Bảng 5.12. CS-20/CS-21 Lập kế hoạch học tập** [BR]

| Mục | Nội dung |
|---|---|
| Actor | Người học |
| Tiền điều kiện | Có ít nhất một môn học có tài liệu; ngày thi ở tương lai |
| Hậu điều kiện | Tồn tại `study_plans` và các `study_sessions` có ngày, thời lượng, trạng thái chưa hoàn thành, nằm trong khoảng từ hôm nay đến ngày thi |
| Luồng chính | 1. Người học nhập ngày thi, tài liệu, thời gian khả dụng, mục tiêu. 2. Hệ thống ước lượng khối lượng và thời gian cần. 3. Hệ thống chia phiên học và phân bổ theo ngày. 4. Hệ thống hiển thị lịch và lịch ngày. 5. Người học đánh dấu hoàn thành hoặc dời phiên; hệ thống cập nhật. |
| Ngoại lệ | 1a. Ngày thi không hợp lệ → báo lỗi. 2a. Thời gian khả dụng nhỏ hơn thời gian cần → cảnh báo, cho phép chỉnh hoặc tiếp tục với kế hoạch rút gọn. |

**Bảng 5.13. CS-22 Chia sẻ tài nguyên công khai** [BR, tùy chọn]

| Mục | Nội dung |
|---|---|
| Actor | Người học (chủ sở hữu) |
| Tiền điều kiện | Tài liệu thuộc người học; mặc định `visibility = private` |
| Hậu điều kiện | Có `shared_resources` ở trạng thái kiểm duyệt do quy tắc hệ thống quy định; tài liệu khác của người học vẫn riêng tư |
| Luồng chính | 1. Người học mở "Cài đặt chia sẻ" của tài liệu. 2. Hệ thống nêu rõ nội dung sẽ công khai. 3. Người học xác nhận và chọn danh mục. 4. Hệ thống tạo tài nguyên chia sẻ. |
| Ngoại lệ | 2a. Người dùng không phải chủ sở hữu → từ chối. 4a. Tài nguyên bị quản trị viên gỡ → trạng thái riêng tư, thông báo cho chủ sở hữu. |

**Bảng 5.14. CS-26/CS-27 Quản trị** [BR]

| Mục | Nội dung |
|---|---|
| Actor | Quản trị viên |
| Tiền điều kiện | Đăng nhập với vai trò quản trị |
| Hậu điều kiện | Thay đổi hạn mức hoặc trạng thái kiểm duyệt được lưu và áp dụng ở lần truy cập sau |
| Luồng chính | 1. Quản trị viên mở không gian quản trị. 2. Hệ thống hiển thị danh sách người dùng và tài nguyên bị báo cáo. 3. Quản trị viên đổi hạn mức, khóa tài khoản hoặc gỡ/duyệt tài nguyên. 4. Hệ thống xác nhận và lưu. |
| Ngoại lệ | 1a. Người dùng không có vai trò quản trị → từ chối 403. 3a. Hạn mức đặt thấp hơn dung lượng đang dùng → cảnh báo hoặc từ chối. |

## 5.4. Thiết kế hệ thống

### 5.4.1. Kiến trúc tổng thể

Kiến trúc gồm bốn lớp. **Frontend ReactJS** hiển thị giao diện và gọi API. **Backend FastAPI** gồm các router theo phân hệ, kiểm tra quyền sở hữu trước khi trả dữ liệu. **Phân hệ xử lý tài liệu và dịch máy** gồm ba khối đã có trong bản demo: trích xuất chữ/OCR, dịch theo lô và dàn trang PDF [ĐX]. **Lớp dữ liệu** gồm PostgreSQL cho siêu dữ liệu và kho tệp cho nội dung nhị phân; tệp không được lưu trực tiếp trong cơ sở dữ liệu mà chỉ lưu khóa tham chiếu [ĐXT]. Các chức năng AI hỗ trợ (hỏi đáp, sinh câu hỏi, phân tích, kế hoạch) dùng cùng cổng gọi dịch vụ mô hình ngôn ngữ ngoài.

Luồng dữ liệu của dịch tài liệu: trình duyệt gửi tệp tới API; API lưu tệp, tạo tác vụ dịch trong PostgreSQL; phân hệ xử lý tách vùng chữ, gọi dịch vụ ngoài theo lô và dàn trang; kết quả PDF lưu vào kho tệp; trình duyệt truy vấn trạng thái để cập nhật tiến độ. Việc chạy nền và cơ chế *polling* là đề xuất; bản demo chạy đồng bộ và dùng cơ chế tiến độ của Gradio [ĐX]. Không có hàng đợi hay Redis nào được xem là đã dùng.

![Hình 5.5. Sơ đồ kiến trúc thành phần StudySpace](diagrams/export/CP01.png)
[CẦN BỔ SUNG HÌNH CP01: render từ `CP01_architecture.puml`]

### 5.4.2. Thiết kế lớp thực thể và cơ sở dữ liệu

Do kho mã chưa có schema hoặc migration, lớp thực thể và ERD dưới đây là **thiết kế đề xuất** suy ra từ brief. Đơn vị tổ chức chính là `subjects` và `documents`: mọi dữ liệu học tập (ghi chú, hội thoại, bộ câu hỏi) tham chiếu tới tài liệu hoặc môn học, và truy cập luôn kiểm tra qua `user_id` chủ sở hữu. Bản dịch được lưu theo `text_regions` (vùng chữ có tọa độ, văn bản gốc và bản dịch) cùng một PDF kết quả trong kho tệp, nhằm hỗ trợ dịch lại từng đoạn. Việc chia sẻ công khai dùng bảng riêng `shared_resources` thay vì đổi quyền của tài liệu, giúp tách dữ liệu riêng tư khỏi dữ liệu công khai và kiểm duyệt độc lập.

![Hình 5.6. Biểu đồ lớp thực thể (domain class diagram)](diagrams/export/CL01.png)
[CẦN BỔ SUNG HÌNH CL01: render từ `CL01_domain_class.puml`]

![Hình 5.7. Biểu đồ quan hệ thực thể (ERD) PostgreSQL đề xuất](diagrams/export/ER01.png)
[CẦN BỔ SUNG HÌNH ER01: render từ `ER01_erd.puml`]

**Bảng 5.15. Từ điển dữ liệu các bảng chính (đề xuất)**

| Bảng | Khóa chính / ngoại | Trường chính | Ràng buộc |
|---|---|---|---|
| `users` | PK `id` | `email`, `password_hash`, `role`, `quota_bytes`, `used_bytes`, `ui_language` | `email` duy nhất; `role` thuộc {student, admin}; `used_bytes ≥ 0` |
| `subjects` | PK `id`; FK `user_id` → users | `name`, `description` | `user_id` không rỗng; xóa người dùng thì xử lý theo chính sách [CẦN BỔ SUNG] |
| `documents` | PK `id`; FK `subject_id`, `owner_id` | `title`, `file_type`, `storage_key`, `size_bytes`, `page_count`, `source_language`, `visibility` | `visibility` mặc định `private` |
| `translation_jobs` | PK `id`; FK `document_id` | `target_language`, `status`, `progress`, `error_message`, `output_storage_key` | `status` thuộc {pending, processing, completed, failed} |
| `text_regions` | PK `id`; FK `document_id`, `job_id` | `page_no`, `bbox`, `source_text`, `translated_text`, `ocr_confidence` | `page_no ≥ 1` |
| `notes`, `highlights` | PK `id`; FK `user_id`, `document_id` | `page_no`, `anchor`, `content` / `selected_text` | thuộc đúng một người dùng |
| `conversations`, `messages`, `citations` | PK `id`; FK theo chuỗi | `role`, `content`, `page_no`, `passage`, `is_external` | `citations.is_external` phân biệt nguồn ngoài tài liệu |
| `practice_sets`, `questions` | PK `id`; FK `subject_id`, `set_id`, `document_id` | `type`, `stem`, `options`, `correct_answer`, `explanation` | `type` thuộc {multiple_choice, true_false, open_ended} |
| `practice_attempts`, `attempt_answers` | PK `id`; PK kép (`attempt_id`, `question_id`) | `answer`, `is_correct`, `feedback` | một câu trả lời cho mỗi cặp lượt–câu |
| `study_plans`, `study_sessions` | PK `id`; FK `user_id`, `plan_id` | `exam_date`, `availability`, `scheduled_date`, `duration_min`, `status` | `duration_min > 0` |
| `shared_resources`, `resource_bookmarks`, `resource_reports` | PK `id`; PK kép; FK | `category`, `moderation_status`, `reason` | `document_id` duy nhất trong `shared_resources` |

### 5.4.3. Biểu đồ lớp chi tiết

Sơ đồ CL02 tập trung phân hệ dịch tài liệu. Các phần tử có stereotype `verified` là hàm hoặc kiểu dữ liệu có thật trong `app/`: `Region` (dataclass), các hàm trong `document_layout.py` và `main.py`. Đây là mô-đun hàm, không phải lớp hướng đối tượng đầy đủ nên được vẽ với stereotype `module`. Các lớp `DocumentRouter`, `TranslationJobService`, `DocumentRepository`, `FileStorage`, `TranslationJob` là **lớp phân tích đề xuất** cho hệ thống FastAPI; tên hàm của chúng chưa tồn tại trong mã.

![Hình 5.8. Biểu đồ lớp chi tiết phân hệ dịch tài liệu](diagrams/export/CL02.png)
[CẦN BỔ SUNG HÌNH CL02: render từ `CL02_translation_class.puml`]

### 5.4.4. Biểu đồ hoạt động

Bốn biểu đồ hoạt động mô tả đường chính và đường lỗi. AC01 (Hình 5.9) có các nhánh kiểm tra tệp, kiểm tra ngôn ngữ, vòng lặp theo trang với nhánh PDF-có-chữ hoặc OCR, nhánh thử lại khi bản dịch sai định dạng; các điều kiện này khớp với `process`, `build_layout_pdf` và `translate_batch` [ĐX]. AC02 (Hình 5.10) mô tả tương tác với đoạn đã chọn và hỏi đáp có nhãn nguồn. AC03 (Hình 5.11) mô tả luyện tập và chuyển kết quả thành điểm yếu. AC04 (Hình 5.12) mô tả lập kế hoạch có nhánh không đủ thời gian. AC02–AC04 là thiết kế đề xuất.

![Hình 5.9. Hoạt động nhập và dịch tài liệu](diagrams/export/AC01.png)
[CẦN BỔ SUNG HÌNH AC01]

![Hình 5.10. Hoạt động tương tác và hỏi đáp theo tài liệu](diagrams/export/AC02.png)
[CẦN BỔ SUNG HÌNH AC02]

![Hình 5.11. Hoạt động luyện tập và phân tích](diagrams/export/AC03.png)
[CẦN BỔ SUNG HÌNH AC03]

![Hình 5.12. Hoạt động lập kế hoạch học](diagrams/export/AC04.png)
[CẦN BỔ SUNG HÌNH AC04]

### 5.4.5. Biểu đồ tuần tự

**SQ01 – Tải lên và dịch (Hình 5.13).** Trình duyệt gửi tệp tới router; router kiểm tra quyền, định dạng, dung lượng và hạn mức rồi lưu tệp, tạo bản ghi tác vụ ở trạng thái `pending` và trả `jobId` ngay. Tác vụ chạy nền: với từng trang, `DocumentPipeline` trích xuất vùng, `TranslationModule` gửi theo lô tới dịch vụ ngoài, thử lại một lần nếu kết quả sai ánh xạ, sau đó dàn trang và cập nhật tiến độ. Trình duyệt hỏi trạng thái định kỳ (polling) cho tới khi tác vụ hoàn tất hoặc thất bại. Chuỗi trích xuất, dịch, kiểm tra ánh xạ, dàn trang theo mã demo [ĐX]; chạy nền và polling là đề xuất [ĐXT].

![Hình 5.13. Tuần tự tải lên và dịch tài liệu](diagrams/export/SQ01.png)
[CẦN BỔ SUNG HÌNH SQ01]

**SQ02 – Xem và dịch lại đoạn (Hình 5.14).** Sau khi kiểm tra quyền sở hữu, backend trả bản gốc và bản dịch. Khi người học dịch lại một đoạn, chỉ đoạn đó được gửi đi; nếu thành công, bản dịch mới thay bản cũ, nếu lỗi thì giữ nguyên bản cũ. Hệ thống không cho phép truy cập khi tài liệu không thuộc người dùng.

![Hình 5.14. Tuần tự xem bản dịch và dịch lại đoạn văn](diagrams/export/SQ02.png)
[CẦN BỔ SUNG HÌNH SQ02]

**SQ03 – Hỏi đáp AI (Hình 5.15).** Dịch vụ trợ lý lọc phạm vi theo quyền truy cập, lấy các đoạn liên quan làm ngữ cảnh rồi gọi mô hình. Nếu có đoạn hỗ trợ, câu trả lời gắn trích dẫn gồm tài liệu và trang; nếu không, câu trả lời được gắn nhãn kiến thức bổ sung. Cơ chế truy xuất đoạn (từ khóa, vector hay cách khác) chưa được xác định.

![Hình 5.15. Tuần tự hỏi đáp AI theo tài liệu](diagrams/export/SQ03.png)
[CẦN BỔ SUNG HÌNH SQ03]

**SQ04 – Luyện tập (Hình 5.16).** Quy trình gồm ba giai đoạn: sinh câu hỏi từ nội dung tài liệu, người học nộp bài, chấm điểm. Câu trắc nghiệm và đúng/sai được so khớp trực tiếp với đáp án đã lưu, câu tự luận cần đánh giá bằng mô hình. Kết quả từng câu được lưu để phân tích.

![Hình 5.16. Tuần tự tạo, làm và chấm bài luyện tập](diagrams/export/SQ04.png)
[CẦN BỔ SUNG HÌNH SQ04]

**SQ05 – Lập kế hoạch (Hình 5.17).** `PlannerService` đọc khối lượng tài liệu và kết quả luyện tập, so sánh thời gian cần với thời gian khả dụng, rồi phân bổ phiên học. Khi thiếu thời gian, hệ thống trả cảnh báo thay vì tạo kế hoạch ngầm sai lệch.

![Hình 5.17. Tuần tự lập kế hoạch học](diagrams/export/SQ05.png)
[CẦN BỔ SUNG HÌNH SQ05]

### 5.4.6. Biểu đồ triển khai

Hình 5.18 mô tả bản demo hiện có: trình duyệt kết nối tới tiến trình Python chạy cục bộ (`python main.py`), tiến trình này gọi Tesseract cài trên cùng máy và gọi dịch vụ dịch qua HTTPS [ĐX]. Hình 5.19 là mô hình triển khai logic đề xuất cho StudySpace; **topology vật lý, môi trường production, container và dịch vụ đám mây chưa được xác nhận** nên các nút tương ứng ghi `[CẦN BỔ SUNG]`.

![Hình 5.18. Triển khai bản demo hiện có](diagrams/export/DP01.png)
[CẦN BỔ SUNG HÌNH DP01]

![Hình 5.19. Triển khai logic đề xuất của StudySpace](diagrams/export/DP02.png)
[CẦN BỔ SUNG HÌNH DP02]

### 5.4.7. Thiết kế giao tiếp API và bảo mật

Kho mã không có FastAPI router hoặc OpenAPI, nên bảng sau là **API đề xuất**, chưa phải tài liệu của hệ thống đã cài đặt. Tiền tố `/api/v1`; JSON; định danh UUID.

**Bảng 5.16. API đề xuất**

| Method | Path | Chức năng | Đầu vào → đầu ra | Quyền |
|---|---|---|---|---|
| POST | `/auth/register` | Đăng ký | email, mật khẩu → user | Khách |
| POST | `/auth/login` | Đăng nhập | thông tin → phiên/token | Khách |
| GET/PATCH | `/me` | Hồ sơ, cài đặt | → user | Người dùng |
| GET/POST | `/subjects` | Danh sách / tạo môn | tên, mô tả → subject | Người học |
| PATCH/DELETE | `/subjects/{id}` | Sửa / xóa môn | → subject | Chủ sở hữu |
| POST | `/subjects/{id}/documents` | Tải lên tài liệu | tệp, ngôn ngữ nguồn → document | Chủ sở hữu |
| POST | `/documents/{id}/translations` | Bắt đầu dịch | ngôn ngữ đích → jobId | Chủ sở hữu |
| GET | `/translations/{jobId}` | Trạng thái, tiến độ | → status, progress, lỗi | Chủ sở hữu |
| GET | `/translations/{jobId}/file` | Tải PDF bản dịch | → tệp | Chủ sở hữu |
| POST | `/documents/{id}/regions/{rid}/retranslate` | Dịch lại đoạn | → bản dịch mới | Chủ sở hữu |
| POST/GET | `/documents/{id}/notes`, `/highlights` | Ghi chú, đánh dấu | anchor, nội dung → bản ghi | Chủ sở hữu |
| POST | `/conversations/{id}/messages` | Hỏi AI | câu hỏi, phạm vi → câu trả lời, trích dẫn | Chủ sở hữu |
| POST | `/subjects/{id}/practice-sets` | Tạo bộ câu hỏi | tham số → bộ câu hỏi | Chủ sở hữu |
| POST | `/practice-sets/{id}/attempts` | Nộp bài | câu trả lời → kết quả | Chủ sở hữu |
| GET | `/subjects/{id}/analytics` | Phân tích học tập | → chỉ số, đề xuất | Chủ sở hữu |
| POST | `/study-plans` | Lập kế hoạch | tham số → kế hoạch | Người học |
| PATCH | `/study-sessions/{id}` | Cập nhật phiên | trạng thái, ngày | Chủ sở hữu |
| POST | `/documents/{id}/share` | Chia sẻ công khai | danh mục → resource | Chủ sở hữu |
| GET | `/resources` | Tìm kiếm tài nguyên | từ khóa, danh mục → danh sách | Khách/Người học |
| POST | `/resources/{id}/bookmark`, `/report` | Lưu, báo cáo | → xác nhận | Người học |
| GET/PATCH | `/admin/users`, `/admin/resources` | Quản trị | → danh sách, cập nhật | Quản trị viên |

**Bảo mật và kiểm soát truy cập (đề xuất).** Mọi endpoint dữ liệu riêng kiểm tra `owner_id` hoặc quyền chia sẻ và trả 404 hoặc 403 khi không hợp lệ để không lộ sự tồn tại của tài liệu; endpoint `/admin/*` yêu cầu vai trò quản trị; tài nguyên công khai chỉ trả khi trạng thái kiểm duyệt cho phép. Kiểm tra tệp gồm định dạng, dung lượng và số trang (mức 10 MB, 10 trang trong demo [ĐX]); cần bổ sung kiểm tra nội dung tệp thực tế, không chỉ phần mở rộng [ĐXT]. Lỗi dịch được chuyển thành thông báo tiếng Việt mà không lộ khóa API [ĐX: thông báo không chứa khóa]. Khóa API của dịch vụ dịch đọc từ biến môi trường, không đưa vào mã nguồn [ĐX]. Phương thức xác thực (phiên, token), cách băm mật khẩu và chính sách CORS **chưa xác nhận** [CẦN BỔ SUNG]. Tài liệu gửi sang dịch vụ dịch bên ngoài có thể chứa nội dung nhạy cảm; README đã cảnh báo cần có phép của chủ tài liệu [ĐX].

## 5.5. Kết quả xây dựng chương trình

Chưa có ảnh chụp màn hình thực tế: các màn hình StudySpace ngoài bản demo chưa tồn tại, còn bản demo chưa được chạy trong phiên viết báo cáo này vì cần khóa API dịch vụ dịch và Tesseract. Do đó mọi hình dưới đây là chỗ giữ chỗ, không phải mockup.

Theo hành trình người dùng, các màn hình cần chụp gồm:

1. Đăng nhập và Dashboard [CẦN BỔ SUNG HÌNH: màn hình đăng nhập và dashboard].
2. Thư viện môn học và trang môn học [CẦN BỔ SUNG HÌNH].
3. Tải tài liệu và cấu hình dịch. Bản demo có màn hình tương đương: vùng tải tệp, hai danh sách ngôn ngữ, nút "OCR và dịch" [ĐX, CẦN BỔ SUNG ảnh chụp bản demo].
4. Tiến trình dịch [CẦN BỔ SUNG HÌNH: thanh tiến độ theo trang của demo].
5. Trình đọc đối chiếu bản gốc và bản dịch [ĐX một phần ở demo: hai khung xem song song].
6. Ghi chú và đánh dấu; hỏi đáp AI có trích dẫn; luyện tập; phân tích điểm yếu; lịch học; tài nguyên công khai; quản trị [CẦN BỔ SUNG HÌNH, chưa triển khai].

**Bảng 5.17. Kiểm thử chức năng (kế hoạch; chưa chạy)**

| Mã | Đầu vào | Thao tác | Kết quả mong đợi | Kết quả thực tế | Trạng thái |
|---|---|---|---|---|---|
| TC-01 | Không chọn tệp | Nhấn "OCR và dịch" | Báo "Hãy chọn một file PDF, PNG hoặc JPG" | — | Chưa chạy |
| TC-02 | Tệp .docx | Tải lên | Từ chối: chỉ hỗ trợ PDF, PNG, JPG | — | Chưa chạy |
| TC-03 | Tệp > 10 MB | Tải lên | Báo vượt giới hạn 10 MB | — | Chưa chạy |
| TC-04 | PDF > 10 trang | Dịch | Báo tối đa 10 trang | — | Chưa chạy |
| TC-05 | Nguồn = đích | Dịch | Báo ngôn ngữ phải khác nhau | — | Chưa chạy |
| TC-06 | PDF có lớp chữ, EN → VI | Dịch | PDF dịch, mọi vùng có bản dịch | — | Chưa chạy |
| TC-07 | Ảnh scan | Dịch | OCR rồi tạo PDF | — | Chưa chạy |
| TC-08 | Thiếu khóa API | Dịch | Báo cần đặt `CLAUDE_API_KEY` | — | Chưa chạy |

Không có tệp kiểm thử tự động trong `app/` (README nhắc `test_*.py` và `evaluate_scenesearch.py` nhưng các tệp này không có trong kho). Không có kết quả nào về tốc độ, độ chính xác OCR hoặc chất lượng dịch được báo cáo.

## 5.6. Kết luận phần triển khai

Phần này đã phân tích yêu cầu của StudySpace, mô hình hóa bằng UML, thiết kế kiến trúc, dữ liệu, luồng xử lý, API và triển khai trên bộ công nghệ FastAPI, ReactJS, PostgreSQL. **Thành phần thực sự hoàn thành và xác minh được là bản demo dịch tài liệu bằng Gradio**: nhận PDF/ảnh, trích xuất hoặc OCR, dịch theo lô có kiểm tra ánh xạ vùng, dàn trang giữ bố cục gần đúng, hiển thị đối chiếu và tải PDF. Dịch máy là mắt xích đầu vào của chu trình học: không có bản dịch dùng được thì các bước hiểu, luyện tập và ôn tập không có dữ liệu để xử lý.

**Giới hạn.** Hệ thống StudySpace đầy đủ (tài khoản, môn học, trình đọc tương tác, trợ lý AI, luyện tập, phân tích, kế hoạch, tài nguyên công khai, quản trị) mới ở mức thiết kế; chưa có schema, API, kiểm thử, ảnh chụp hay số liệu thực nghiệm; chưa xác nhận môi trường triển khai; demo chỉ hỗ trợ tiếng Anh và tiếng Việt, PDF/ảnh. Hệ thống chưa được xem là sẵn sàng cho sản xuất. Công việc tiếp theo là hiện thực backend FastAPI và schema PostgreSQL, hiện thực trình đọc ReactJS, bổ sung kiểm thử và đánh giá chất lượng dịch trên tài liệu học thuật.
