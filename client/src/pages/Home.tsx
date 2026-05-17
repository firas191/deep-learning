import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Sparkles, ArrowRight, BookOpen, Zap } from "lucide-react";
import ModuleShowcase from "@/components/ModuleShowcase";
import PipelinePage from "@/components/PipelinePage";

/**
 * Design System: Enchanted Storybook
 * - Warm amber (#F59E0B), soft sage green (#86EFAC), dusty rose (#F472B6)
 * - Fredoka display font, Poppins body font
 * - Soft rounded corners, gentle shadows, asymmetric layouts
 * - Playful micro-interactions and floating animations
 */

export default function Home() {
  const [selectedModule, setSelectedModule] = useState<string | null>(null);

  const modules = [
    {
      id: "caption",
      title: "Image Captioning",
      description: "Upload an image and let AI generate a descriptive caption",
      icon: "📸",
      color: "from-amber-100 to-orange-100",
      borderColor: "border-amber-200",
      hoverBg: "hover:bg-amber-50",
    },
    {
      id: "story",
      title: "Caption to Story",
      description: "Transform captions into engaging bedtime stories",
      icon: "📖",
      color: "from-rose-100 to-pink-100",
      borderColor: "border-rose-200",
      hoverBg: "hover:bg-rose-50",
    },
    {
      id: "quiz",
      title: "Quiz Generation",
      description: "Create interactive quizzes from generated stories",
      icon: "💡",
      color: "from-green-100 to-emerald-100",
      borderColor: "border-green-200",
      hoverBg: "hover:bg-green-50",
    },
    {
      id: "safety",
      title: "Content Safety",
      description: "Detect and filter prohibited content for children",
      icon: "🛡️",
      color: "from-green-100 to-teal-100",
      borderColor: "border-green-200",
      hoverBg: "hover:bg-green-50",
    },
    {
      id: "adapt",
      title: "Child-Friendly Adaptation",
      description: "Adapt captions to be age-appropriate and engaging",
      icon: "✨",
      color: "from-purple-100 to-pink-100",
      borderColor: "border-purple-200",
      hoverBg: "hover:bg-purple-50",
    },
    {
      id: "cartoon",
      title: "Image Cartoonization",
      description: "Transform photos into playful cartoon illustrations",
      icon: "🎨",
      color: "from-blue-100 to-cyan-100",
      borderColor: "border-blue-200",
      hoverBg: "hover:bg-blue-50",
    },
  ];

  if (selectedModule === "pipeline") {
    return <PipelinePage onBack={() => setSelectedModule(null)} />;
  }

  if (selectedModule) {
    return (
      <ModuleShowcase
        moduleId={selectedModule}
        onBack={() => setSelectedModule(null)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 via-orange-50 to-background">
      {/* Navigation Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-amber-100 shadow-sm">
        <div className="container py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 to-rose-400 flex items-center justify-center">
              <BookOpen className="w-6 h-6 text-white" />
            </div>
            <h1 className="font-fredoka font-bold text-xl text-foreground">
              StoryTime AI
            </h1>
          </div>
          <div className="text-sm text-muted-foreground font-poppins">
            Deep Learning Showcase
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 opacity-40">
          <img
            src="https://d2xsxph8kpxj0f.cloudfront.net/310519663659400567/cffYZSxccFzg66bGpAFnGe/hero-background-AGdfxrFjJZpKryYdSNNuwK.webp"
            alt="Bedtime story background"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/20 to-background" />

        <div className="container relative z-10 py-20 md:py-32">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 mb-6 px-4 py-2 rounded-full bg-white/60 backdrop-blur-sm border border-amber-200">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span className="text-sm font-poppins text-foreground">
                AI-Powered Children's Stories
              </span>
            </div>

            <h2 className="font-fredoka font-bold text-4xl md:text-5xl leading-tight text-foreground mb-6">
              Transform Images Into{" "}
              <span className="bg-gradient-to-r from-amber-500 via-rose-500 to-pink-500 bg-clip-text text-transparent">
                Magical Stories
              </span>
            </h2>

            <p className="font-poppins text-lg text-foreground/80 mb-8 leading-relaxed">
              Explore six powerful AI modules designed to create engaging,
              safe, and delightful bedtime stories for children. From image
              captioning to content safety, experience the future of
              storytelling.
            </p>

            <div className="flex flex-wrap gap-4">
              <Button
                size="lg"
                className="bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 text-white font-fredoka font-bold shadow-lg hover:shadow-xl transition-all duration-200"
                onClick={() => setSelectedModule("pipeline")}
              >
                <Zap className="mr-2 w-5 h-5" />
                Run Full Pipeline
              </Button>
              <Button
                size="lg"
                className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-fredoka font-bold shadow-lg hover:shadow-xl transition-all duration-200"
                onClick={() => setSelectedModule("caption")}
              >
                Explore Modules <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Modules Grid */}
      <section className="container py-20">
        <div className="mb-16 text-center">
          <h3 className="font-fredoka font-bold text-3xl md:text-4xl text-foreground mb-4">
            Six Powerful Modules
          </h3>
          <p className="font-poppins text-foreground/70 max-w-xl mx-auto">
            Each module showcases a unique aspect of our deep learning
            pipeline for children's story generation.
          </p>
        </div>

        {/* Full pipeline CTA */}
        <Card
          className="group mb-8 border-2 border-violet-300 bg-gradient-to-r from-violet-50 via-purple-50 to-pink-50 cursor-pointer hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden"
          onClick={() => setSelectedModule("pipeline")}
        >
          <div className="relative p-8 flex flex-col md:flex-row items-center gap-6">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shrink-0 shadow-lg group-hover:scale-110 transition-transform duration-300">
              <Zap className="w-9 h-9 text-white" />
            </div>
            <div className="flex-1 text-center md:text-left">
              <h4 className="font-fredoka font-bold text-2xl text-foreground mb-1">
                Full AI Pipeline — One Click
              </h4>
              <p className="font-poppins text-foreground/70 text-sm">
                Upload a single image and watch all 6 modules run automatically in sequence:
                captioning → safety → story → adaptation → cartoonization → quiz
              </p>
            </div>
            <div className="flex items-center gap-2 text-violet-600 font-fredoka font-bold group-hover:gap-4 transition-all shrink-0">
              Try it <ArrowRight className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {modules.map((module, idx) => (
            <Card
              key={module.id}
              className={`group relative overflow-hidden border-2 ${module.borderColor} cursor-pointer transition-all duration-300 hover:shadow-xl hover:-translate-y-2 ${module.hoverBg}`}
              onClick={() => setSelectedModule(module.id)}
              style={{
                animationDelay: `${idx * 50}ms`,
              }}
            >
              {/* Gradient background */}
              <div
                className={`absolute inset-0 bg-gradient-to-br ${module.color} opacity-0 group-hover:opacity-100 transition-opacity duration-300`}
              />

              {/* Content */}
              <div className="relative z-10 p-8">
                {/* Icon */}
                <div className="text-5xl mb-4 transform group-hover:scale-110 transition-transform duration-300">
                  {module.icon}
                </div>

                {/* Title */}
                <h4 className="font-fredoka font-bold text-xl text-foreground mb-3 group-hover:text-foreground transition-colors">
                  {module.title}
                </h4>

                {/* Description */}
                <p className="font-poppins text-foreground/70 text-sm mb-6 group-hover:text-foreground/80 transition-colors">
                  {module.description}
                </p>

                {/* CTA */}
                <div className="flex items-center gap-2 text-amber-600 font-fredoka font-bold text-sm group-hover:gap-3 transition-all">
                  Explore <ArrowRight className="w-4 h-4" />
                </div>
              </div>

              {/* Decorative sparkles on hover */}
              <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <Sparkles className="w-5 h-5 text-amber-400 animate-sparkle" />
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Features Section */}
      <section className="bg-gradient-to-r from-amber-100/50 via-rose-100/50 to-pink-100/50 py-20">
        <div className="container">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                title: "Deep Learning Powered",
                description:
                  "State-of-the-art neural networks for caption generation and story creation",
              },
              {
                title: "Child-Safe Content",
                description:
                  "Advanced content filtering ensures all stories are age-appropriate",
              },
              {
                title: "Interactive Showcase",
                description:
                  "Try each module with real-time demonstrations and results",
              },
            ].map((feature, idx) => (
              <div key={idx} className="text-center">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-400 to-rose-400 mx-auto mb-4 flex items-center justify-center">
                  <span className="text-white font-fredoka font-bold">
                    {idx + 1}
                  </span>
                </div>
                <h4 className="font-fredoka font-bold text-lg text-foreground mb-2">
                  {feature.title}
                </h4>
                <p className="font-poppins text-foreground/70">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-amber-100 py-12">
        <div className="container">
          <div className="flex flex-col md:flex-row items-center justify-between">
            <div className="mb-6 md:mb-0">
              <p className="font-poppins text-foreground/70">
                A university deep learning project showcasing AI-powered
                children's story generation
              </p>
            </div>
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-amber-500" />
              <span className="font-fredoka font-bold text-foreground">
                StoryTime AI
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
