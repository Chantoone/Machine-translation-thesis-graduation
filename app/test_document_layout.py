"""Regression checks for selectable-text PDFs with embedded images and tables."""

import unittest
from pathlib import Path

import pymupdf

from document_layout import render_regions
from engine import extract_page_regions


REPORT = Path(__file__).with_name("Nguyễn Thị Minh - Báo cáo công tác.pdf")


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
