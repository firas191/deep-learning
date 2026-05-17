import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Upload, Send, CheckCircle, AlertCircle } from "lucide-react";
import CaptionModule from "./modules/CaptionModule";
import StoryModule from "./modules/StoryModule";
import QuizModule from "./modules/QuizModule";
import SafetyModule from "./modules/SafetyModule";
import AdaptModule from "./modules/AdaptModule";
import CartoonModule from "./modules/CartoonModule";

/**
 * Design System: Enchanted Storybook
 * - Coordinates display of individual AI modules
 * - Maintains consistent styling across all module interfaces
 */

interface ModuleShowcaseProps {
  moduleId: string;
  onBack: () => void;
}

export default function ModuleShowcase({
  moduleId,
  onBack,
}: ModuleShowcaseProps) {
  const modules: Record<string, { title: string; component: React.ReactNode }> =
    {
      caption: {
        title: "Image Captioning",
        component: <CaptionModule />,
      },
      story: {
        title: "Caption to Story",
        component: <StoryModule />,
      },
      quiz: {
        title: "Quiz Generation",
        component: <QuizModule />,
      },
      safety: {
        title: "Content Safety",
        component: <SafetyModule />,
      },
      adapt: {
        title: "Child-Friendly Adaptation",
        component: <AdaptModule />,
      },
      cartoon: {
        title: "Image Cartoonization",
        component: <CartoonModule />,
      },
    };

  const currentModule = modules[moduleId];

  if (!currentModule) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <p className="text-foreground/70 mb-4">Module not found</p>
          <Button onClick={onBack}>Go Back</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-amber-50/30 to-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-amber-100 shadow-sm">
        <div className="container py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={onBack}
              className="hover:bg-amber-100"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="font-fredoka font-bold text-xl text-foreground">
                {currentModule.title}
              </h1>
              <p className="text-xs text-muted-foreground font-poppins">
                Interactive Module Showcase
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Module Content */}
      <main className="container py-12">{currentModule.component}</main>
    </div>
  );
}
