"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { MarketingMomentProgress } from "@/lib/types";

const COMPLETION_DELAY_MS = 3000;

export type MarketingProgressStage = MarketingMomentProgress & { timestamp: number };

type MarketingProgressContextValue = {
  stages: MarketingProgressStage[];
  isAnalyzing: boolean;
  addStage: (stage: Omit<MarketingProgressStage, "timestamp">) => void;
  clearStages: () => void;
};

const MarketingProgressContext = createContext<MarketingProgressContextValue | null>(null);

export function MarketingProgressProvider({ children }: { children: ReactNode }) {
  const [stages, setStages] = useState<MarketingProgressStage[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const addStage = (stage: Omit<MarketingProgressStage, "timestamp">) => {
    setIsAnalyzing(true);
    setStages((prev) => [...prev, { ...stage, timestamp: Date.now() }]);

    if (stage.stage === "complete") {
      setTimeout(() => {
        setIsAnalyzing(false);
        setStages([]);
      }, COMPLETION_DELAY_MS);
    }
  };

  const clearStages = () => {
    setStages([]);
    setIsAnalyzing(false);
  };

  return (
    <MarketingProgressContext.Provider value={{ stages, isAnalyzing, addStage, clearStages }}>
      {children}
    </MarketingProgressContext.Provider>
  );
}

export function useMarketingProgress() {
  const context = useContext(MarketingProgressContext);
  if (!context) {
    throw new Error("useMarketingProgress must be used within MarketingProgressProvider");
  }
  return context;
}
