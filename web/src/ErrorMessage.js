import { translate, useLanguage } from './i18n.js'

const errors = {
  'The AI assistant is temporarily unavailable.': 'Trợ lý AI tạm thời không trả lời được.',
  'The AI returned invalid questions. Please try again.': 'AI trả về câu hỏi sai định dạng. Hãy thử lại.',
  'Could not generate questions from this document.': 'Không tạo được câu hỏi từ tài liệu.',
  'Cannot answer from notes right now.': 'Không thể trả lời từ ghi chú lúc này.',
  'CLAUDE_API_KEY is not configured.': 'Chưa cấu hình CLAUDE_API_KEY.',
  'Invalid document list.': 'Danh sách tài liệu không hợp lệ.',
  'Invalid question type.': 'Loại câu hỏi không hợp lệ.',
  'Only fully translated documents can be used for questions.': 'Chỉ có thể hỏi trên tài liệu đã dịch xong.',
  'These documents have no content available for questions yet.': 'Các tài liệu chưa có nội dung để hỏi đáp.',
  'Document OCR is still in progress.': 'Tài liệu chưa được OCR xong.',
  'Could not answer the question.': 'Không thể tạo câu trả lời.',
  'Could not locate the cited passage.': 'Không thể tìm vị trí đoạn trích.',
  'Select a translated document first.': 'Hãy chọn một tài liệu đã dịch trước.',
  'At least one nonempty note is required.': 'Cần ít nhất một ghi chú có nội dung.',
  'Note cannot be empty.': 'Ghi chú không được để trống.',
  'Invalid note position.': 'Vị trí ghi chú không hợp lệ.',
  'Note not found.': 'Không tìm thấy ghi chú.',
  'Cannot save note.': 'Không thể lưu ghi chú.',
  'Cannot delete note.': 'Không thể xóa ghi chú.',
  'Cannot load notes.': 'Không thể tải ghi chú.',
  'Cannot migrate saved notes.': 'Không thể chuyển các ghi chú đã lưu.',
  'Cannot answer from notes.': 'Không thể trả lời từ ghi chú.',
  'Select a document.': 'Hãy chọn một tài liệu.',
  'Select a document before translating.': 'Hãy chọn một tài liệu trước khi dịch.',
  'Only PDF, PNG, JPG, TXT, DOCX and PPTX are supported.': 'Chỉ hỗ trợ PDF, PNG, JPG, TXT, DOCX và PPTX.',
  'Unsupported document format or size.': 'Định dạng hoặc dung lượng tài liệu không được hỗ trợ.',
  'File exceeds the 10 MB limit.': 'File vượt quá giới hạn 10 MB.',
  'PDFs cannot exceed 10 pages.': 'PDF chỉ được tối đa 10 trang.',
  'The converted document exceeds 10 pages.': 'Tài liệu sau chuyển đổi vượt quá 10 trang.',
  'Invalid PDF file.': 'File PDF không hợp lệ.',
  'Invalid Office file.': 'File Office không hợp lệ.',
  'Invalid JPG file.': 'File JPG không hợp lệ.',
  'Invalid PNG file.': 'File PNG không hợp lệ.',
  'The TXT file is empty.': 'File TXT không có nội dung.',
  'TXT files must use UTF-8 encoding.': 'File TXT phải dùng mã hóa UTF-8.',
  'The Word document is empty.': 'Không tìm thấy nội dung trong file Word.',
  'The PowerPoint presentation has no slides.': 'PowerPoint không có slide.',
  'Unsupported conversion format.': 'Định dạng chuyển đổi không được hỗ trợ.',
  'The document is empty.': 'Tài liệu trống.',
  'No text found in the document.': 'Không tìm thấy chữ trong tài liệu.',
  'Could not upload the document.': 'Không thể tải tài liệu lên.',
  'Invalid language.': 'Ngôn ngữ không hợp lệ.',
  'Invalid target language.': 'Ngôn ngữ đích không hợp lệ.',
  'Source and target languages must differ.': 'Ngôn ngữ nguồn và đích phải khác nhau.',
  'Invalid page.': 'Trang không hợp lệ.',
  'Page not found.': 'Không tìm thấy trang.',
  'Cited page not found.': 'Không tìm thấy trang trích dẫn.',
  'Passage not found in the document.': 'Không tìm thấy đoạn trích trong tài liệu.',
  'Could not determine the passage location.': 'Không xác định được vị trí đoạn trích.',
  'Could not display the text layer.': 'Không hiển thị được lớp văn bản.',
  'Could not display the PDF page.': 'Không hiển thị được trang PDF.',
  'Could not load the PDF.': 'Không tải được tài liệu PDF.',
  'Could not load the image.': 'Không tải được ảnh.',
  'Job not found.': 'Không tìm thấy tác vụ.',
  'Could not read job status.': 'Không đọc được trạng thái tác vụ.',
  'Cannot read document status': 'Không thể đọc trạng thái xử lý',
  'Translation failed.': 'Dịch thất bại.',
  'Translation is not complete yet.': 'Bản dịch chưa hoàn tất.',
  'This document is being translated.': 'Tài liệu đang được dịch.',
  'The server restarted during translation. Select Retranslate.': 'Tác vụ bị gián đoạn khi máy chủ khởi động lại. Hãy chọn Dịch lại.',
  'Could not process the document. Check the server logs.': 'Không thể xử lý tài liệu. Kiểm tra log máy chủ.',
  'The translation was cut short by the output limit.': 'Bản dịch bị cắt do giới hạn đầu ra.',
  'The summary was cut short by the output limit.': 'Tóm tắt bị cắt do giới hạn đầu ra.',
  'The API returned no summary.': 'API không trả về nội dung tóm tắt.',
  'The translation API returned invalid JSON.': 'API trả về bản dịch sai định dạng JSON.',
  'The translation does not match the original text regions.': 'Bản dịch không khớp với các vùng văn bản gốc.',
  'Translation and OCR region counts differ.': 'Số vùng dịch không khớp số vùng OCR.',
  'A text region is too small for the translation.': 'Không thể đặt bản dịch vào một vùng chữ quá nhỏ.',
  'Invalid data key.': 'Khóa dữ liệu không hợp lệ.',
  'Invalid input. Please check the form.': 'Dữ liệu không hợp lệ. Hãy kiểm tra lại thông tin.',
  'Failed to fetch': 'Không thể kết nối đến máy chủ.',
  'Registration failed.': 'Đăng ký thất bại.',
  'Sign in failed.': 'Đăng nhập thất bại.',
  'Sign in required.': 'Vui lòng đăng nhập.',
  'Provide a name, valid email and password of at least 8 characters.': 'Hãy nhập tên, email hợp lệ và mật khẩu có ít nhất 8 ký tự.',
  'Administrator access required.': 'Cần quyền quản trị viên.',
  'Administrator moderation required.': 'Cần quản trị viên xét duyệt.',
  'User not found.': 'Không tìm thấy người dùng.',
  'Document not found.': 'Không tìm thấy tài liệu.',
  'File not found.': 'Không tìm thấy tệp.',
  'Resource not found.': 'Không tìm thấy tài nguyên.',
  'Resource request failed.': 'Không thể xử lý yêu cầu về tài nguyên.',
  'Only completed documents can be shared.': 'Chỉ có thể chia sẻ tài liệu đã dịch xong.',
  'Only public resources can be reported.': 'Chỉ có thể báo cáo tài nguyên công khai.',
  'Report reason is required.': 'Hãy nhập lý do báo cáo.',
  'Title and category are required.': 'Hãy nhập tiêu đề và danh mục.',
  'Only the owner can share this document.': 'Chỉ chủ sở hữu mới có thể chia sẻ tài liệu này.',
  'Only the owner can withdraw a resource.': 'Chỉ chủ sở hữu mới có thể thu hồi tài nguyên.',
  'The owner has withdrawn this resource.': 'Chủ sở hữu đã thu hồi tài nguyên này.',
}

