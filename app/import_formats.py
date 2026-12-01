"""Convert text, Word and PowerPoint inputs to a readable PDF for the OCR engine.

These conversions preserve document order, headings, tables, images and slide
placement where available. Exact Office pagination and fonts require an Office
renderer and are outside this lightweight demo.
"""

import html
import io
import re
from pathlib import Path

import pymupdf
from docx import Document
from docx.oxml.ns import qn
from pptx import Presentation
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from PIL import Image as PILImage


FONT_NAME = "Helvetica"
FONT_PATH = None
for candidate in ("C:/Windows/Fonts/arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
    if not Path(candidate).is_file():
        continue
    try:
        pdfmetrics.registerFont(TTFont("StudySpaceUnicode", candidate))
        FONT_NAME = "StudySpaceUnicode"
        FONT_PATH = candidate
        break
    except (OSError, ValueError):
        pass


def _styles():
    return {
        "body": ParagraphStyle("body", fontName=FONT_NAME, fontSize=10, leading=15, spaceAfter=9, alignment=TA_LEFT),
        "heading": ParagraphStyle("heading", fontName=FONT_NAME, fontSize=16, leading=22, spaceBefore=15, spaceAfter=9),
    }


def _word_image(blob):
    with PILImage.open(io.BytesIO(blob)) as image:
        width, height = image.size
    ratio = min(1, 480 / width, 500 / height)
    return Image(io.BytesIO(blob), width=width * ratio, height=height * ratio)


def _docx_pdf(data):
    doc = Document(io.BytesIO(data))
    styles = _styles()
    story = []
    for block in doc.iter_inner_content():
        if hasattr(block, "runs"):
            text = block.text.strip()
            if text:
                style = styles["heading"] if block.style.name.lower().startswith("heading") else styles["body"]
                story.append(Paragraph(html.escape(text).replace("\n", "<br/>"), style))
            for run in block.runs:
                for blip in run._element.xpath(".//a:blip"):
                    embed = blip.get(qn("r:embed"))
                    part = block.part.related_parts.get(embed)
                    if part:
                        try:
                            story.append(_word_image(part.blob))
                            story.append(Spacer(1, 9))
                        except (OSError, ValueError):
                            pass
        else:
            rows = []
            for row in block.rows:
                rows.append([Paragraph(html.escape(cell.text).replace("\n", "<br/>"), styles["body"]) for cell in row.cells])
            if rows:
                table = Table(rows, repeatRows=1, hAlign="LEFT")
                table.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), .4, colors.HexColor("#d8d8dc")), ("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 7), ("RIGHTPADDING", (0, 0), (-1, -1), 7)]))
                story.extend([table, Spacer(1, 12)])
    if not story:
        raise ValueError("Không tìm thấy nội dung trong file Word.")
    output = io.BytesIO()
    SimpleDocTemplate(output, pagesize=(595, 842), rightMargin=50, leftMargin=50, topMargin=48, bottomMargin=48).build(story)
    return output.getvalue()


def _txt_pdf(data):
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise ValueError("File TXT phải dùng mã hóa UTF-8.") from exc
    if not text.strip():
        raise ValueError("File TXT không có nội dung.")
    styles = _styles()
    story = [Paragraph(html.escape(line).replace(" ", "&nbsp;"), styles["body"]) if line.strip() else Spacer(1, 9) for line in text.splitlines()]
    output = io.BytesIO()
    SimpleDocTemplate(output, pagesize=(595, 842), rightMargin=50, leftMargin=50, topMargin=48, bottomMargin=48).build(story)
    return output.getvalue()


def _pptx_pdf(data):
    presentation = Presentation(io.BytesIO(data))
    if not presentation.slides:
        raise ValueError("PowerPoint không có slide.")
    output = pymupdf.open()
    scale = 72 / 914400
    width = presentation.slide_width * scale
    height = presentation.slide_height * scale
    for slide in presentation.slides:
        page = output.new_page(width=width, height=height)
        if FONT_PATH:
            page.insert_font(fontname="studyspace", fontfile=FONT_PATH)
        for shape in slide.shapes:
            rect = pymupdf.Rect(shape.left * scale, shape.top * scale, (shape.left + shape.width) * scale, (shape.top + shape.height) * scale)
            if shape.shape_type == 13:
                try:
                    page.insert_image(rect, stream=shape.image.blob, keep_proportion=True)
                except (ValueError, RuntimeError):
                    pass
            if shape.has_text_frame and shape.text.strip():
                text = re.sub(r"\n{3,}", "\n\n", shape.text.strip())
                font_size = 13
                for paragraph in shape.text_frame.paragraphs:
                    if paragraph.runs and paragraph.runs[0].font.size:
                        font_size = max(8, min(30, paragraph.runs[0].font.size.pt))
                        break
                while font_size >= 7:
                    remaining = page.insert_textbox(rect, text, fontsize=font_size,
                                                    fontname="studyspace" if FONT_PATH else "helv",
                                                    color=(.1, .1, .1))
                    if remaining >= 0:
                        break
                    font_size -= 1
    result = output.tobytes(garbage=4, deflate=True)
    output.close()
    return result


def convert_to_pdf(data: bytes, suffix: str) -> bytes:
    if suffix == ".txt":
        result = _txt_pdf(data)
    elif suffix == ".docx":
        result = _docx_pdf(data)
    elif suffix == ".pptx":
        result = _pptx_pdf(data)
    else:
        raise ValueError("Định dạng chuyển đổi không được hỗ trợ.")
    with pymupdf.open(stream=result, filetype="pdf") as doc:
        if len(doc) > 10:
            raise ValueError("Tài liệu sau chuyển đổi vượt quá 10 trang.")
    return result
