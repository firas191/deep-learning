import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, CheckCircle, XCircle, RotateCcw, BookOpen, Sparkles } from "lucide-react";
import { toast } from "sonner";

interface ApiQuestion {
  question: string;
  A?: string;
  B?: string;
  C?: string;
  D?: string;
  answer: string;
  explanation?: string;
}

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

const SAMPLE_STORY = `Once upon a time, in a cozy little village, there lived a brave young girl named Lily. She loved exploring the magical forest near her home. One day, she discovered a tiny dragon sleeping under a mushroom. The dragon was afraid of thunder, so Lily promised to protect it. Together, they became the best of friends and went on many wonderful adventures in the enchanted forest.`;

function convertQuestion(q: ApiQuestion): QuizQuestion | null {
  const letters = ["A", "B", "C", "D"] as const;
  const options = letters.map((l) => q[l]).filter((o): o is string => !!o);
  if (options.length < 2) return null;
  const correctLetter = q.answer?.trim().toUpperCase();
  const rawIdx = letters.indexOf(correctLetter as (typeof letters)[number]);
  if (rawIdx === -1) return null;
  return {
    question: q.question,
    options,
    correctIndex: Math.min(rawIdx, options.length - 1),
    explanation: q.explanation,
  };
}

type Phase = "input" | "quiz" | "results";

