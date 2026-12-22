"""Dịch qua tối đa 5 pivot, chọn bản dịch tốt nhất bằng COMET-QE."""
from functools import lru_cache
from math import isfinite
from threading import Lock

NLLB = "facebook/nllb-200-distilled-1.3B"
QE_MODEL = "Unbabel/wmt20-comet-qe-da"
# Thứ tự cũng dùng để phân xử khi bằng điểm.
_CODES = {
    "en": "eng_Latn", "de": "deu_Latn", "fr": "fra_Latn",
    "nl": "nld_Latn", "it": "ita_Latn", "es": "spa_Latn",
    "pt": "por_Latn", "ko": "kor_Hang", "vi": "vie_Latn",
}
_PIVOT_LANGUAGES = tuple(_CODES)
_CODES.update({"zh": "zho_Hans", "ja": "jpn_Jpan"})
_GROUPS = ({"en", "de", "nl"}, {"fr", "it", "es", "pt"})
_LOCK = Lock()


def _language(value):
    for short, code in _CODES.items():
        if value in (short, code):
            return short
    raise ValueError(f"Mã ngôn ngữ không hỗ trợ: {value!r}. Chọn trong {_CODES}")


def _quality(a, b):
    """Ước lượng tương đối cho hai mã khác nhau, không phải điểm COMET."""
    if {a, b} in ({"de", "nl"}, {"es", "pt"}):
        return 1.0
    if any(a in group and b in group for group in _GROUPS):
        return 0.8
    if all(lang not in ("ko", "vi") for lang in (a, b)):
        return 0.4
    return 0.1


def _pivots(src, tgt):
    def score(p):
        return round(0.3 * _quality(src, p) + 0.7 * _quality(p, tgt), 8)

    return sorted((p for p in _PIVOT_LANGUAGES if p not in (src, tgt)),
                  key=score, reverse=True)[:5]


def _resolve_device(device):
    if device not in ("auto", "cpu", "cuda", "mps"):
        raise ValueError("device phải là auto, cpu, cuda hoặc mps")
    if device == "cpu":
        return device
    import torch
    available = {"cuda": torch.cuda.is_available(), "mps": torch.backends.mps.is_available()}
    if device == "auto":
        return next((name for name, ok in available.items() if ok), "cpu")
    if not available[device]:
        raise RuntimeError(f"PyTorch không sử dụng được thiết bị {device}")
    return device


class _Models:
    def __init__(self, device):
        import torch
        from comet import download_model, load_from_checkpoint
        from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

        self.device = device
        self.qe = load_from_checkpoint(download_model(QE_MODEL))
        self.tokenizer = AutoTokenizer.from_pretrained(NLLB)
        self.model = AutoModelForSeq2SeqLM.from_pretrained(
            NLLB, torch_dtype=torch.float16 if device == "cuda" else torch.float32
        ).to(device).eval()

    def translate(self, text, src, tgt):
        import torch

        self.tokenizer.src_lang = _CODES[src]
        inputs = self.tokenizer(text, return_tensors="pt").to(self.device)
        if inputs.input_ids.shape[1] > self.model.config.max_position_embeddings:
            raise ValueError("Câu quá dài cho NLLB, hãy chia thành câu ngắn hơn.")
        with torch.inference_mode():
            ids = self.model.generate(
                **inputs, forced_bos_token_id=self.tokenizer.convert_tokens_to_ids(_CODES[tgt]),
                num_beams=4, max_new_tokens=512,
            )
        result = self.tokenizer.decode(ids[0], skip_special_tokens=True).strip()
        if not result:
            raise RuntimeError(f"NLLB trả về bản dịch trống cho {src} → {tgt}")
        return result

    def score(self, source, candidates):
        samples = [{"src": source, "mt": mt} for mt in candidates]
        return self.qe.predict(
            samples, batch_size=2, gpus=int(self.device != "cpu"),
            accelerator=self.device, num_workers=0, progress_bar=False,
        ).scores


@lru_cache(maxsize=1)
def _models(device):
    return _Models(device)


def translate_mpp(text: str, src_lang: str, tgt_lang: str, device: str = "auto") -> str:
    """Nhận mã NLLB hoặc mã ngắn. device: auto, cpu, mps hoặc cuda."""
    if not isinstance(text, str) or not text.strip():
        raise ValueError("Cần nhập câu dịch không rỗng")
    src, tgt = _language(src_lang), _language(tgt_lang)
    if src == tgt:
        raise ValueError("Ngôn ngữ nguồn và đích phải khác nhau")
    text = text.strip()
    # Tokenizer dùng chung có trạng thái src_lang thay đổi theo từng bước.
    with _LOCK:
        models = _models(_resolve_device(device))
        direct = models.translate(text, src, tgt)
        candidates = [direct]
        for pivot in _pivots(src, tgt):
            intermediate = models.translate(text, src, pivot)
            candidates.append(models.translate(intermediate, pivot, tgt))
        scores = models.score(text, candidates)

    if len(scores) != len(candidates) or not all(map(isfinite, scores)):
        raise RuntimeError("COMET-QE trả về điểm thiếu hoặc không hợp lệ")
    retained = [i for i in range(1, len(scores)) if scores[i] > scores[0]]
    top_three = sorted(retained, key=scores.__getitem__, reverse=True)[:3]
    return candidates[top_three[0]] if top_three else direct
