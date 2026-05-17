import { useState, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft, Upload, Loader2, CheckCircle, XCircle, Clock,
  ChevronDown, ChevronUp, Zap,
} from "lucide-react";
import { toast } from "sonner";

// ── Types ─────────────────────────────────────────────────────────────────────

type StepId = "caption" | "safety" | "story" | "adapt" | "cartoon" | "quiz";
type StepStatus = "idle" | "running" | "done" | "error";

interface SafetyData {
  decision: "SAFE" | "UNSAFE";
  safety_percent: number;
  flagged_keywords: string[];
  categories: string[];
}
interface AdaptData { adapted: string; tone: string }
interface QuizQ {
  question: string;
  A?: string; B?: string; C?: string; D?: string;
  answer: string;
  explanation?: string;
}
interface PipelineData {
  caption?: string;
  safety?: SafetyData;
  story?: string[];
  adapt?: AdaptData;
  cartoon?: string;
  quiz?: QuizQ[];
}

// ── Static config ─────────────────────────────────────────────────────────────

const STEPS: { id: StepId; title: string; icon: string; tagline: string; color: string }[] = [
  { id: "caption", title: "Image Captioning",          icon: "📸", tagline: "CNN-LSTM beam search",          color: "amber"   },
  { id: "story",   title: "Caption to Story",          icon: "📖", tagline: "TinyLlama + LoRA · ~1–3 min",  color: "rose"    },
  { id: "quiz",    title: "Quiz Generation",           icon: "💡", tagline: "Fine-tuned Flan-T5-base",       color: "emerald" },
  { id: "safety",  title: "Content Safety",            icon: "🛡️", tagline: "Rule-based keyword scoring",    color: "green"   },
  { id: "adapt",   title: "Child-Friendly Adaptation", icon: "✨", tagline: "Flan-T5 + tone classifier",     color: "purple"  },
  { id: "cartoon", title: "Image Cartoonization",      icon: "🎨", tagline: "CycleGAN photo → comic",        color: "blue"    },
];

const C: Record<string, { border: string; bg: string; icon: string; badge: string }> = {
  amber:   { border: "border-amber-200",   bg: "bg-amber-50",   icon: "bg-amber-400",   badge: "bg-amber-100 text-amber-700"   },
  green:   { border: "border-green-200",   bg: "bg-green-50",   icon: "bg-green-400",   badge: "bg-green-100 text-green-700"   },
  rose:    { border: "border-rose-200",    bg: "bg-rose-50",    icon: "bg-rose-400",    badge: "bg-rose-100 text-rose-700"     },
  purple:  { border: "border-purple-200",  bg: "bg-purple-50",  icon: "bg-purple-400",  badge: "bg-purple-100 text-purple-700" },
  blue:    { border: "border-blue-200",    bg: "bg-blue-50",    icon: "bg-blue-400",    badge: "bg-blue-100 text-blue-700"     },
  emerald: { border: "border-emerald-200", bg: "bg-emerald-50", icon: "bg-emerald-400", badge: "bg-emerald-100 text-emerald-700" },
};

const TONE_BADGE: Record<string, string> = {
  playful:  "bg-pink-100 text-pink-700",
  calm:     "bg-blue-100 text-blue-700",
  curious:  "bg-amber-100 text-amber-700",
  friendly: "bg-green-100 text-green-700",
};

const IDLE_STATUSES: Record<StepId, StepStatus> = {
  caption: "idle", safety: "idle", story: "idle",
  adapt: "idle", cartoon: "idle", quiz: "idle",
};

// ── Component ─────────────────────────────────────────────────────────────────

