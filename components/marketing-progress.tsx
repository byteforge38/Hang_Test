"use client";

import { useMarketingProgress } from "@/hooks/use-marketing-progress";
import { motion, AnimatePresence } from "framer-motion";

const stageConfig: Record<string, { icon: string; label: string }> = {
  starting: { icon: "🚀", label: "Starting analysis" },
  trends: { icon: "📊", label: "Analyzing trends" },
  sentiment: { icon: "💭", label: "Checking sentiment" },
  competition: { icon: "🏢", label: "Scanning competitors" },
  risks: { icon: "⚠️", label: "Evaluating risks" },
  complete: { icon: "✅", label: "Analysis complete" },
};

export function MarketingProgress() {
  const { stages, isAnalyzing } = useMarketingProgress();

  if (!isAnalyzing || stages.length === 0) {
    return null;
  }

  return (
    <div className="w-full max-w-3xl mx-auto px-4 py-2">
      <div className="bg-muted border border-border rounded-lg p-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="animate-pulse h-2 w-2 rounded-full bg-blue-500" />
          <span className="text-sm text-muted-foreground">Analyzing market conditions...</span>
        </div>

        <div className="space-y-2">
          <AnimatePresence mode="popLayout">
            {stages.map((stage) => {
              const config = stageConfig[stage.stage];
              const isComplete = stage.stage === "complete";

              return (
                <motion.div
                  key={`${stage.stage}-${stage.timestamp}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                  className={`flex items-start gap-3 p-2 rounded ${
                    isComplete
                      ? "bg-green-100 border border-green-300 dark:bg-green-900/20 dark:border-green-800/50"
                      : "bg-accent/50"
                  }`}
                >
                  <span className="text-lg">{config.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className={`text-sm font-medium ${
                        isComplete
                          ? "text-green-700 dark:text-green-400"
                          : "text-foreground"
                      }`}>
                        {config.label}
                      </span>
                      {stage.score !== undefined && (
                        <span className={`text-xs px-2 py-0.5 rounded ${
                          stage.score > 0
                            ? "bg-green-100 text-green-700 dark:bg-green-800/50 dark:text-green-300"
                            : stage.score < 0
                              ? "bg-red-100 text-red-700 dark:bg-red-800/50 dark:text-red-300"
                              : "bg-secondary text-muted-foreground"
                        }`}>
                          {stage.score > 0 ? "+" : ""}{stage.score}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                      {stage.insight}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
