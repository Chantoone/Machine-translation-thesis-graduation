"""Legacy Gradio interface. The FastAPI app lives in api.py."""

import html
from urllib.parse import quote
import gradio as gr
import pytesseract
from engine import *

def preview(path: Path) -> str:
    # Serve PDFs as ordinary files: large CJK font subsets exceed browser data-URL limits.
    if path.resolve().parent != PREVIEW_DIR:
        with tempfile.NamedTemporaryFile(suffix=path.suffix, dir=PREVIEW_DIR,
                                         delete=False) as file:
            with path.open("rb") as source:
                shutil.copyfileobj(source, file)
            path = Path(file.name)
    url = "/gradio_api/file=" + quote(str(path.resolve()), safe="/")
    return (f'<iframe src="{html.escape(url, quote=True)}" '
            'style="width:100%;height:70vh;border:1px solid #ddd" '
            'title="Xem tài liệu"></iframe>')


def process(file_path: str | None, source_label: str, target_label: str, progress=gr.Progress()):
    if not file_path:
        raise gr.Error("Hãy chọn một file PDF, PNG hoặc JPG.")
    path = Path(file_path)
    if path.suffix.lower() not in {".pdf", ".png", ".jpg", ".jpeg"}:
        raise gr.Error("Chỉ hỗ trợ PDF, PNG và JPG.")
    if path.stat().st_size > MAX_BYTES:
        raise gr.Error("File vượt quá giới hạn 10 MB.")
    ocr_code, source = SOURCE_LANGUAGES[source_label]
    target = TARGET_LANGUAGES[target_label]
    if source == target:
        raise gr.Error("Ngôn ngữ nguồn và đích phải khác nhau.")
    try:
        started = time.monotonic()
        progress(0, desc="Đang đọc tài liệu")
        yield (preview(path), gr.update(value="Đang tạo tóm tắt…", visible=True),
               TRANSLATION_LOADING, gr.update(value=None, visible=False))
        progress(0.1, desc="Đang OCR và tóm tắt tài liệu")
        content = path.read_bytes()
        model = os.getenv("CLAUDE_MODEL", "claude-sonnet-4-6")
        base_url = os.getenv("CLAUDE_BASE_URL", "")
        key = os.getenv("CLAUDE_API_KEY", "")
        if not key:
            raise ValueError("Cần đặt CLAUDE_API_KEY trong app/.env trước khi chạy dịch.")
        token = PROGRESS.set(progress)
        try:
            summary = cached_summary(content, path.suffix.lower(), ocr_code, source, target,
                                     model, base_url, key)
        finally:
            PROGRESS.reset(token)
        progress(0.5, desc="Đang dịch tài liệu")
        with ThreadPoolExecutor(max_workers=1) as executor:
            document = executor.submit(cached_document, content, path.suffix.lower(),
                                       ocr_code, source, target, model, base_url, key)
            chunk_size = max(1, (len(summary) + 79) // 80)
            for end in range(chunk_size, len(summary) + chunk_size, chunk_size):
                yield gr.skip(), summary[:end], gr.skip(), gr.skip()
                if not document.done():
                    time.sleep(0.05)
            data = document.result()
        progress(0.9, desc="Đang chuẩn bị bản xem trước")
        with tempfile.NamedTemporaryFile(suffix=".pdf", prefix="translation_",
                                         dir=PREVIEW_DIR, delete=False) as file:
            file.write(data)
            translated_path = Path(file.name)
        progress(1, desc="Hoàn tất")
        LOGGER.info("Document completed: %.2fs", time.monotonic() - started)
        yield (gr.skip(), gr.skip(), preview(translated_path),
               gr.update(value=str(translated_path), visible=True))
    except (ValueError, OSError, pytesseract.TesseractError, RuntimeError) as exc:
        LOGGER.exception("Document translation failed")
        raise gr.Error(str(exc)) from exc


with gr.Blocks(title="OCR và dịch tài liệu", delete_cache=(3600, 3600)) as demo:
    gr.Markdown("# OCR và dịch tài liệu\nTải một PDF hoặc ảnh lên, rồi chọn ngôn ngữ nguồn và đích.")
    with gr.Row():
        file_input = gr.File(label="Tài liệu", file_types=[".pdf", ".png", ".jpg", ".jpeg"],
                             type="filepath", scale=2, height=76)
        source_input = gr.Dropdown(list(SOURCE_LANGUAGES), value="English",
                                   label="Ngôn ngữ nguồn / OCR", scale=1)
        target_input = gr.Dropdown(list(TARGET_LANGUAGES), value="Tiếng Việt",
                                   label="Ngôn ngữ đích", scale=1)
    run_button = gr.Button("OCR và dịch", variant="primary")
    summary_output = gr.Textbox(label="Tóm tắt nội dung file", lines=5,
                                interactive=False, visible=False)
    progress_display = gr.HTML('<div style="height: 32px"></div>', show_label=False, container=False)
    show_original = gr.Checkbox(label="Hiện tài liệu gốc để đối chiếu", value=False)
    with gr.Row():
        with gr.Column(visible=False) as original_column:
            gr.Markdown("### Tài liệu gốc")
            original_preview = gr.HTML()
        with gr.Column():
            gr.Markdown("### Bản dịch theo bố cục")
            translated_preview = gr.HTML()
    pdf_output = gr.File(label="Tải bản dịch PDF", visible=False)
    show_original.change(lambda visible: gr.update(visible=visible), show_original,
                         original_column, show_progress="hidden")
    for input_component in (file_input, source_input, target_input):
        input_component.change(lambda: gr.update(value=None, visible=False),
                               outputs=pdf_output, show_progress="hidden")
    for input_component in (file_input, source_input, target_input):
        input_component.change(lambda: gr.update(value="", visible=False),
                               outputs=summary_output, show_progress="hidden")
    run_button.click(process, [file_input, source_input, target_input],
                     [original_preview, summary_output, translated_preview, pdf_output],
                     show_progress_on=progress_display)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    demo.queue().launch(css=TRANSLATION_CSS, allowed_paths=[str(PREVIEW_DIR)],
                        show_error=True)