export default function PipelinePage({ onBack }: { onBack: () => void }) {
  const [imageFile, setImageFile]     = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [statuses, setStatuses]       = useState<Record<StepId, StepStatus>>(IDLE_STATUSES);
  const [pipeData, setPipeData]       = useState<PipelineData>({});
  const [storyExpanded, setStoryExpanded] = useState(false);
  const [quizIdx, setQuizIdx]     = useState(0);
  const [quizPick, setQuizPick]   = useState<string | null>(null);
  const [quizCorrect, setQuizCorrect] = useState<boolean | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const setStatus = (id: StepId, s: StepStatus) =>
    setStatuses(prev => ({ ...prev, [id]: s }));

  const setResult = <K extends keyof PipelineData>(k: K, v: PipelineData[K]) =>
    setPipeData(prev => ({ ...prev, [k]: v }));

  // ── Step runners ─────────────────────────────────────────────────────────

  const runCaption = async (file: File): Promise<string | null> => {
    setStatus("caption", "running");
    try {
      const form = new FormData();
      form.append("image", file);
      const res = await fetch("/api/caption", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error ?? "Server error");
      setResult("caption", json.caption);
      setStatus("caption", "done");
      return json.caption as string;
    } catch (e: any) {
      setStatus("caption", "error");
      toast.error(`Captioning failed: ${e.message}`);
      return null;
    }
  };

  const runSafety = async (caption: string) => {
    setStatus("safety", "running");
    try {
      const res = await fetch("/api/safety", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: caption }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error);
      setResult("safety", json);
      setStatus("safety", "done");
    } catch {
      setStatus("safety", "error");
    }
  };

  const runStory = async (caption: string): Promise<string[] | null> => {
    setStatus("story", "running");
    // Retry loop — model may still be warming up in the background thread
    for (let attempt = 0; attempt < 40; attempt++) {
      try {
        const res = await fetch("/api/story", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ caption, num_lines: 20 }),
        });
        const json = await res.json();
        if (res.status === 503 && json.error === "loading") {
          // Model still warming up — wait 30 s and retry
          await new Promise(r => setTimeout(r, 30000));
          continue;
        }
        if (!res.ok || json.error) throw new Error(json.error ?? "Server error");
        setResult("story", json.lines);
        setStatus("story", "done");
        return json.lines as string[];
      } catch (e: any) {
        if (e.message !== "loading") {
          setStatus("story", "error");
          return null;
        }
      }
    }
    setStatus("story", "error");
    return null;
  };

  const runAdapt = async (caption: string) => {
    setStatus("adapt", "running");
    try {
      const res = await fetch("/api/adapt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: caption, age_group: "6-8" }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error);
      setResult("adapt", json);
      setStatus("adapt", "done");
    } catch {
      setStatus("adapt", "error");
    }
  };

  const runCartoon = async (file: File) => {
    setStatus("cartoon", "running");
    try {
      const form = new FormData();
      form.append("image", file);
      const res = await fetch("/api/cartoon", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error);
      setResult("cartoon", json.image);
      setStatus("cartoon", "done");
    } catch {
      setStatus("cartoon", "error");
    }
  };

  const runQuiz = async (storyText: string) => {
    setStatus("quiz", "running");
    try {
      const res = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ story: storyText }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error);
      setResult("quiz", json.questions);
      setStatus("quiz", "done");
    } catch {
      setStatus("quiz", "error");
    }
  };

  // ── Pipeline orchestrator ─────────────────────────────────────────────────
  // Dependency graph:
  //   caption → safety, story, adapt, cartoon (parallel)
  //   story   → quiz

  const runPipeline = async (file: File) => {
    setPipeData({});
    setStatuses(IDLE_STATUSES);
    setStoryExpanded(false);
    setQuizIdx(0);
    setQuizPick(null);
    setQuizCorrect(null);

    // Fully sequential — each step waits for the previous
    const caption = await runCaption(file);
    if (!caption) return;

    const storyLines = await runStory(caption);

    if (storyLines) await runQuiz(storyLines.join("\n"));

    await runSafety(caption);

    await runAdapt(caption);

    await runCartoon(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file");
      return;
    }
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = ev => setImagePreview(ev.target?.result as string);
    reader.readAsDataURL(file);
    runPipeline(file);
  };

  const handleReset = () => {
    setImageFile(null);
    setImagePreview(null);
    setPipeData({});
    setStatuses(IDLE_STATUSES);
    setStoryExpanded(false);
    setQuizIdx(0);
    setQuizPick(null);
    setQuizCorrect(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // ── Helpers ───────────────────────────────────────────────────────────────

  const isRunning = Object.values(statuses).some(s => s === "running");
  const allSettled = imageFile !== null &&
    Object.values(statuses).every(s => s === "done" || s === "error") &&
    statuses.caption !== "idle";

  const StatusIcon = ({ status }: { status: StepStatus }) => {
    if (status === "running") return <Loader2 className="w-5 h-5 animate-spin text-foreground/40" />;
    if (status === "done")    return <CheckCircle className="w-5 h-5 text-green-500" />;
    if (status === "error")   return <XCircle className="w-5 h-5 text-red-500" />;
    return <Clock className="w-5 h-5 text-foreground/25" />;
  };

  // ── Result renderers ──────────────────────────────────────────────────────

  const renderResult = (id: StepId) => {
    if (statuses[id] === "error") {
      return <p className="font-poppins text-xs text-red-500 mt-3">Step failed — check server logs.</p>;
    }
    if (statuses[id] !== "done") return null;

    switch (id) {
      case "caption":
        return (
          <p className="font-poppins text-sm text-foreground/80 mt-3 italic leading-relaxed">
            "{pipeData.caption}"
          </p>
        );

      case "safety": {
        const s = pipeData.safety;
        if (!s) return null;
        const safe = s.decision === "SAFE";
        return (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className={`px-3 py-1 rounded-full text-xs font-bold font-poppins ${safe ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
              {safe ? "✓ SAFE" : "✗ UNSAFE"}
            </span>
            <span className="font-poppins text-xs text-foreground/60">
              Safety score: {s.safety_percent}%
            </span>
            {s.flagged_keywords.length > 0 && (
              <span className="font-poppins text-xs text-red-500">
                Flagged: {s.flagged_keywords.join(", ")}
              </span>
            )}
          </div>
        );
      }

      case "story": {
        const lines = pipeData.story;
        if (!lines) return null;
        const shown = storyExpanded ? lines : lines.slice(0, 3);
        return (
          <div className="mt-3">
            <ol className="space-y-1.5">
              {shown.map((line, i) => (
                <li key={i} className="flex gap-2">
                  <span className="font-poppins text-xs text-rose-300 shrink-0 w-4 text-right mt-0.5">{i + 1}.</span>
                  <p className="font-poppins text-xs text-foreground/80 leading-relaxed">{line}</p>
                </li>
              ))}
            </ol>
            {lines.length > 3 && (
              <button
                onClick={() => setStoryExpanded(e => !e)}
                className="mt-2 flex items-center gap-1 font-poppins text-xs text-rose-500 hover:text-rose-700 transition-colors"
              >
                {storyExpanded
                  ? <><ChevronUp className="w-3 h-3" /> Show less</>
                  : <><ChevronDown className="w-3 h-3" /> Show all {lines.length} lines</>}
              </button>
            )}
          </div>
        );
      }

      case "adapt": {
        const a = pipeData.adapt;
        if (!a) return null;
        return (
          <div className="mt-3 space-y-2">
            <div className="flex items-center gap-2">
              <span className="font-poppins text-xs text-foreground/50">Detected tone:</span>
              <span className={`px-2 py-0.5 rounded-full text-xs font-bold font-poppins ${TONE_BADGE[a.tone] ?? "bg-gray-100 text-gray-700"}`}>
                {a.tone}
              </span>
            </div>
            <p className="font-poppins text-sm text-foreground/80 italic leading-relaxed">"{a.adapted}"</p>
          </div>
        );
      }

      case "cartoon":
        if (!pipeData.cartoon) return null;
        return (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <p className="font-poppins text-xs text-foreground/50 mb-1">Original</p>
              <img src={imagePreview!} alt="Original" className="w-full h-28 object-cover rounded-lg shadow-sm" />
            </div>
            <div>
              <p className="font-poppins text-xs text-foreground/50 mb-1">CycleGAN</p>
              <img src={pipeData.cartoon} alt="Cartoon" className="w-full h-28 object-cover rounded-lg shadow-sm" />
            </div>
          </div>
        );

      case "quiz": {
        const qs = pipeData.quiz;
        if (!qs || qs.length === 0) return (
          <p className="font-poppins text-xs text-foreground/50 mt-3">No questions could be parsed.</p>
        );
        const q = qs[quizIdx];
        const opts = (["A", "B", "C", "D"] as const).filter(l => q[l]);
        const total = qs.length;

        const handlePick = (letter: string) => {
          if (quizCorrect === true) return;
          setQuizPick(letter);
          const correct = letter === q.answer;
          setQuizCorrect(correct);
          if (!correct) {
            setTimeout(() => { setQuizPick(null); setQuizCorrect(null); }, 900);
          }
        };

        const goTo = (idx: number) => {
          setQuizIdx(idx);
          setQuizPick(null);
          setQuizCorrect(null);
        };

        return (
          <div className="mt-3 space-y-2">
            {/* Header */}
            <div className="flex items-center justify-between">
              <p className="font-poppins text-xs text-foreground/50">{total} question{total !== 1 ? "s" : ""} generated</p>
              <p className="font-poppins text-xs font-bold text-foreground/40">{quizIdx + 1} / {total}</p>
            </div>

            {/* Question card */}
            <div className="p-3 bg-white rounded-lg border border-emerald-200 space-y-2">
              <p className="font-poppins text-xs font-bold text-foreground leading-snug">{q.question}</p>

              <div className="space-y-1.5">
                {opts.map(l => {
                  let cls = "w-full text-left font-poppins text-xs px-3 py-1.5 rounded-lg border-2 transition-all duration-150 ";
                  if (quizPick === l) {
                    cls += quizCorrect
                      ? "bg-green-100 border-green-400 text-green-700 font-bold"
                      : "bg-red-100 border-red-400 text-red-600";
                  } else {
                    cls += quizCorrect === true && l === q.answer
                      ? "bg-green-50 border-green-300 text-green-700 font-bold"
                      : "bg-gray-50 border-gray-200 text-foreground/70 hover:border-emerald-300 hover:bg-emerald-50 cursor-pointer";
                  }
                  return (
                    <button key={l} className={cls} onClick={() => handlePick(l)} disabled={quizCorrect === true}>
                      <span className="font-bold mr-1.5">{l})</span>{q[l]}
                    </button>
                  );
                })}
              </div>

              {quizPick && quizCorrect === true && (
                <p className="font-poppins text-xs text-green-600 font-bold">✓ Correct!</p>
              )}
              {quizPick && quizCorrect === false && (
                <p className="font-poppins text-xs text-red-500">✗ Wrong — try again!</p>
              )}
            </div>

            {/* Navigation */}
            <div className="flex gap-2">
              <button
                onClick={() => goTo(quizIdx - 1)}
                disabled={quizIdx === 0}
                className="flex-1 font-poppins text-xs px-3 py-1.5 rounded-lg border-2 border-gray-200 text-foreground/50 hover:bg-gray-50 disabled:opacity-30 transition-colors"
              >
                ← Previous
              </button>
              <button
                onClick={() => goTo(quizIdx + 1)}
                disabled={quizIdx >= total - 1}
                className="flex-1 font-poppins text-xs px-3 py-1.5 rounded-lg border-2 border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-30 font-bold transition-colors"
              >
                Next →
              </button>
            </div>
          </div>
        );
      }
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-amber-50/30 to-background">

      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-amber-100 shadow-sm">
        <div className="container py-4 flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={onBack} className="hover:bg-amber-100">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="font-fredoka font-bold text-xl text-foreground flex items-center gap-2">
              <Zap className="w-5 h-5 text-amber-500" />
              Full AI Pipeline
            </h1>
            <p className="text-xs text-muted-foreground font-poppins">
              Upload an image — all 6 modules run automatically
            </p>
          </div>
          {imageFile && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleReset}
              disabled={isRunning}
              className="ml-auto border-amber-300 hover:bg-amber-50 font-poppins"
            >
              New Image
            </Button>
          )}
        </div>
      </header>

      <main className="container py-12 max-w-3xl">

        {/* ── Upload zone ── */}
        {!imageFile ? (
          <Card className="border-2 border-dashed border-amber-300 bg-gradient-to-br from-amber-50 to-orange-50 p-16 text-center hover:border-amber-500 transition-colors mb-8">
            <label className="cursor-pointer block">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="space-y-5">
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-amber-400 to-orange-400 mx-auto flex items-center justify-center shadow-lg">
                  <Upload className="w-12 h-12 text-white" />
                </div>
                <div>
                  <p className="font-fredoka font-bold text-2xl text-foreground mb-2">
                    Drop your image here
                  </p>
                  <p className="font-poppins text-foreground/60 mb-4">
                    or click to browse · all 6 AI modules run automatically
                  </p>
                </div>
                {/* Pipeline preview */}
                <div className="flex items-center justify-center gap-1 flex-wrap">
                  {STEPS.map((s, i) => (
                    <span key={s.id} className="font-poppins text-xs text-foreground/50 flex items-center gap-1">
                      {i > 0 && <span className="text-foreground/25">→</span>}
                      <span>{s.icon}</span>
                      <span>{s.title}</span>
                    </span>
                  ))}
                </div>
              </div>
            </label>
          </Card>
        ) : (
          /* ── Image preview strip ── */
          <div className="flex items-center gap-4 mb-8 p-4 bg-white border-2 border-amber-200 rounded-xl shadow-sm">
            <img
              src={imagePreview!}
              alt="Uploaded"
              className="w-16 h-16 object-cover rounded-lg border-2 border-amber-200 shrink-0"
            />
            <div className="flex-1 min-w-0">
              <p className="font-fredoka font-bold text-foreground truncate">{imageFile.name}</p>
              <p className="font-poppins text-xs text-foreground/60">
                {isRunning ? "Pipeline running…" : allSettled ? "All steps complete!" : "Starting…"}
              </p>
            </div>
            {isRunning
              ? <Loader2 className="w-5 h-5 text-amber-500 animate-spin shrink-0" />
              : allSettled
              ? <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
              : null}
          </div>
        )}

        {/* ── Pipeline steps ── */}
        {imageFile && (
          <div className="space-y-4">
            {STEPS.map((step, idx) => {
              const status   = statuses[step.id];
              const colors   = C[step.color];
              const isIdle   = status === "idle";
              const isActive = status === "running";
              const isDone   = status === "done";

              return (
                <Card
                  key={step.id}
                  className={`p-5 border-2 transition-all duration-500 ${
                    isIdle   ? "border-gray-200 bg-gray-50 opacity-50" :
                    isActive ? `${colors.border} ${colors.bg} shadow-md scale-[1.01]` :
                    isDone   ? `${colors.border} ${colors.bg}` :
                               "border-red-200 bg-red-50"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    {/* Icon circle */}
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl shrink-0 shadow-sm ${isIdle ? "bg-gray-200" : colors.icon}`}>
                      {step.icon}
                    </div>

                    {/* Title + tagline + result */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="font-poppins text-[10px] font-bold text-foreground/35 uppercase tracking-wide">
                          Step {idx + 1}
                        </span>
                        <span className={`text-[10px] font-poppins px-2 py-0.5 rounded-full ${colors.badge}`}>
                          {step.id === "story" && isActive
                            ? "Loading model / generating…"
                            : step.tagline}
                        </span>
                      </div>
                      <h3 className="font-fredoka font-bold text-lg text-foreground leading-tight">
                        {step.title}
                      </h3>
                      {renderResult(step.id)}
                    </div>

                    {/* Status icon */}
                    <div className="shrink-0 mt-1">
                      <StatusIcon status={status} />
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {/* ── Completion banner ── */}
        {allSettled && (
          <Card className="mt-8 p-8 bg-gradient-to-r from-amber-50 via-orange-50 to-rose-50 border-2 border-amber-300 text-center space-y-4">
            <p className="text-5xl">🎉</p>
            <div>
              <h3 className="font-fredoka font-bold text-2xl text-foreground mb-1">Pipeline Complete!</h3>
              <p className="font-poppins text-sm text-foreground/70">
                All AI modules processed your image successfully.
              </p>
            </div>
            <Button
              onClick={handleReset}
              className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-fredoka font-bold px-8"
            >
              Try Another Image
            </Button>
          </Card>
        )}

      </main>
    </div>
  );
}
