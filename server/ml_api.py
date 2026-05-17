"""
ML API – image captioning, content safety, child-friendly adaptation, cartoonization.

Models:
  - CNN-LSTM captioning    (best_model.h5  + vocab.pkl)
  - Cartoon stylization    (toxicity_model.pth = CartoonNet U-Net, mislabeled in notebook)
  - Tone + flan-t5 adapt   (tone_model.pkl + google/flan-t5-base)
  - Safety: rule-based keyword scoring (ToxicityLSTM weights were not saved)
"""

import base64
import io
import logging
import os
import pickle
import re
import threading
from pathlib import Path

import joblib
import numpy as np
import torch
import torch.nn as nn

os.environ["TF_CPP_MIN_LOG_LEVEL"] = "3"
os.environ["TF_ENABLE_ONEDNN_OPTS"] = "0"

from flask import Flask, jsonify, request
from PIL import Image

logging.basicConfig(level=logging.INFO, format="%(levelname)s  %(message)s")
log = logging.getLogger(__name__)

app = Flask(__name__)

ROOT = Path(__file__).parent.parent
ML = ROOT / "ImageCaptioningproject-CNN-LSTM-main"


# ═══════════════════════════════════════════════════════════════════════════════
# 1. IMAGE CAPTIONING  (ResNet50 + CNN-LSTM beam-search)
# ═══════════════════════════════════════════════════════════════════════════════
log.info("Loading captioning vocabulary …")
with open(ML / "vocab.pkl", "rb") as _f:
    _v = pickle.load(_f)

word_to_idx: dict = _v.get("word_to_index") or _v.get("word_to_idx")
idx_to_word: dict = {i: w for w, i in word_to_idx.items()}
CAPTION_MAXLEN = 38
VOCAB_SIZE = len(word_to_idx) + 1  # 8831

log.info("Loading ResNet50 …")
import tensorflow as tf
from tensorflow.keras.applications.resnet50 import ResNet50, preprocess_input
from tensorflow.keras.layers import Add, Dense, Dropout, Embedding, Input, LSTM
from tensorflow.keras.models import Model
from tensorflow.keras.preprocessing.image import img_to_array
from tensorflow.keras.preprocessing.sequence import pad_sequences

resnet = ResNet50(weights="imagenet", include_top=False, pooling="avg")
resnet.trainable = False

log.info("Building CNN-LSTM and loading weights …")
_i1 = Input(shape=(2048,), name="image_input")
_f1 = Dropout(0.4)(_i1)
_f2 = Dense(256, activation="relu")(_f1)
_i2 = Input(shape=(CAPTION_MAXLEN,), name="text_input")
_s1 = Embedding(VOCAB_SIZE, 256, mask_zero=True)(_i2)
_s2 = Dropout(0.4)(_s1)
_s3 = LSTM(256)(_s2)
_d1 = Add()([_f2, _s3])
_d2 = Dense(256, activation="relu")(_d1)
_out = Dense(VOCAB_SIZE, activation="softmax")(_d2)
caption_model = Model(inputs=[_i1, _i2], outputs=_out)
caption_model.load_weights(str(ML / "best_model.h5"))
log.info("Caption model ready.")


def extract_image_features(img_bytes: bytes) -> np.ndarray:
    img = Image.open(io.BytesIO(img_bytes)).convert("RGB").resize((224, 224))
    arr = preprocess_input(np.expand_dims(img_to_array(img), axis=0))
    return resnet.predict(arr, verbose=0)[0]


