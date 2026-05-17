# StoryTime AI — Children's Story Generation Pipeline

A university deep learning project that transforms images into complete, safe, and engaging children's stories using six AI modules chained in an end-to-end pipeline.

---

## What It Does

Upload a single image and the pipeline runs automatically through six sequential steps:

| Step | Module | Model |
|------|--------|-------|
| 1 | Image Captioning | CNN-LSTM (ResNet50 encoder + LSTM decoder) |
| 2 | Caption to Story | TinyLlama-1.1B-Chat + LoRA adapter |
| 3 | Quiz Generation | Fine-tuned Flan-T5-base |
| 4 | Content Safety | Rule-based keyword scoring |
| 5 | Child-Friendly Adaptation | Flan-T5-small + sklearn tone classifier |
| 6 | Image Cartoonization | CycleGAN (TensorFlow SavedModel) |

Each module can also be used individually via the module pages.

---

## Tech Stack

**Frontend**
- React 19 + TypeScript
- Vite 7
- Tailwind CSS v4 + shadcn/ui
- Fonts: Fredoka (headings), Poppins (body)

**Backend**
- Python 3.11, Flask
- PyTorch, TensorFlow/Keras
- Hugging Face Transformers + PEFT (LoRA)
- scikit-learn, OpenCV

---

## AI Modules — Technical Details

### 1. Image Captioning — CNN-LSTM
- **Encoder**: ResNet50 (ImageNet weights, frozen) → 2048-dim feature vector
- **Decoder**: Custom LSTM (256 units) with embedding layer
- **Training data**: Flickr8k dataset
- **Decoding**: Beam search (k=3), max length 38 tokens
- **Vocabulary**: 8,831 words
- **Files**: `ImageCaptioningproject-CNN-LSTM-main/best_model.h5`, `vocab.pkl`

### 2. Caption to Story — TinyLlama + LoRA
- **Base model**: `TinyLlama/TinyLlama-1.1B-Chat-v1.0` (downloaded on first run, ~2.2 GB)
- **Fine-tuning**: LoRA adapter (r=16) trained on children's stories
- **Precision**: bfloat16 on CPU (~2.2 GB RAM)
- **Generation params**: max_new_tokens=600, temperature=0.75, top_p=0.92, repetition_penalty=1.2
- **Output**: 10, 15, or 20 lines (user-selectable)
- **Loading**: Background thread — Flask starts immediately; story endpoint returns 503 `{"error":"loading"}` until ready
- **Files**: `story_lora_adapter/adapter_model.safetensors`, `adapter_config.json`

### 3. Quiz Generation — Fine-tuned Flan-T5-base
- **Base model**: `google/flan-t5-base` fine-tuned on children's story Q&A pairs
- **Strategy**: 5 aspect-focused prompts (character / event / moral / place / action) → 5 unique MCQ questions per story
- **Decoding**: Beam search (4 beams), max 150 tokens per question
- **Output format**: `Question`, options `A–D`, `answer` letter
- **Files**: `quiz/model.safetensors`, `quiz/config.json`

### 4. Content Safety — Rule-based Keyword Scoring
- **Categories**: Violence/Weapons · Blood/Death · Scary/Disturbing · Adult Content
- **Scoring**: keyword hit ratio × 3 + 0.6 (if any hit), capped at 1.0
- **Threshold**: score ≥ 0.35 → UNSAFE
- **Output**: decision, safety percentage, flagged keywords, per-category breakdown

### 5. Child-Friendly Adaptation — Flan-T5-small + Tone Classifier
- **Tone classifier**: `tone_model.pkl` — scikit-learn Pipeline (TF-IDF + Logistic Regression), 4 classes: playful / calm / curious / friendly
- **Language model**: `google/flan-t5-small` for caption rewriting
- **Post-processing**: tone-matched prefix ("Yay!", "How lovely!", …) + word substitutions + excitement punctuation
- **Files**: `ImageCaptioningproject-CNN-LSTM-main/tone_model.pkl`

### 6. Image Cartoonization — CycleGAN
- **Architecture**: Generator G_AB — ReflectionPad → Conv(7,64) → 2× Downsample → 6 ResBlocks → 2× Upsample → Conv(7,3) → Tanh
- **Training**: Unpaired image translation: CelebA (real photos) → CartoonSet10k
- **I/O**: Input resized to 128×128 internally; output upscaled back to original resolution
- **Framework**: TensorFlow SavedModel
- **Fallback chain**: CycleGAN → CartoonNet U-Net (PyTorch) → OpenCV bilateral filter
- **Files**: `cartoon/G_AB/saved_model.pb`

---

## Project Structure

