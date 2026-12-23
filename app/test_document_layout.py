"""Regression checks for selectable-text PDFs with embedded images and tables."""

import unittest
from unittest.mock import patch
from pathlib import Path

import pymupdf

from document_layout import Region, render_regions
from engine import extract_page_regions


REPORT = Path(__file__).with_name("Nguyễn Thị Minh - Báo cáo công tác.pdf")


class TextBoxFitTests(unittest.TestCase):
    def render(self, source_box, blocker=None):
        document = pymupdf.open()
        page = document.new_page(width=220, height=120)
        region = Region(pymupdf.Rect(source_box), "source", [pymupdf.Rect(source_box)],
                        12, (0, 0, 0), (1, 1, 1), 100)
        regions = [region]
        translations = ["one two three four five six"]
        if blocker:
            regions.append(Region(pymupdf.Rect(blocker), "other", [pymupdf.Rect(blocker)],
                                  12, (0, 0, 0), (1, 1, 1), 100))
            translations.append("other")
        render_regions(page, regions, translations)
        spans = [span for block in page.get_text("dict")["blocks"] if block["type"] == 0
                 for line in block["lines"] for span in line["spans"]]
        document.close()
        return spans

    def test_white_text_preserves_dark_pdf_background(self):
        with pymupdf.open() as document:
            page = document.new_page(width=220, height=100)
            page.draw_rect(page.rect, fill=(0.08, 0.18, 0.27))
            page.insert_text((20, 50), "Original heading", color=(1, 1, 1))
            regions = extract_page_regions(page, "eng")
            render_regions(page, regions, ["Tiêu đề"])
            self.assertNotIn("Original", page.get_text())
            self.assertIn("Tiêu đề", page.get_text())
            pixels = page.get_pixmap()
            self.assertEqual(pixels.pixel(90, 45), pixels.pixel(10, 45))
            self.assertTrue(any(min(pixels.pixel(x, y)) > 200
                                for x in range(20, 60) for y in range(38, 54)))

    def test_unplaceable_translation_raises_error(self):
        with pymupdf.open() as document:
            page = document.new_page(width=220, height=120)
            region = Region(pymupdf.Rect(20, 20, 70, 38), 'source',
                            [pymupdf.Rect(20, 20, 70, 38)], 12, (0, 0, 0), (1, 1, 1), 100)
            with patch.object(pymupdf.Page, 'insert_htmlbox', return_value=(-1, 0)):
                with self.assertRaisesRegex(ValueError, 'vùng chữ quá nhỏ'):
                    render_regions(page, [region], ['Bản dịch tiếng Việt'])

    def test_vietnamese_diacritics_survive_rendering(self):
        with pymupdf.open() as document:
            page = document.new_page(width=400, height=160)
            box = pymupdf.Rect(20, 20, 380, 120)
            region = Region(box, 'Neural networks', [box], 12, (0, 0, 0), (1, 1, 1), 100)
            text = 'Mạng nơ-ron: Khái niệm cơ bản'
            render_regions(page, [region], [text])
            self.assertIn(text, page.get_text())

    def test_wraps_inside_original_box_when_it_fits(self):
        spans = self.render((20, 20, 110, 65))
        self.assertGreater(len(spans), 1)
        self.assertLessEqual(max(span["bbox"][2] for span in spans), 110)
        self.assertAlmostEqual(spans[0]["size"], 13.2, places=1)

    def test_expands_right_before_shrinking(self):
        spans = self.render((20, 20, 70, 38))
        self.assertGreater(max(span["bbox"][2] for span in spans), 70)
        self.assertAlmostEqual(spans[0]["size"], 13.2, places=1)

    def test_shrinks_when_another_box_blocks_expansion(self):
        spans = self.render((20, 20, 70, 38), (95, 20, 150, 38))
        self.assertLess(max(span["bbox"][2] for span in spans), 95)
        self.assertLess(spans[0]["size"], 13.2)


class ReportLayoutTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not REPORT.exists():
            raise unittest.SkipTest("Sample report PDF is not available")

    def test_embedded_logo_does_not_force_page_ocr(self):
        with pymupdf.open(REPORT) as document:
            page = document[0]
            self.assertTrue(page.get_images())
            regions = extract_page_regions(page, "vie+eng")
            self.assertEqual(sum(r.text == "Đạt yêu cầu" for r in regions), 4)
            self.assertTrue(any("trao đổi kiến" in r.text for r in regions))

    def test_translation_stays_on_source_lines(self):
        with pymupdf.open(REPORT) as document:
            page = document[0]
            regions = extract_page_regions(page, "vie+eng")
            translations = ["Requirements met" if r.text == "Đạt yêu cầu" else r.text
                            for r in regions]
            render_regions(page, regions, translations)
            self.assertNotIn("Đạt yêu cầu", page.get_text())
            self.assertEqual(page.get_text().count("Requirements met"), 4)


if __name__ == "__main__":
    unittest.main()
