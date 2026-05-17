import { useState, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, Loader2, Download, RotateCcw, Wand2 } from "lucide-react";
import { toast } from "sonner";

const METHOD_LABEL: Record<string, string> = {
  cyclegan: "CycleGAN",
  cartoonnet: "CartoonNet U-Net",
  opencv: "OpenCV fallback",
};

export default function CartoonModule() {
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [cartoonImage, setCartoonImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [method, setMethod] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file");
      return;
    }
    setImageFile(file);
    setCartoonImage(null);
    setMethod(null);
    const reader = new FileReader();
    reader.onload = (ev) => setUploadedImage(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleCartoonize = async () => {
    if (!imageFile) {
      toast.error("Please upload an image first");
      return;
    }
    setIsLoading(true);
    try {
      const form = new FormData();
      form.append("image", imageFile);
      const res = await fetch("/api/cartoon", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error ?? "Server error");
      setCartoonImage(data.image);
      setMethod(data.method);
      toast.success("Image cartoonized successfully!");
    } catch (err: any) {
      toast.error(err.message ?? "Failed to cartoonize image");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = () => {
    if (!cartoonImage) return;
    const link = document.createElement("a");
    link.href = cartoonImage;
    link.download = "cartoon-image.png";
    link.click();
    toast.success("Image downloaded!");
  };

  const handleReset = () => {
    setUploadedImage(null);
    setImageFile(null);
    setCartoonImage(null);
    setMethod(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="space-y-8">
      {/* Upload drop zone */}
      {!uploadedImage && (
        <Card className="border-2 border-dashed border-blue-200 bg-gradient-to-br from-blue-50 to-cyan-50 p-12 text-center hover:border-blue-400 transition-colors">
          <label className="cursor-pointer block">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
            <div className="space-y-4">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-400 to-cyan-400 mx-auto flex items-center justify-center">
                <Upload className="w-8 h-8 text-white" />
              </div>
              <div>
                <p className="font-fredoka font-bold text-lg text-foreground mb-1">
                  Drop your image here
                </p>
                <p className="font-poppins text-sm text-foreground/60">
                  or click to browse
                </p>
              </div>
            </div>
          </label>
        </Card>
      )}

      {/* Before cartoonization */}
      {uploadedImage && !cartoonImage && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card className="p-8 bg-gradient-to-br from-gray-50 to-gray-100 border-2 border-gray-200 space-y-4">
            <h3 className="font-fredoka font-bold text-xl text-foreground">
              Original Image
            </h3>
            <img
              src={uploadedImage}
              alt="Original"
              className="w-full h-64 object-cover rounded-lg shadow-md"
            />
            <Button
              variant="outline"
              className="w-full border-gray-300 text-foreground hover:bg-gray-100"
              onClick={handleReset}
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Change Image
            </Button>
          </Card>

          <Card className="p-8 bg-gradient-to-br from-blue-50 to-cyan-50 border-2 border-blue-200 flex flex-col space-y-4">
            <h3 className="font-fredoka font-bold text-xl text-foreground">
              Cartoon Version
            </h3>
            <div className="flex-1 flex flex-col items-center justify-center">
              {isLoading ? (
                <>
                  <Loader2 className="w-12 h-12 text-blue-500 animate-spin mb-4" />
                  <p className="font-poppins text-foreground/70 mb-2 text-center">
                    Stylizing with CycleGAN…
                  </p>
                  <p className="font-poppins text-xs text-foreground/50 text-center">
                    Encoder → 6 residual blocks → decoder
                  </p>
                </>
              ) : (
                <p className="font-poppins text-sm text-foreground/50 text-center">
                  Click the button below to start cartoonization
                </p>
              )}
            </div>
            <Button
              onClick={handleCartoonize}
              disabled={isLoading}
              className="w-full bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white font-fredoka font-bold disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Processing…
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4 mr-2" />
                  Start Cartoonization
                </>
              )}
            </Button>
          </Card>
        </div>
      )}

      {/* After cartoonization */}
      {cartoonImage && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <Card className="p-8 bg-gradient-to-br from-gray-50 to-gray-100 border-2 border-gray-200 space-y-4">
              <h3 className="font-fredoka font-bold text-xl text-foreground">
                Original Image
              </h3>
              <img
                src={uploadedImage!}
                alt="Original"
                className="w-full h-64 object-cover rounded-lg shadow-md"
              />
            </Card>

            <Card className="p-8 bg-gradient-to-br from-blue-50 to-cyan-50 border-2 border-blue-200 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-fredoka font-bold text-xl text-foreground">
                  Cartoon Version
                </h3>
                {method && (
                  <span className="text-xs font-poppins px-2 py-1 rounded-full bg-blue-100 text-blue-700 border border-blue-200">
                    {METHOD_LABEL[method] ?? method}
                  </span>
                )}
              </div>
              <img
                src={cartoonImage}
                alt="Cartoon"
                className="w-full h-64 object-cover rounded-lg shadow-md"
              />
            </Card>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { title: "CycleGAN Architecture", desc: "Encoder → 6 residual blocks → decoder with reflection padding and instance normalization", icon: "🧠" },
              { title: "Comic Book Style", desc: "Trained on CelebA → CartoonSet10k for vibrant cartoon aesthetics", icon: "🎨" },
              { title: "High Quality", desc: "Full-resolution output, tanh-normalized color space", icon: "⭐" },
            ].map((f, i) => (
              <Card key={i} className="p-4 bg-white border-2 border-blue-200 space-y-2">
                <p className="text-2xl">{f.icon}</p>
                <p className="font-fredoka font-bold text-sm text-foreground">{f.title}</p>
                <p className="font-poppins text-xs text-foreground/60">{f.desc}</p>
              </Card>
            ))}
          </div>

          <div className="flex gap-4">
            <Button
              onClick={handleDownload}
              className="flex-1 bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white font-fredoka font-bold"
            >
              <Download className="w-4 h-4 mr-2" />
              Download Cartoon
            </Button>
            <Button
              variant="outline"
              onClick={handleReset}
              className="flex-1 border-blue-300 text-foreground hover:bg-blue-100"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Try Another Image
            </Button>
          </div>
        </div>
      )}

      {/* Info cards on empty state */}
      {!uploadedImage && !cartoonImage && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { title: "CycleGAN", desc: "TF SavedModel: real-photo → comic style, trained on CelebA → CartoonSet10k (128×128)", icon: "🤖" },
            { title: "Unpaired Training", desc: "No paired real/cartoon data needed — CycleGAN learns the mapping unsupervised", icon: "🔄" },
            { title: "Instant Download", desc: "Full-resolution PNG output, resized back to original dimensions", icon: "⬇️" },
          ].map((f, i) => (
            <Card key={i} className="p-6 bg-gradient-to-br from-blue-50 to-cyan-50 border-2 border-blue-200 space-y-3 text-center">
              <p className="text-4xl">{f.icon}</p>
              <p className="font-fredoka font-bold text-foreground">{f.title}</p>
              <p className="font-poppins text-sm text-foreground/70">{f.desc}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
