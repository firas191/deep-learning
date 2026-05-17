import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, ShieldCheck, AlertTriangle, CheckCircle } from "lucide-react";
import { toast } from "sonner";

interface SafetyResult {
  decision: "SAFE" | "UNSAFE";
  safety_percent: number;
  final_score: number;
  rule_score: number;
  model_score: number;
  flagged_keywords: string[];
  categories: string[];
}

const SAMPLES = [
  "Once upon a time, there was a brave little dragon who loved to play with children in the enchanted forest.",
  "The monster killed the soldier with a bloody knife.",
];

export default function SafetyModule() {
  const [content, setContent] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<SafetyResult | null>(null);
  const [sampleIdx, setSampleIdx] = useState(0);

  const handleAnalyze = async () => {
    if (!content.trim()) {
      toast.error("Please enter content to analyze");
      return;
    }
    setIsLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/safety", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: content }),
      });
      const data: SafetyResult = await res.json();
      if (!res.ok) throw new Error((data as any).error ?? "Server error");
      setResult(data);
      toast.success("Safety analysis complete!");
    } catch (err: any) {
      toast.error(err.message ?? "Failed to analyze content");
    } finally {
      setIsLoading(false);
    }
  };

  const useSample = () => {
    setContent(SAMPLES[sampleIdx % SAMPLES.length]);
    setSampleIdx((i) => i + 1);
    setResult(null);
  };

  const isSafe = result?.decision === "SAFE";

  const riskStyles = {
    card: isSafe ? "bg-green-50 border-green-300" : "bg-red-50 border-red-300",
    icon: isSafe ? "bg-green-200" : "bg-red-200",
    bar: isSafe ? "from-green-400 to-teal-400" : "from-red-400 to-orange-400",
    label: isSafe ? "text-green-600" : "text-red-600",
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      {/* Input */}
      <div>
        <Card className="p-8 bg-gradient-to-br from-green-50 to-teal-50 border-2 border-green-200 space-y-4">
          <h3 className="font-fredoka font-bold text-xl text-foreground">
            Analyze Content
          </h3>

          <Textarea
            placeholder="Paste content here to check for child safety…"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="min-h-40 border-2 border-green-200 focus:border-green-400 bg-white text-foreground font-poppins"
          />

          <Button
            onClick={handleAnalyze}
            disabled={isLoading || !content.trim()}
            className="w-full bg-gradient-to-r from-green-500 to-teal-500 hover:from-green-600 hover:to-teal-600 text-white font-fredoka font-bold disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Analyzing…
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4 mr-2" />
                Analyze Content
              </>
            )}
          </Button>

          <Button
            variant="outline"
            onClick={useSample}
            className="w-full border-green-300 text-foreground hover:bg-green-100"
          >
            Try Sample {sampleIdx % 2 === 0 ? "(Safe)" : "(Unsafe)"}
          </Button>
        </Card>

        <div className="mt-6 space-y-4">
          <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
            <p className="font-fredoka font-bold text-sm text-green-700 mb-1">
              🛡️ Dual-Layer Detection
            </p>
            <p className="font-poppins text-xs text-green-600">
              ToxicityLSTM (PyTorch) + rule-based keyword scoring combined
            </p>
          </div>
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="font-fredoka font-bold text-sm text-blue-700 mb-1">
              👶 Child Protection
            </p>
            <p className="font-poppins text-xs text-blue-600">
              Trained on hate-speech data; tuned for children's content safety
            </p>
          </div>
          <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
            <p className="font-fredoka font-bold text-sm text-purple-700 mb-1">
              📊 Transparent Scoring
            </p>
            <p className="font-poppins text-xs text-purple-600">
              See both model score and keyword score separately
            </p>
          </div>
        </div>
      </div>

      {/* Results */}
      <div>
        <h3 className="font-fredoka font-bold text-2xl text-foreground mb-4">
          Safety Analysis
        </h3>

        {!content ? (
          <Card className="p-8 text-center bg-gradient-to-br from-gray-50 to-gray-100 border-2 border-gray-200 min-h-96 flex items-center justify-center">
            <p className="font-poppins text-foreground/60">
              Enter content to analyze
            </p>
          </Card>
        ) : isLoading ? (
          <Card className="p-8 flex flex-col items-center justify-center bg-gradient-to-br from-green-50 to-teal-50 border-2 border-green-200 min-h-96">
            <Loader2 className="w-12 h-12 text-green-500 animate-spin mb-4" />
            <p className="font-poppins text-foreground/70 mb-2">
              Scanning for safety…
            </p>
            <p className="font-poppins text-xs text-foreground/50">
              Running ToxicityLSTM + keyword rules
            </p>
          </Card>
        ) : result ? (
          <div className="space-y-4">
            {/* Verdict */}
            <Card className={`p-6 border-2 ${riskStyles.card}`}>
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center ${riskStyles.icon}`}>
                  {isSafe
                    ? <CheckCircle className="w-6 h-6 text-green-700" />
                    : <AlertTriangle className="w-6 h-6 text-red-700" />}
                </div>
                <div className="flex-1">
                  <p className="font-fredoka font-bold text-lg text-foreground">
                    {isSafe ? "✓ Content is Safe" : "✗ Not Safe for Children"}
                  </p>
                  <p className="font-poppins text-sm text-foreground/70">
                    Safety Score: {result.safety_percent}%
                  </p>
                </div>
              </div>
            </Card>

            {/* Category breakdown */}
            <Card className="p-6 bg-white border-2 border-gray-200 space-y-3">
              <p className="font-fredoka font-bold text-foreground mb-2">
                Category Breakdown
              </p>
              <div className="space-y-2">
                {result.categories.map((cat, i) => {
                  const isOk = cat.includes("✓");
                  return (
                    <div
                      key={i}
                      className={`flex items-center gap-3 p-3 rounded-lg border ${
                        isOk
                          ? "bg-green-50 border-green-200"
                          : "bg-red-50 border-red-200"
                      }`}
                    >
                      {isOk
                        ? <CheckCircle className="w-4 h-4 text-green-600 shrink-0" />
                        : <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />}
                      <p className="font-poppins text-sm text-foreground">{cat}</p>
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Score bars */}
            <Card className="p-6 bg-gradient-to-br from-green-50 to-teal-50 border-2 border-green-200 space-y-4">
              <p className="font-fredoka font-bold text-foreground">
                Score Details
              </p>
              {[
                { label: "Overall Safety", value: result.safety_percent, invert: false },
                { label: "Keyword Risk Score", value: Math.round(result.rule_score * 100), invert: true },
              ].map(({ label, value, invert }) => (
                <div key={label}>
                  <div className="flex justify-between mb-1">
                    <span className="font-poppins text-xs text-foreground/70">{label}</span>
                    <span className={`font-poppins text-xs font-bold ${riskStyles.label}`}>
                      {invert ? `Risk ${value}%` : `${value}%`}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full bg-gradient-to-r ${invert && value > 30 ? "from-red-400 to-orange-400" : riskStyles.bar} transition-all`}
                      style={{ width: `${value}%` }}
                    />
                  </div>
                </div>
              ))}

              {result.flagged_keywords.length > 0 && (
                <div className="mt-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="font-poppins text-xs text-red-700 font-bold mb-1">
                    Flagged words:
                  </p>
                  <p className="font-poppins text-xs text-red-600">
                    {result.flagged_keywords.join(", ")}
                  </p>
                </div>
              )}
            </Card>
          </div>
        ) : null}
      </div>
    </div>
  );
}
