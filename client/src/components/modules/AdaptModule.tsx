import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Copy, CheckCircle, Sparkles } from "lucide-react";
import { toast } from "sonner";

const TONE_COLORS: Record<string, string> = {
  playful: "bg-pink-100 text-pink-700 border-pink-300",
  calm: "bg-blue-100 text-blue-700 border-blue-300",
  curious: "bg-amber-100 text-amber-700 border-amber-300",
  friendly: "bg-green-100 text-green-700 border-green-300",
};

const TONE_EMOJIS: Record<string, string> = {
  playful: "🎉",
  calm: "🌿",
  curious: "🔍",
  friendly: "😊",
};

export default function AdaptModule() {
  const [caption, setCaption] = useState("");
  const [ageGroup, setAgeGroup] = useState("3-5");
  const [isLoading, setIsLoading] = useState(false);
  const [adapted, setAdapted] = useState<string | null>(null);
  const [tone, setTone] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const sampleCaption =
    "A mysterious figure stood in the shadows, observing the city from above.";

  const handleAdapt = async () => {
    if (!caption.trim()) {
      toast.error("Please enter a caption");
      return;
    }
    setIsLoading(true);
    setAdapted(null);
    setTone(null);
    try {
      const res = await fetch("/api/adapt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: caption, age_group: ageGroup }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error ?? "Server error");
      setAdapted(data.adapted);
      setTone(data.tone);
      toast.success("Caption adapted successfully!");
    } catch (err: any) {
      toast.error(err.message ?? "Failed to adapt caption");
    } finally {
      setIsLoading(false);
    }
  };

  const copyCaption = () => {
    if (!adapted) return;
    navigator.clipboard.writeText(adapted);
    setCopied(true);
    toast.success("Adapted caption copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      {/* Input */}
      <div>
        <Card className="p-8 bg-gradient-to-br from-purple-50 to-pink-50 border-2 border-purple-200 space-y-4">
          <h3 className="font-fredoka font-bold text-xl text-foreground">
            Original Caption
          </h3>

          <Textarea
            placeholder="Paste a caption to adapt for children…"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className="min-h-32 border-2 border-purple-200 focus:border-purple-400 bg-white text-foreground font-poppins"
          />

          <div className="space-y-3">
            <label className="block">
              <p className="font-fredoka font-bold text-sm text-foreground mb-2">
                Target Age Group
              </p>
              <Select value={ageGroup} onValueChange={setAgeGroup}>
                <SelectTrigger className="border-2 border-purple-200 focus:border-purple-400 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="3-5">
                    <span className="font-poppins">Ages 3-5 (Very Simple)</span>
                  </SelectItem>
                  <SelectItem value="6-8">
                    <span className="font-poppins">Ages 6-8 (Simple)</span>
                  </SelectItem>
                  <SelectItem value="9-12">
                    <span className="font-poppins">Ages 9-12 (Intermediate)</span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </label>
          </div>

          <Button
            onClick={handleAdapt}
            disabled={isLoading || !caption.trim()}
            className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-fredoka font-bold disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Adapting…
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                Adapt Caption
              </>
            )}
          </Button>

          <Button
            variant="outline"
            onClick={() => { setCaption(sampleCaption); setAdapted(null); setTone(null); }}
            className="w-full border-purple-300 text-foreground hover:bg-purple-100"
          >
            Use Sample Caption
          </Button>
        </Card>

        <div className="mt-6 space-y-4">
          <div className="p-4 bg-pink-50 border border-pink-200 rounded-lg">
            <p className="font-fredoka font-bold text-sm text-pink-700 mb-1">
              🎯 Tone-Aware Adaptation
            </p>
            <p className="font-poppins text-xs text-pink-600">
              sklearn tone classifier detects playful / calm / curious / friendly style first
            </p>
          </div>
          <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
            <p className="font-fredoka font-bold text-sm text-purple-700 mb-1">
              ✨ Flan-T5 Rewriter
            </p>
            <p className="font-poppins text-xs text-purple-600">
              Google's flan-t5-base generates the age-appropriate rewrite
            </p>
          </div>
          <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-lg">
            <p className="font-fredoka font-bold text-sm text-indigo-700 mb-1">
              🌟 Safe & Friendly
            </p>
            <p className="font-poppins text-xs text-indigo-600">
              Complex or scary concepts are replaced with positive language
            </p>
          </div>
        </div>
      </div>

      {/* Result */}
      <div>
        <h3 className="font-fredoka font-bold text-2xl text-foreground mb-4">
          Adapted Caption
        </h3>

        {!caption ? (
          <Card className="p-8 text-center bg-gradient-to-br from-gray-50 to-gray-100 border-2 border-gray-200 min-h-96 flex items-center justify-center">
            <p className="font-poppins text-foreground/60">
              Enter a caption to adapt
            </p>
          </Card>
        ) : isLoading ? (
          <Card className="p-8 flex flex-col items-center justify-center bg-gradient-to-br from-purple-50 to-pink-50 border-2 border-purple-200 min-h-96">
            <Loader2 className="w-12 h-12 text-purple-500 animate-spin mb-4" />
            <p className="font-poppins text-foreground/70 mb-2">
              Making it child-friendly…
            </p>
            <p className="font-poppins text-xs text-foreground/50">
              Detecting tone · Generating with flan-t5 · Ages {ageGroup}
            </p>
          </Card>
        ) : adapted ? (
          <div className="space-y-4">
            {/* Tone badge */}
            {tone && (
              <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-sm font-poppins font-bold ${TONE_COLORS[tone] ?? "bg-gray-100 text-gray-700 border-gray-300"}`}>
                {TONE_EMOJIS[tone] ?? "📝"} Detected tone: {tone}
              </div>
            )}

            <Card className="p-8 bg-gradient-to-br from-purple-50 to-pink-50 border-2 border-purple-200 space-y-2">
              <p className="font-poppins text-xs text-purple-600 font-bold">
                FOR AGES {ageGroup.toUpperCase()}
              </p>
              <p className="font-poppins text-lg leading-relaxed text-foreground">
                {adapted}
              </p>
            </Card>

            <Card className="p-6 bg-white border-2 border-gray-200 space-y-3">
              <p className="font-fredoka font-bold text-foreground">Comparison</p>
              <div className="p-3 bg-gray-50 rounded border border-gray-200">
                <p className="font-poppins text-xs text-foreground/60 mb-1">Original</p>
                <p className="font-poppins text-sm text-foreground">{caption}</p>
              </div>
              <div className="p-3 bg-purple-50 rounded border border-purple-200">
                <p className="font-poppins text-xs text-purple-600 mb-1 font-bold">Adapted</p>
                <p className="font-poppins text-sm text-foreground">{adapted}</p>
              </div>
            </Card>

            <Button
              onClick={copyCaption}
              className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-fredoka font-bold"
            >
              {copied ? (
                <>
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 mr-2" />
                  Copy Adapted Caption
                </>
              )}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