def beam_search_caption(feat: np.ndarray, k: int = 3) -> str:
    start = word_to_idx.get("startseq", 1)
    end = word_to_idx.get("endseq", 2)
    seqs = [[[start], 0.0]]

    for _ in range(CAPTION_MAXLEN):
        cands = []
        for seq, score in seqs:
            if seq[-1] == end:
                cands.append([seq, score])
                continue
            padded = pad_sequences([seq], maxlen=CAPTION_MAXLEN)
            preds = caption_model.predict([feat.reshape(1, 2048), padded], verbose=0)[0]
            for w in np.argsort(preds)[-k:]:
                penalty = 0.5 if int(w) in seq else 1.0
                cands.append([seq + [int(w)], score + np.log(preds[w] * penalty + 1e-10)])
        seqs = sorted(cands, key=lambda x: x[1] / max(len(x[0]), 1), reverse=True)[:k]
        if all(s[-1] == end for s, _ in seqs):
            break

    words = []
    for idx in seqs[0][0]:
        w = idx_to_word.get(idx)
        if w == "startseq":
            continue
        if w in (None, "endseq"):
            break
        words.append(w)
    return " ".join(words)


# ═══════════════════════════════════════════════════════════════════════════════
# 2. CONTENT SAFETY  (rule-based keyword scoring)
#    Note: toxicity_model.pth is the cartoon stylization model (U-Net),
#    not a toxicity LSTM — the LSTM weights were not saved in the notebook.
# ═══════════════════════════════════════════════════════════════════════════════
UNSAFE_KEYWORDS = {
    # violence
    "violence", "violent", "weapon", "gun", "rifle", "pistol", "shoot",
    "knife", "sword", "stab", "blood", "gore", "murder", "kill", "dead",
    "death", "die", "attack", "war", "bomb", "explosion", "terrorist",
    # disturbing
    "scary", "horror", "monster", "nightmare", "demon", "ghost", "corpse",
    "skull", "poison", "abuse", "torture", "victim", "crash", "accident",
    # adult
    "drug", "alcohol", "drunk", "gambling", "suicide", "self-harm",
}

CATEGORY_MAP = {
    "Violence / weapons": {"violence","violent","weapon","gun","rifle","pistol","shoot",
                            "knife","sword","stab","bomb","explosion","terrorist","attack","war"},
    "Blood / death":      {"blood","gore","murder","kill","dead","death","die","corpse","skull"},
    "Scary / disturbing": {"scary","horror","monster","nightmare","demon","ghost","poison",
                            "abuse","torture","victim","crash","accident"},
    "Adult content":      {"drug","alcohol","drunk","gambling","suicide","self-harm"},
}


def check_safety(text: str) -> dict:
    words = set(re.findall(r"\b\w+\b", text.lower()))
    hits = [w for w in words if w in UNSAFE_KEYWORDS]
    raw_ratio = len(hits) / max(len(words), 1)

    # boost score for direct hits
    score = min(raw_ratio * 3 + (0.6 if hits else 0.0), 1.0)
    decision = "SAFE" if score < 0.35 else "UNSAFE"
    safety_pct = round((1.0 - score) * 100, 1)

    categories = []
    for cat, kws in CATEGORY_MAP.items():
        flagged = [w for w in hits if w in kws]
        if flagged:
            categories.append(f"{cat}: ⚠ Detected ({', '.join(flagged)})")
        else:
            categories.append(f"{cat}: ✓ None detected")

    return {
        "decision": decision,
        "safety_percent": safety_pct,
        "final_score": round(score, 3),
        "rule_score": round(raw_ratio, 3),
        "model_score": None,
        "flagged_keywords": hits,
        "categories": categories,
    }


# ═══════════════════════════════════════════════════════════════════════════════
# 3. CARTOON STYLIZATION  (CartoonNet U-Net from toxicity_model.pth)
# ═══════════════════════════════════════════════════════════════════════════════

class _ResBlock(nn.Module):
    def __init__(self, ch: int):
        super().__init__()
        self.block = nn.Sequential(
            nn.Conv2d(ch, ch, 3, 1, 1),
            nn.InstanceNorm2d(ch, affine=False),
            nn.ReLU(True),
            nn.Conv2d(ch, ch, 3, 1, 1),
            nn.InstanceNorm2d(ch, affine=False),
        )

    def forward(self, x):
        return x + self.block(x)


