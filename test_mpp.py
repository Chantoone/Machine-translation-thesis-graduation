import unittest
from unittest.mock import Mock, patch
import mpp


class TestMPP(unittest.TestCase):
    def test_qwen_translation(self):
        models = mpp._Models.__new__(mpp._Models)
        models.model = Mock()
        complete = models.model.create_completion
        choice = {"text": " Xin chào! ", "finish_reason": "stop"}
        complete.return_value = {"choices": [choice]}
        self.assertEqual(models.translate("Hello!", "en", "vi"), "Xin chào!")
        prompt = complete.call_args.args[0]
        self.assertIn("from English to Vietnamese", prompt)
        self.assertIn("Hello!", prompt)
        self.assertEqual(set(mpp._LANGUAGE_NAMES), set(mpp._CODES))

        choice["finish_reason"] = "length"
        with self.assertRaises(ValueError):
            models.translate("Hello!", "en", "vi")
        choice.update(text=" ", finish_reason="stop")
        with self.assertRaises(RuntimeError):
            models.translate("Hello!", "en", "vi")

    def test_directions(self):
        for src in mpp._CODES:
            for tgt in mpp._CODES:
                if src != tgt:
                    pivots = mpp._pivots(src, tgt)
                    self.assertEqual(len(set(pivots)), 5)
                    self.assertFalse({src, tgt}.intersection(pivots))
        self.assertEqual(mpp._pivots("de", "es")[0], "pt")
        self.assertEqual(mpp._pivots("es", "de")[0], "nl")

    @patch("mpp._models")
    def test_selection(self, load):
        models = load.return_value
        models.translate.side_effect = lambda text, src, tgt: text + "/" + tgt
        for scores, expected in [
            ([5, 5, 4, 3, 2, 1], "Hi/vi"),
            ([5, 6, 4, 3, 2, 1], "Hi/de/vi"),
            ([5, 6, 7, 3, 2, 1], "Hi/nl/vi"),
            ([0, 1, 2, 3, 4, 5], "Hi/es/vi"),
        ]:
            models.score.return_value = scores
            self.assertEqual(mpp.translate_mpp("Hi", "eng_Latn", "vie_Latn", "cpu"), expected)
            source, candidates = models.score.call_args.args
            self.assertEqual(source, "Hi")
            self.assertEqual(len(candidates), 6)
        models.score.return_value = [float("nan")] * 6
        with self.assertRaises(RuntimeError):
            mpp.translate_mpp("Hi", "en", "vi", "cpu")

    def test_invalid_inputs(self):
        for args in [("", "en", "vi"), ("Hi", "en", "eng_Latn"),
                     ("Hi", "xx", "vi"), ("Hi", "en", "vi", "gpu")]:
            with self.assertRaises(ValueError):
                mpp.translate_mpp(*args)