export default function QuizModule() {
  const [story, setStory] = useState("");
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [phase, setPhase] = useState<Phase>("input");
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<(number | null)[]>([]);

  const handleGenerate = async () => {
    const text = story.trim();
    if (!text) {
      toast.error("Please enter a story first");
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ story: text }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error ?? "Server error");
      const parsed: QuizQuestion[] = (data.questions as ApiQuestion[])
        .map(convertQuestion)
        .filter((q): q is QuizQuestion => q !== null);
      if (parsed.length === 0) throw new Error("No valid questions generated — try a longer story");
      setQuestions(parsed);
      setSelectedAnswers(new Array(parsed.length).fill(null));
      setCurrentQuestion(0);
      setPhase("quiz");
      toast.success(`Generated ${parsed.length} questions!`);
    } catch (err: any) {
      toast.error(err.message ?? "Failed to generate quiz");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectAnswer = (idx: number) => {
    if (selectedAnswers[currentQuestion] !== null) return;
    const next = [...selectedAnswers];
    next[currentQuestion] = idx;
    setSelectedAnswers(next);
  };

  const handleNext = () => {
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
    } else {
      setPhase("results");
      toast.success("Quiz completed!");
    }
  };

  const handleReset = () => {
    setPhase("input");
    setQuestions([]);
    setSelectedAnswers([]);
    setCurrentQuestion(0);
  };

  const handleRetake = () => {
    setSelectedAnswers(new Array(questions.length).fill(null));
    setCurrentQuestion(0);
    setPhase("quiz");
  };

  const score = selectedAnswers.filter((a, i) => a === questions[i]?.correctIndex).length;
  const pct = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;

  // ── RESULTS ──────────────────────────────────────────────────────────────────
  if (phase === "results") {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <Card className="p-12 bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-200 text-center space-y-6">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-green-400 to-emerald-400 mx-auto flex items-center justify-center">
            <CheckCircle className="w-12 h-12 text-white" />
          </div>
          <div>
            <h3 className="font-fredoka font-bold text-3xl text-foreground mb-2">Quiz Complete!</h3>
            <p className="font-poppins text-foreground/70">Great job exploring the story</p>
          </div>
          <div className="bg-white rounded-lg p-8 border-2 border-green-200">
            <p className="font-poppins text-sm text-foreground/60 mb-2">Your Score</p>
            <p className="font-fredoka font-bold text-5xl text-green-600">{pct}%</p>
            <p className="font-poppins text-foreground/70 mt-2">{score} out of {questions.length} correct</p>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: "Questions", value: questions.length, icon: "❓" },
              { label: "Correct", value: score, icon: "✅" },
              { label: "Accuracy", value: `${pct}%`, icon: "🎯" },
            ].map((s, i) => (
              <div key={i} className="bg-gradient-to-br from-green-100 to-emerald-100 rounded-lg p-4 border border-green-200">
                <p className="text-2xl mb-2">{s.icon}</p>
                <p className="font-fredoka font-bold text-lg text-foreground">{s.value}</p>
                <p className="font-poppins text-xs text-foreground/60">{s.label}</p>
              </div>
            ))}
          </div>
          <div className="flex gap-4">
            <Button onClick={handleRetake} className="flex-1 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-fredoka font-bold">
              <RotateCcw className="w-4 h-4 mr-2" />
              Retake Quiz
            </Button>
            <Button onClick={handleReset} variant="outline" className="flex-1 border-green-300 text-foreground hover:bg-green-100">
              <BookOpen className="w-4 h-4 mr-2" />
              New Story
            </Button>
          </div>
        </Card>

        <div className="space-y-4">
          <h3 className="font-fredoka font-bold text-xl text-foreground">Answer Review</h3>
          {questions.map((q, qi) => {
            const selected = selectedAnswers[qi];
            const wasCorrect = selected === q.correctIndex;
            return (
              <Card key={qi} className={`p-5 border-2 ${wasCorrect ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}`}>
                <div className="flex items-start gap-3 mb-3">
                  {wasCorrect
                    ? <CheckCircle className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
                    : <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />}
                  <p className="font-fredoka font-bold text-foreground">{q.question}</p>
                </div>
                {selected !== null && selected !== q.correctIndex && (
                  <p className="font-poppins text-sm text-red-600 ml-8 mb-1">
                    Your answer: {q.options[selected]}
                  </p>
                )}
                <p className="font-poppins text-sm text-green-700 ml-8 mb-1">
                  Correct: {q.options[q.correctIndex]}
                </p>
                {q.explanation && (
                  <p className="font-poppins text-xs text-foreground/60 ml-8 mt-2 italic">{q.explanation}</p>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  // ── QUIZ ─────────────────────────────────────────────────────────────────────
  if (phase === "quiz") {
    const q = questions[currentQuestion];
    const selected = selectedAnswers[currentQuestion];
    const answered = selected !== null;

    return (
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">
          <div className="flex justify-between items-center mb-3">
            <p className="font-fredoka font-bold text-foreground">
              Question {currentQuestion + 1} of {questions.length}
            </p>
            <p className="font-poppins text-sm text-foreground/60">
              {Math.round(((currentQuestion + 1) / questions.length) * 100)}%
            </p>
          </div>
          <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-green-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${((currentQuestion + 1) / questions.length) * 100}%` }}
            />
          </div>
        </div>

        <Card className="p-8 bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-200 space-y-6">
          <h3 className="font-fredoka font-bold text-2xl text-foreground">{q.question}</h3>
          <div className="space-y-3">
            {q.options.map((opt, idx) => {
              let cls = "border-green-200 bg-white hover:bg-green-50 cursor-pointer";
              if (answered) {
                if (idx === q.correctIndex) cls = "border-green-400 bg-green-100 cursor-default";
                else if (idx === selected) cls = "border-red-400 bg-red-100 cursor-default";
                else cls = "border-gray-200 bg-white opacity-50 cursor-default";
              }
              return (
                <div
                  key={idx}
                  onClick={() => handleSelectAnswer(idx)}
                  className={`p-4 rounded-lg border-2 transition-all ${cls}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full border-2 border-current flex items-center justify-center text-xs font-bold font-poppins shrink-0">
                      {["A", "B", "C", "D"][idx]}
                    </span>
                    <span className="font-poppins text-foreground flex-1">{opt}</span>
                    {answered && idx === q.correctIndex && <CheckCircle className="w-5 h-5 text-green-600 shrink-0" />}
                    {answered && idx === selected && idx !== q.correctIndex && <XCircle className="w-5 h-5 text-red-600 shrink-0" />}
                  </div>
                </div>
              );
            })}
          </div>

          {answered && q.explanation && (
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="font-poppins text-sm text-blue-700">
                <span className="font-bold">Explanation: </span>{q.explanation}
              </p>
            </div>
          )}
        </Card>

        <div className="flex gap-4 mt-8">
          <Button
            onClick={() => setCurrentQuestion(Math.max(0, currentQuestion - 1))}
            disabled={currentQuestion === 0}
            variant="outline"
            className="flex-1 border-green-300 text-foreground hover:bg-green-100 disabled:opacity-50"
          >
            Previous
          </Button>
          <Button
            onClick={handleNext}
            disabled={!answered}
            className="flex-1 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-fredoka font-bold disabled:opacity-50"
          >
            {currentQuestion === questions.length - 1 ? "Finish" : "Next"}
          </Button>
        </div>

        <div className="mt-4 flex justify-center">
          <Button variant="ghost" size="sm" onClick={handleReset} className="text-foreground/50 hover:text-foreground text-xs">
            <RotateCcw className="w-3 h-3 mr-1" />
            Start over with new story
          </Button>
        </div>
      </div>
    );
  }

  // ── INPUT ─────────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Card className="p-8 bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-200 space-y-4">
        <h3 className="font-fredoka font-bold text-xl text-foreground">Enter Your Story</h3>
        <Textarea
          placeholder="Paste a children's story here to generate a quiz…"
          value={story}
          onChange={(e) => setStory(e.target.value)}
          className="min-h-48 border-2 border-green-200 focus:border-green-400 bg-white text-foreground font-poppins"
          disabled={isLoading}
        />
        <Button
          onClick={handleGenerate}
          disabled={isLoading || !story.trim()}
          className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-fredoka font-bold disabled:opacity-50"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Generating quiz…
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 mr-2" />
              Generate Quiz
            </>
          )}
        </Button>
        <Button
          variant="outline"
          onClick={() => setStory(SAMPLE_STORY)}
          className="w-full border-green-300 text-foreground hover:bg-green-100"
          disabled={isLoading}
        >
          <BookOpen className="w-4 h-4 mr-2" />
          Try Sample Story
        </Button>
      </Card>

      {isLoading && (
        <Card className="p-8 flex flex-col items-center justify-center bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-200">
          <Loader2 className="w-12 h-12 text-green-500 animate-spin mb-4" />
          <p className="font-poppins text-foreground/70 mb-2">Generating quiz questions…</p>
          <p className="font-poppins text-xs text-foreground/50">Fine-tuned T5 is reading your story</p>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { title: "Fine-tuned T5", desc: "Quiz questions generated by a flan-t5-base model trained on children's stories", icon: "🤖" },
          { title: "5 MCQ Questions", desc: "Multiple choice with A–D options and explanations for each answer", icon: "📝" },
          { title: "Instant Feedback", desc: "See correct answers and explanations after each question", icon: "💡" },
        ].map((f, i) => (
          <Card key={i} className="p-6 bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-200 space-y-3 text-center">
            <p className="text-4xl">{f.icon}</p>
            <p className="font-fredoka font-bold text-foreground">{f.title}</p>
            <p className="font-poppins text-sm text-foreground/70">{f.desc}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