class CartoonNet(nn.Module):
    def __init__(self):
        super().__init__()
        self.down = nn.Sequential(
            nn.Conv2d(3, 32, 3, 1, 1),           # [0]
            nn.InstanceNorm2d(32, affine=False),  # [1]
            nn.ReLU(True),                         # [2]
            nn.Conv2d(32, 64, 3, 2, 1),           # [3]  stride-2 downsample
            nn.InstanceNorm2d(64, affine=False),  # [4]
            nn.ReLU(True),                         # [5]
            nn.Conv2d(64, 128, 3, 2, 1),          # [6]  stride-2 downsample
            nn.InstanceNorm2d(128, affine=False), # [7]
            nn.ReLU(True),                         # [8]
        )
        self.res = nn.Sequential(*[_ResBlock(128) for _ in range(4)])
        self.up = nn.Sequential(
            nn.ConvTranspose2d(128, 64, 3, 2, 1, 1),  # [0]  stride-2 upsample
            nn.InstanceNorm2d(64, affine=False),        # [1]
            nn.ReLU(True),                               # [2]
            nn.ConvTranspose2d(64, 32, 3, 2, 1, 1),    # [3]  stride-2 upsample
            nn.InstanceNorm2d(32, affine=False),         # [4]
            nn.ReLU(True),                               # [5]
            nn.ConvTranspose2d(32, 3, 3, 1, 1),         # [6]  no upsample
            nn.Tanh(),                                    # [7]
        )

    def forward(self, x):
        return self.up(self.res(self.down(x)))


log.info("Loading cartoon stylization model …")
cartoon_net = CartoonNet()
try:
    cartoon_net.load_state_dict(
        torch.load(ML / "toxicity_model.pth", map_location="cpu")
    )
    cartoon_net.eval()
    log.info("Cartoon model loaded.")
    _cartoon_ok = True
except Exception as exc:
    log.warning(f"Cartoon model failed to load ({exc}); cartoonization will use OpenCV fallback.")
    _cartoon_ok = False