```
deep learning/
├── client/                          # React frontend (Vite)
│   └── src/
│       ├── pages/
│       │   └── Home.tsx             # Landing page with module grid
│       └── components/
│           ├── PipelinePage.tsx     # Full sequential pipeline orchestrator
│           ├── ModuleShowcase.tsx   # Wrapper for individual module pages
│           └── modules/
│               ├── CaptionModule.tsx
│               ├── StoryModule.tsx
│               ├── QuizModule.tsx
│               ├── SafetyModule.tsx
│               ├── AdaptModule.tsx
│               └── CartoonModule.tsx
├── server/
│   └── ml_api.py                    # Flask API — all 6 models loaded here
├── ImageCaptioningproject-CNN-LSTM-main/
│   ├── best_model.h5                # CNN-LSTM weights
│   ├── vocab.pkl                    # Caption vocabulary
│   ├── tone_model.pkl               # Tone classifier (sklearn)
│   └── toxicity_model.pth           # CartoonNet U-Net weights (fallback)
├── story_lora_adapter/              # TinyLlama LoRA adapter
│   ├── adapter_model.safetensors
│   └── adapter_config.json
├── quiz/                            # Fine-tuned Flan-T5-base
│   └── model.safetensors
├── cartoon/
│   └── G_AB/                        # CycleGAN TF SavedModel
├── vite.config.ts                   # Proxies /api/* → localhost:5000
└── package.json
```

---

## Setup & Installation

### Prerequisites
- Python 3.11
- Node.js 18+ and pnpm
- ~6 GB free RAM (all models loaded simultaneously)
- Internet connection on first run (downloads TinyLlama 2.2 GB from Hugging Face)

### 1. Install Python dependencies

```bash
pip install flask torch torchvision tensorflow pillow numpy \
            transformers peft joblib scikit-learn opencv-python \
            sentencepiece accelerate
```

### 2. Install frontend dependencies

```bash
pnpm install
```

---

## Running the Project

### Run everything together (recommended)

```bash
pnpm dev
```

Starts both the Vite dev server and the Flask ML API using `concurrently`.

- **Frontend**: http://localhost:3000
- **ML API**: http://localhost:5000

### Run separately

```bash
# Terminal 1 — ML API
python server/ml_api.py

# Terminal 2 — Frontend
pnpm dev:frontend
```

### Model weight files

The following files are excluded from this repository due to GitHub's file size limits. They are either downloaded automatically on first run or must be obtained separately:

| File | Size | Source |
|------|------|--------|
| `TinyLlama/TinyLlama-1.1B-Chat-v1.0` (base) | ~2.2 GB | Auto-downloaded from Hugging Face |
| `story_lora_adapter/adapter_model.safetensors` | ~48 MB | Trained locally / shared separately |
| `quiz/model.safetensors` | ~944 MB | Trained locally / shared separately |
| `ImageCaptioningproject-CNN-LSTM-main/best_model.h5` | ~65 MB | Trained locally / shared separately |
| `ImageCaptioningproject-CNN-LSTM-main/toxicity_model.pth` | — | Trained locally / shared separately |
| `cartoon/G_AB/variables/` | ~60 MB | Trained locally / shared separately |

### First-run note

The TinyLlama base model (~2.2 GB) downloads from Hugging Face on first startup in a background thread (~15–20 min depending on connection speed). All other modules are available immediately. On subsequent runs the model loads from local cache in ~2 minutes.

---

## API Reference

All endpoints are on `http://localhost:5000` and proxied through Vite at `/api/*`.

| Method | Endpoint | Input | Output |
|--------|----------|-------|--------|
| `GET` | `/api/health` | — | `{ status, story_model, story_loading, cartoon_model, cyclegan_model }` |
| `POST` | `/api/caption` | `multipart/form-data` (image) | `{ caption }` |
| `POST` | `/api/story` | `{ caption, num_lines }` | `{ lines[], story }` or `503 { error: "loading" }` |
| `POST` | `/api/quiz` | `{ story }` | `{ questions[] }` |
| `POST` | `/api/safety` | `{ text }` | `{ decision, safety_percent, flagged_keywords, categories }` |
| `POST` | `/api/adapt` | `{ text, age_group }` | `{ adapted, tone }` |
| `POST` | `/api/cartoon` | `multipart/form-data` (image) | `{ image (base64 PNG), method }` |

### Quiz question schema

```json
{
  "question": "Which of the following is TRUE?",
  "A": "Lily found a magic wand",
  "B": "Lily stayed at home",
  "C": "Tom went to the forest alone",
  "D": "The village was already magic",
  "answer": "A"
}
```

---

## Pipeline Flow

```
Image Upload
     │
     ▼
[1] Image Captioning         CNN-LSTM beam search                ~3 s
     │
     ▼
[2] Caption to Story         TinyLlama-1.1B + LoRA              ~1–3 min
     │
     ▼
[3] Quiz Generation          Fine-tuned Flan-T5-base (5 Qs)     ~20–30 s
     │
     ▼
[4] Content Safety           Rule-based keyword scoring          < 1 s
     │
     ▼
[5] Child-Friendly Adapt     Flan-T5-small + tone classifier     ~3 s
     │
     ▼
[6] Image Cartoonization     CycleGAN TF SavedModel              ~5 s
```

Each step waits for the previous one to complete before starting.

---

## Performance (CPU only)

| Module | Approx. time |
|--------|-------------|
| Image Captioning | 2–5 s |
| Story Generation (20 lines) | 1–3 min |
| Quiz Generation (5 questions) | 20–30 s |
| Content Safety | < 1 s |
| Child Adaptation | 2–5 s |
| Cartoonization | 3–8 s |

Story generation dominates total pipeline time because TinyLlama-1.1B runs on CPU in bfloat16.
