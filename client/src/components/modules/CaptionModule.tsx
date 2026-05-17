import { useState, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Upload, Copy, CheckCircle, ImageIcon, Wand2 } from "lucide-react";
import { toast } from "sonner";

export default function CaptionModule() {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [caption, setCaption] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file");
      return;
    }
    setImageFile(file);
    setCaption(null);
    const reader = new FileReader();
    reader.onload = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleGenerateCaption = async () => {
    if (!imageFile) {
      toast.error("Please upload an image first");
      return;
    }
    setIsLoading(true);
    try {
      const form = new FormData();
      form.append("image", imageFile);
      const res = await fetch("/api/caption", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error ?? "Server error");
      setCaption(data.caption);
      toast.success("Caption generated!");
    } catch (err: any) {
      toast.error(err.message ?? "Failed to generate caption");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyCaption = () => {
    if (!caption) return;
    navigator.clipboard.writeText(caption);
    setCopied(true);
    toast.success("Caption copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = () => {
    setImagePreview(null);
    setImageFile(null);
    setCaption(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      {/* Upload Section */}
      <div>
        <Card className="p-8 bg-gradient-to-br from-amber-50 to-yellow-50 border-2 border-amber-200 space-y-4">
          <h3 className="font-fredoka font-bold text-xl text-foreground">
            Upload an Image
          </h3>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImageUpload}
          />

          {imagePreview ? (
            <div className="relative rounded-lg overflow-hidden border-2 border-amber-300">
              <img
                src={imagePreview}
                alt="Uploaded"
                className="w-full h-56 object-cover"
              />
            </div>
          ) : (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="h-56 flex flex-col items-center justify-center border-2 border-dashed border-amber-300 rounded-lg bg-white cursor-pointer hover:bg-amber-50 transition-colors"
            >
              <ImageIcon className="w-12 h-12 text-amber-400 mb-3" />
              <p className="font-poppins text-sm text-foreground/60">
                Click to upload an image
              </p>
              <p className="font-poppins text-xs text-foreground/40 mt-1">
                PNG, JPG, GIF supported
              </p>
            </div>
          )}

          <div className="flex gap-2">
            <Button
              onClick={handleGenerateCaption}
              disabled={isLoading || !imageFile}
              className="flex-1 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-white font-fredoka font-bold disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4 mr-2" />
                  Generate Caption
                </>
              )}
            </Button>
          </div>

          {imagePreview && (
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              className="w-full border-amber-300 text-foreground hover:bg-amber-100"
            >
              <Upload className="w-4 h-4 mr-2" />
              Change Image
            </Button>
          )}
        </Card>

        <div className="mt-6 space-y-4">
          <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
            <p className="font-fredoka font-bold text-sm text-purple-700 mb-1">
              🧠 CNN-LSTM Model
            </p>
            <p className="font-poppins text-xs text-purple-600">
              ResNet50 visual features decoded by a trained LSTM with beam search
            </p>
          </div>
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg">
            <p className="font-fredoka font-bold text-sm text-rose-700 mb-1">
              ✨ Story-Ready
            </p>
            <p className="font-poppins text-xs text-rose-600">
              Captions flow naturally into bedtime stories
            </p>
          </div>
          <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
            <p className="font-fredoka font-bold text-sm text-green-700 mb-1">
              🔒 Safe & Kind
            </p>
            <p className="font-poppins text-xs text-green-600">
              Trained on family-friendly Flickr8k photo descriptions
            </p>
          </div>
        </div>
      </div>

      {/* Result Section */}
      <div>
        <h3 className="font-fredoka font-bold text-2xl text-foreground mb-4">
          Generated Caption
        </h3>

        {!imagePreview ? (
          <Card className="p-8 text-center bg-gradient-to-br from-gray-50 to-gray-100 border-2 border-gray-200 min-h-96 flex items-center justify-center">
            <p className="font-poppins text-foreground/60">
              Upload an image to generate a caption
            </p>
          </Card>
        ) : isLoading ? (
          <Card className="p-8 flex flex-col items-center justify-center bg-gradient-to-br from-amber-50 to-yellow-50 border-2 border-amber-200 min-h-96">
            <Loader2 className="w-12 h-12 text-amber-500 animate-spin mb-4" />
            <p className="font-poppins text-foreground/70 mb-2">
              Describing your image…
            </p>
            <p className="font-poppins text-xs text-foreground/50">
              Running CNN-LSTM beam search
            </p>
          </Card>
        ) : caption ? (
          <div className="space-y-4">
            <Card className="p-8 bg-gradient-to-br from-amber-50 to-yellow-50 border-2 border-amber-200">
              <p className="font-poppins text-lg leading-relaxed text-foreground">
                {caption}
              </p>
            </Card>

            <div className="flex gap-2">
              <Button
                onClick={handleCopyCaption}
                className="flex-1 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-white font-fredoka font-bold"
              >
                {copied ? (
                  <>
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 mr-2" />
                    Copy Caption
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={handleReset}
                className="border-amber-300 text-foreground hover:bg-amber-100"
              >
                New Image
              </Button>
            </div>
          </div>
        ) : (
          <Card className="p-8 text-center bg-gradient-to-br from-amber-50 to-yellow-50 border-2 border-amber-200 min-h-96 flex items-center justify-center">
            <p className="font-poppins text-foreground/60">
              Click "Generate Caption" to describe your image
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}