const english = new Map(Object.entries(errors).map(([en, vi]) => [vi, en]))

export function translateError(message, language) {
  const value = typeof message === 'string' && !message.includes('[object Object]') ? message : 'Invalid input. Please check the form.'
  if (language === 'VI') return Object.hasOwn(errors, value) ? errors[value] : translate(value, language)
  const prefix = 'Dịch lại thất bại. Đã giữ bản dịch cũ. '
  if (value.startsWith(prefix)) {
    return 'Retranslation failed. The previous translation was kept. ' + translateError(value.slice(prefix.length), language)
  }
  return english.get(value) ?? value
    .replace(/^Dịch vụ (dịch|tóm tắt) báo lỗi HTTP (\d+)\.$/, (_, service, code) =>
      `The ${service === 'dịch' ? 'translation' : 'summary'} service returned HTTP ${code}.`)
    .replace(/^Không kết nối được dịch vụ (dịch|tóm tắt) (\(\w+\)\.)$/, (_, service, reason) =>
      `Could not connect to the ${service === 'dịch' ? 'translation' : 'summary'} service ${reason}`)
    .replace(/^Không tạo được bộ câu hỏi\. Máy chủ trả về phản hồi không hợp lệ \(HTTP (\d+)\)\. Hãy thử lại\.$/,
      'Could not generate questions. Invalid server response (HTTP $1). Please try again.')
    .replace(/^Không tìm thấy dữ liệu OCR '([^']+)'\. Cài ngôn ngữ này cho Tesseract .*$/,
      "OCR data for '$1' was not found. Install this language for Tesseract and check TESSDATA_PREFIX or the Tesseract path.")
}

export default function ErrorMessage({ message }) {
  const [language] = useLanguage()
  return translateError(message, language)
}