def cartoonize_neural(img_bytes: bytes, size: int = 512) -> bytes:
    img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
    w, h = img.size
    # resize keeping aspect ratio
    scale = size / max(w, h)
    nw, nh = int(w * scale), int(h * scale)
    # align to multiple of 4 (required by stride-2 layers)
    nw, nh = (nw // 4) * 4, (nh // 4) * 4
    img = img.resize((nw, nh), Image.LANCZOS)

    t = torch.tensor(np.array(img, dtype=np.float32) / 127.5 - 1.0)
    t = t.permute(2, 0, 1).unsqueeze(0)  # (1, 3, H, W)

    with torch.no_grad():
        out = cartoon_net(t)

    out_np = ((out.squeeze(0).permute(1, 2, 0).numpy() + 1.0) * 127.5).clip(0, 255).astype(np.uint8)
    out_img = Image.fromarray(out_np).resize((w, h), Image.LANCZOS)

    buf = io.BytesIO()
    out_img.save(buf, format="PNG")
    return buf.getvalue()


def cartoonize_opencv(img_bytes: bytes) -> bytes:
    """Classical CV cartoon effect used as fallback."""
    import cv2
    arr = np.frombuffer(img_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    gray_blur = cv2.medianBlur(gray, 7)
    edges = cv2.adaptiveThreshold(
        gray_blur, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY, 9, 9
    )
    color = cv2.bilateralFilter(img, 9, 250, 250)
    cartoon = cv2.bitwise_and(color, color, mask=edges)
    _, buf = cv2.imencode(".png", cartoon)
    return buf.tobytes()


# ═══════════════════════════════════════════════════════════════════════════════
# 3b. CYCLEGAN COMIC STYLIZATION  (TF SavedModel – cartoon/G_AB/)
#     Trained: CelebA (real photos) → CartoonSet10k (cartoon faces)
#     Architecture: ReflectionPad → Conv(7,64) → Downsample×2 →
#                   ResBlocks×6 → Upsample×2 → Conv(7,3) → tanh
#     Input/output: 128×128, float32, range [-1, 1]
# ═══════════════════════════════════════════════════════════════════════════════
_CYCLEGAN_DIR = ROOT / "cartoon" / "G_AB"

log.info("Loading CycleGAN cartoon model …")
_cyclegan_ok = False
_cyclegan_infer = None
_cyclegan_in_key = None
_cyclegan_out_key = None

try:
    _cgan_raw = tf.saved_model.load(str(_CYCLEGAN_DIR))
    _cyclegan_infer = _cgan_raw.signatures["serving_default"]
    _cyclegan_in_key = list(_cyclegan_infer.structured_input_signature[1].keys())[0]
    _cyclegan_out_key = list(_cyclegan_infer.structured_outputs.keys())[0]
    _cyclegan_ok = True
    log.info(f"CycleGAN ready (input='{_cyclegan_in_key}', output='{_cyclegan_out_key}').")
except Exception as _cgan_exc:
    log.warning(f"CycleGAN failed to load ({_cgan_exc}); cartoon will use CartoonNet/OpenCV fallback.")


def cartoonize_cyclegan(img_bytes: bytes) -> bytes:
    """CycleGAN real-photo → comic style, output resized to original dimensions."""
    img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
    orig_w, orig_h = img.size
    arr = np.array(img.resize((128, 128), Image.LANCZOS), dtype=np.float32) / 127.5 - 1.0
    out_dict = _cyclegan_infer(**{_cyclegan_in_key: tf.constant(arr[np.newaxis])})
    out = out_dict[_cyclegan_out_key].numpy()[0]  # (128, 128, 3), [-1, 1]
    out_rgb = np.clip((out + 1.0) * 127.5, 0, 255).astype(np.uint8)
    out_img = Image.fromarray(out_rgb).resize((orig_w, orig_h), Image.LANCZOS)
    buf = io.BytesIO()
    out_img.save(buf, format="PNG")
    return buf.getvalue()


# ═══════════════════════════════════════════════════════════════════════════════
# 4. CHILD-FRIENDLY ADAPTATION  (tone classifier + flan-t5)
# ═══════════════════════════════════════════════════════════════════════════════
log.info("Loading tone classifier …")
tone_model = joblib.load(ML / "tone_model.pkl")

log.info("Loading flan-t5 model …")
from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

_T5 = "google/flan-t5-small"  # fully cached; upgrade to flan-t5-base once download completes
t5_tok = AutoTokenizer.from_pretrained(_T5)
t5_mod = AutoModelForSeq2SeqLM.from_pretrained(_T5)


# ═══════════════════════════════════════════════════════════════════════════════
# 5. QUIZ GENERATION  (fine-tuned flan-t5-base from quiz/)
# ═══════════════════════════════════════════════════════════════════════════════
QUIZ = ROOT / "quiz"

log.info("Loading quiz model (fine-tuned T5) …")
quiz_tok = AutoTokenizer.from_pretrained(str(QUIZ))
quiz_mod = AutoModelForSeq2SeqLM.from_pretrained(str(QUIZ))
quiz_mod.eval()

# ═══════════════════════════════════════════════════════════════════════════════
# 6. STORY GENERATION  (TinyLlama-1.1B-Chat + LoRA from story_lora_adapter/)
#    Loaded in a background thread so Flask starts immediately.
#    /api/story returns 503 {"error":"loading"} while model warms up (~2-4 min).
# ═══════════════════════════════════════════════════════════════════════════════
from peft import PeftModel
from transformers import AutoModelForCausalLM

STORY_ADAPTER = ROOT / "story_lora_adapter"
_STORY_BASE = "TinyLlama/TinyLlama-1.1B-Chat-v1.0"

_story_ok = False
_story_loading = True   # True while background thread is still working
_story_error: str = ""
story_tok = None
story_model = None


def _load_story_model():
    global story_tok, story_model, _story_ok, _story_loading, _story_error
    try:
        log.info("Story: loading tokenizer …")
        tok = AutoTokenizer.from_pretrained(str(STORY_ADAPTER), trust_remote_code=True)
        if tok.pad_token is None:
            tok.pad_token = tok.eos_token

        log.info("Story: loading TinyLlama-1.1B base model (this takes 2–4 min) …")
        base = AutoModelForCausalLM.from_pretrained(
            _STORY_BASE, dtype=torch.bfloat16, device_map="cpu",
            low_cpu_mem_usage=True, trust_remote_code=True,
        )

        log.info("Story: attaching LoRA adapter …")
        model = PeftModel.from_pretrained(base, str(STORY_ADAPTER))
        model.eval()

        story_tok = tok
        story_model = model
        _story_ok = True
        log.info("Story model ready.")
    except Exception as exc:
        _story_error = str(exc)
        log.error(f"Story model failed to load: {exc}")
    finally:
        _story_loading = False


_story_thread = threading.Thread(target=_load_story_model, daemon=True)
_story_thread.start()

log.info("All models ready. API listening on :5000")

_AGE_MAP = {"3-5": 4, "6-8": 7, "9-12": 10}


def _call_quiz_model(input_text: str) -> str:
    inputs = quiz_tok(input_text, return_tensors="pt", max_length=512, truncation=True)
    with torch.no_grad():
        outputs = quiz_mod.generate(
            **inputs,
            max_new_tokens=150,
            num_beams=4,
            early_stopping=True,
            no_repeat_ngram_size=3,
        )
    return quiz_tok.decode(outputs[0], skip_special_tokens=True).strip()


def _parse_one_question(raw: str) -> dict | None:
    """Parse the model's compact output format:
    Question: <text>Options:A <text>.B <text>.C <text>.D <text>.Answer:<letter>
    """
    q_match = re.search(r"Question:\s*(.+?)(?=Options:|Answer:|$)", raw, re.DOTALL)
    if not q_match:
        return None
    q: dict = {"question": q_match.group(1).strip()}

    opts_match = re.search(r"Options:\s*(.+?)(?=Answer:|$)", raw, re.DOTALL)
    if opts_match:
        opts_str = opts_match.group(1).strip()
        # Options run together: "A text.B text.C text.D text."
        # Split at the boundary between a sentence-ending punctuation and the next option letter+space
        parts = re.split(r"(?<=[.!?])\s*(?=[ABCD]\s)", opts_str)
        for part in parts:
            m = re.match(r"([ABCD])\s+(.*)", part.strip())
            if m:
                q[m.group(1)] = m.group(2).strip().rstrip(".")

    ans_match = re.search(r"Answer:\s*([ABCD])", raw)
    if ans_match:
        q["answer"] = ans_match.group(1).upper()

    if "question" in q and "answer" in q and any(k in q for k in "ABCD"):
        return q
    return None


_QUIZ_ASPECTS = ["character", "event", "moral", "place", "action"]


def generate_quiz_questions(story: str, n: int = 5) -> list:
    """Generate n quiz questions using different aspect prompts for variety."""
    questions = []
    seen_options: set = set()
    for aspect in _QUIZ_ASPECTS[:n]:
        prompt = (
            f"Generate a multiple choice quiz question about the {aspect} "
            f"for this children story: " + story
        )
        raw = _call_quiz_model(prompt)
        q = _parse_one_question(raw)
        if not q:
            continue
        # Deduplicate by the set of option texts (same question with different answers is still a different Q)
        opts_key = frozenset(q.get(k, "") for k in "ABCD")
        if opts_key not in seen_options:
            seen_options.add(opts_key)
            questions.append(q)
    return questions


_ADAPT_PREFIXES = {
    "playful":  ["Yay! ", "So much fun! ", "Wow! ", "Wheee! "],
    "calm":     ["How lovely! ", "How peaceful! ", "So beautiful! ", "How serene! "],
    "curious":  ["Oh, look! ", "How interesting! ", "What a sight! ", "Can you see? "],
    "friendly": ["How wonderful! ", "How nice! ", "How sweet! ", "How great! "],
}

_CHILD_WORDS = [
    (r"\byoung boy\b", "little boy"), (r"\byoung girl\b", "little girl"),
    (r"\bman\b", "grown-up"), (r"\bwoman\b", "grown-up"),
    (r"\bwalking\b", "going on a little adventure"),
    (r"\bstanding\b", "looking around happily"),
    (r"\blooking at\b", "exploring"),
    (r"\bcanine\b", "doggy"), (r"\bfeline\b", "kitty"),
]


def smart_adapt(text: str, age_group: str = "3-5") -> dict:
    import random
    tone = tone_model.predict([text])[0]

    # Apply child-friendly word substitutions to the original caption
    result = text.strip()
    for pattern, replacement in _CHILD_WORDS:
        result = re.sub(pattern, replacement, result, flags=re.IGNORECASE)

    # Let the model try to rephrase it
    prompt = f"Make this caption fun and exciting for children: {result}"
    inp = t5_tok(prompt, return_tensors="pt", truncation=True, max_length=256)
    out = t5_mod.generate(**inp, max_new_tokens=50, num_beams=4, length_penalty=1.2)
    model_out = t5_tok.decode(out[0], skip_special_tokens=True).strip()

    # Use model output only if it's meaningfully different and not garbled
    if (model_out and len(model_out) >= 8
            and model_out.lower() != text.lower()
            and len(model_out.split()) >= 3):
        result = model_out

    # Capitalize first letter
    result = result[0].upper() + result[1:] if result else result

    # Replace boring period with excitement
    if result.endswith("."):
        result = result[:-1] + "!"
    elif not result.endswith(("!", "?")):
        result += "!"

    # Prepend a tone-matched child-friendly opener
    prefix = random.choice(_ADAPT_PREFIXES.get(tone, _ADAPT_PREFIXES["friendly"]))
    result = prefix + result

    return {"adapted": result, "tone": tone}


def generate_story_llm(caption: str, num_lines: int = 20) -> str:
    prompt = f"### Caption:\n{caption}\n\n### Children's Story (exactly {num_lines} lines):\n"
    inputs = story_tok(prompt, return_tensors="pt", truncation=True, max_length=256)
    with torch.no_grad():
        outputs = story_model.generate(
            **inputs,
            max_new_tokens=600,
            do_sample=True,
            temperature=0.75,
            top_p=0.92,
            repetition_penalty=1.2,
            eos_token_id=story_tok.eos_token_id,
            pad_token_id=story_tok.pad_token_id,
        )
    new_ids = outputs[0][inputs["input_ids"].shape[-1]:]
    raw = story_tok.decode(new_ids, skip_special_tokens=True).strip()
    lines = [ln.strip() for ln in raw.split("\n") if ln.strip()][:num_lines]
    pad = "And they lived happily ever after, full of joy and wonder."
    while len(lines) < num_lines:
        lines.append(pad)
    return lines


# ═══════════════════════════════════════════════════════════════════════════════
# Routes
# ═══════════════════════════════════════════════════════════════════════════════

@app.after_request
def _cors(resp):
    resp.headers["Access-Control-Allow-Origin"] = "*"
    resp.headers["Access-Control-Allow-Headers"] = "Content-Type"
    resp.headers["Access-Control-Allow-Methods"] = "GET,POST,OPTIONS"
    return resp


@app.route("/api/health")
def health():
    return jsonify({
        "status": "ok",
        "cartoon_model": _cartoon_ok,
        "cyclegan_model": _cyclegan_ok,
        "story_model": _story_ok,
        "story_loading": _story_loading,
    })


@app.route("/api/caption", methods=["POST", "OPTIONS"])
def caption():
    if request.method == "OPTIONS":
        return "", 204
    if "image" not in request.files:
        return jsonify({"error": "No image file"}), 400
    try:
        feat = extract_image_features(request.files["image"].read())
        return jsonify({"caption": beam_search_caption(feat)})
    except Exception as exc:
        log.exception("Caption error")
        return jsonify({"error": str(exc)}), 500


@app.route("/api/safety", methods=["POST", "OPTIONS"])
def safety():
    if request.method == "OPTIONS":
        return "", 204
    data = request.get_json(silent=True) or {}
    text = data.get("text", "").strip()
    if not text:
        return jsonify({"error": "No text provided"}), 400
    try:
        return jsonify(check_safety(text))
    except Exception as exc:
        log.exception("Safety error")
        return jsonify({"error": str(exc)}), 500


@app.route("/api/cartoon", methods=["POST", "OPTIONS"])
def cartoon():
    if request.method == "OPTIONS":
        return "", 204
    if "image" not in request.files:
        return jsonify({"error": "No image file"}), 400
    try:
        img_bytes = request.files["image"].read()
        if _cyclegan_ok:
            result_bytes = cartoonize_cyclegan(img_bytes)
            method = "cyclegan"
        elif _cartoon_ok:
            result_bytes = cartoonize_neural(img_bytes)
            method = "cartoonnet"
        else:
            result_bytes = cartoonize_opencv(img_bytes)
            method = "opencv"
        b64 = base64.b64encode(result_bytes).decode()
        return jsonify({"image": f"data:image/png;base64,{b64}", "method": method})
    except Exception as exc:
        log.exception("Cartoon error")
        return jsonify({"error": str(exc)}), 500


@app.route("/api/adapt", methods=["POST", "OPTIONS"])
def adapt():
    if request.method == "OPTIONS":
        return "", 204
    data = request.get_json(silent=True) or {}
    text = data.get("text", "").strip()
    age_group = data.get("age_group", "3-5")
    if not text:
        return jsonify({"error": "No text provided"}), 400
    try:
        return jsonify(smart_adapt(text, age_group))
    except Exception as exc:
        log.exception("Adapt error")
        return jsonify({"error": str(exc)}), 500


@app.route("/api/quiz", methods=["POST", "OPTIONS"])
def quiz():
    if request.method == "OPTIONS":
        return "", 204
    data = request.get_json(silent=True) or {}
    story = data.get("story", "").strip()
    if not story:
        return jsonify({"error": "No story provided"}), 400
    try:
        questions = generate_quiz_questions(story)
        return jsonify({"questions": questions, "raw": ""})
    except Exception as exc:
        log.exception("Quiz error")
        return jsonify({"error": str(exc)}), 500


@app.route("/api/story", methods=["POST", "OPTIONS"])
def story():
    if request.method == "OPTIONS":
        return "", 204
    if _story_loading:
        return jsonify({"error": "loading", "message": "Story model is warming up — please retry in 30 s"}), 503
    if not _story_ok:
        return jsonify({"error": _story_error or "Story model failed to load"}), 503
    data = request.get_json(silent=True) or {}
    caption = data.get("caption", "").strip()
    num_lines = min(max(int(data.get("num_lines", 20)), 5), 30)
    if not caption:
        return jsonify({"error": "No caption provided"}), 400
    try:
        lines = generate_story_llm(caption, num_lines)
        return jsonify({"lines": lines, "story": "\n".join(lines)})
    except Exception as exc:
        log.exception("Story error")
        return jsonify({"error": str(exc)}), 500


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False, use_reloader=False)
