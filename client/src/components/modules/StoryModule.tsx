import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Copy, CheckCircle, Wand2, RotateCcw } from "lucide-react";
import { toast } from "sonner";

const SAMPLE_CAPTIONS = [
  "A curious child sitting by the window, watching the stars twinkle in the night sky, with a warm blanket wrapped around their shoulders.",
  "A small rabbit exploring a sunlit meadow full of colourful wildflowers near a gentle stream.",
  "A little girl and her puppy playing in the autumn leaves in a cosy backyard.",
];

const LINE_OPTIONS = [10, 15, 20] as const;
type LineCount = (typeof LINE_OPTIONS)[number];

export default function StoryModule() {
  const [caption, setCaption] = useState("");
  const [numLines, setNumLines] = useState<LineCount>(20);
  const [isLoading, setIsLoading] = useState(false);
  const [storyLines, setStoryLines] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [sampleIdx, setSampleIdx] = useState(0);

  const handleGenerate = async () => {
    if (!caption.trim()) {
      toast.error("Please enter a caption");
      return;
    }
    setIsLoading(true);
    setStoryLines([]);
    try {
      for (let attempt = 0; attempt < 40; attempt++) {
        const res = await fetch("/api/story", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ caption: caption.trim(), num_lines: numLines }),
        });
        const data = await res.json();
        if (res.status === 503 && data.error === "loading") {
          toast.info("Story model is warming up — retrying in 30 s…");
          await new Promise(r => setTimeout(r, 30000));
          continue;
        }
        if (!res.ok || data.error) throw new Error(data.error ?? "Server error");
        setStoryLines(data.lines ?? []);
        toast.success("Story generated!");
        return;
      }
      throw new Error("Story model did not become ready in time");
    } catch (err: any) {
      toast.error(err.message ?? "Failed to generate story");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(storyLines.join("\n"));
    setCopied(true);
    toast.success("Story copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = () => {
    setStoryLines([]);
    setCaption("");
  };

  const handleSample = () => {
    setCaption(SAMPLE_CAPTIONS[sampleIdx % SAMPLE_CAPTIONS.length]);
    setSampleIdx((i) => i + 1);
    setStoryLines([]);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      {/* Input */}
      <div>
        <Card className="p-8 bg-gradient-to-br from-rose-50 to-pink-50 border-2 border-rose-200 space-y-4">
          <h3 className="font-fredoka font-bold text-xl text-foreground">
            Enter a Caption
          </h3>

          <Textarea
            placeholder="Describe a scene or paste an image caption…"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className="min-h-32 border-2 border-rose-200 focus:border-rose-400 bg-white text-foreground font-poppins"
            disabled={isLoading}
          />

          {/* Line count selector */}
          <div className="flex items-center gap-2">
            <span className="font-poppins text-xs text-foreground/60 shrink-0">Story length:</span>
            <div className="flex gap-2">
              {LINE_OPTIONS.map((n) => (
                <button
                  key={n}
                  onClick={() => setNumLines(n)}
                  className={`px-3 py-1 rounded-full text-xs font-poppins font-bold border-2 transition-colors ${
                    numLines === n
                      ? "bg-rose-500 text-white border-rose-500"
                      : "bg-white text-foreground/70 border-rose-200 hover:border-rose-400"
                  }`}
                >
                  {n} lines
                </button>
              ))}
            </div>
          </div>

          <Button
            onClick={handleGenerate}
            disabled={isLoading || !caption.trim()}
            className="w-full bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 text-white font-fredoka font-bold disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Generating…
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4 mr-2" />
                Generate Story
              </>
            )}
          </Button>

          <Button
            variant="outline"
            onClick={handleSample}
            disabled={isLoading}
            className="w-full border-rose-300 text-foreground hover:bg-rose-100"
          >
            Try Sample Caption
          </Button>
        </Card>

        <div className="mt-6 space-y-4">
          <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
            <p className="font-fredoka font-bold text-sm text-purple-700 mb-1">
              🤖 TinyLlama + LoRA
            </p>
            <p className="font-poppins text-xs text-purple-600">
              TinyLlama-1.1B-Chat fine-tuned with a LoRA adapter (r=16) on children's stories
            </p>
          </div>
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="font-fredoka font-bold text-sm text-amber-700 mb-1">
              ⏳ Generation Time
            </p>
            <p className="font-poppins text-xs text-amber-600">
              Running on CPU — generation takes 1–3 minutes for 20 lines. Please be patient!
            </p>
          </div>
          <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
            <p className="font-fredoka font-bold text-sm text-green-700 mb-1">
              📖 Story Format
            </p>
            <p className="font-poppins text-xs text-green-600">
              Outputs a structured {numLines}-line narrative, one sentence per line
            </p>
          </div>
        </div>
      </div>

      {/* Story output */}
      <div>
        <h3 className="font-fredoka font-bold text-2xl text-foreground mb-4">
          Your Children's Story
        </h3>

        {!caption && storyLines.length === 0 ? (
          <Card className="p-8 text-center bg-gradient-to-br from-gray-50 to-gray-100 border-2 border-gray-200 min-h-96 flex items-center justify-center">
            <p className="font-poppins text-foreground/60">
              Enter a caption to generate a story
            </p>
          </Card>
        ) : isLoading ? (
          <Card className="p-8 flex flex-col items-center justify-center bg-gradient-to-br from-rose-50 to-pink-50 border-2 border-rose-200 min-h-96">
            <Loader2 className="w-12 h-12 text-rose-500 animate-spin mb-4" />
            <p className="font-poppins text-foreground/70 mb-2 text-center">
              Weaving a magical story…
            </p>
            <p className="font-poppins text-xs text-foreground/50 text-center">
              TinyLlama is writing {numLines} lines on CPU — this takes 1–3 min
            </p>
          </Card>
        ) : storyLines.length > 0 ? (
          <div className="space-y-4">
            <Card className="p-8 bg-gradient-to-br from-rose-50 to-pink-50 border-2 border-rose-200 max-h-[520px] overflow-y-auto">
              <ol className="space-y-3">
                {storyLines.map((line, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="font-fredoka font-bold text-rose-300 shrink-0 w-6 text-right">
                      {i + 1}.
                    </span>
                    <p className="font-poppins text-sm leading-relaxed text-foreground">
                      {line}
                    </p>
                  </li>
                ))}
              </ol>
            </Card>

            <div className="flex gap-2">
              <Button
                onClick={handleCopy}
                className="flex-1 bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 text-white font-fredoka font-bold"
              >
                {copied ? (
                  <>
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 mr-2" />
                    Copy Story
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={handleReset}
                className="border-rose-300 text-foreground hover:bg-rose-100"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                New Story
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
