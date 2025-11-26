"use client";

import type { MarketingMomentResponse } from "@/lib/ai/tools/marketing-moment-analyzer";
import { cn } from "@/lib/utils";

type Recommendation = "GREEN" | "YELLOW" | "RED";

const recommendationConfig: Record<
  Recommendation,
  { label: string; className: string; icon: string }
> = {
  GREEN: {
    label: "Go",
    className:
      "bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300",
    icon: "checkmark",
  },
  YELLOW: {
    label: "Monitor",
    className:
      "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-300",
    icon: "clock",
  },
  RED: {
    label: "Hold",
    className: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300",
    icon: "x",
  },
};

function ScoreBar({ score }: { score: number }) {
  const getColor = () => {
    if (score >= 70) return "bg-green-500";
    if (score >= 40) return "bg-yellow-500";
    return "bg-red-500";
  };

  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 rounded-full bg-muted">
        <div
          className={cn("h-2 rounded-full transition-all", getColor())}
          style={{ width: `${score}%` }}
        />
      </div>
      <span className="text-sm font-medium text-foreground">{score}</span>
    </div>
  );
}

function AnalysisDimension({
  label,
  score,
  insight,
}: {
  label: string;
  score: number;
  insight: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          {label}
        </span>
        <span
          className={cn(
            "text-xs font-medium px-1.5 py-0.5 rounded",
            score > 0
              ? "bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300"
              : score < 0
                ? "bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300"
                : "bg-muted text-muted-foreground"
          )}
        >
          {score > 0 ? "+" : ""}
          {score}
        </span>
      </div>
      <p className="text-sm text-muted-foreground line-clamp-2">{insight}</p>
    </div>
  );
}

export function MarketingMomentResult({
  result,
}: {
  result: MarketingMomentResponse;
}) {
  const config = recommendationConfig[result.recommendation];

  return (
    <div className="space-y-4 p-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-foreground truncate">
            {result.topic}
          </h3>
          <p className="text-sm text-muted-foreground mt-1">{result.summary}</p>
        </div>
        <span
          className={cn(
            "shrink-0 px-3 py-1.5 rounded-full text-sm font-semibold",
            config.className
          )}
        >
          {config.label}
        </span>
      </div>

      {/* Score Bar */}
      <ScoreBar score={result.score} />

      {/* Analysis Grid */}
      <div className="grid grid-cols-2 gap-3">
        <AnalysisDimension
          label="Trends"
          score={result.analysis.trends.score}
          insight={result.analysis.trends.insight}
        />
        <AnalysisDimension
          label="Sentiment"
          score={result.analysis.sentiment.score}
          insight={result.analysis.sentiment.insight}
        />
        <AnalysisDimension
          label="Competition"
          score={result.analysis.competition.score}
          insight={result.analysis.competition.insight}
        />
        <AnalysisDimension
          label="Risks"
          score={result.analysis.risks.score}
          insight={result.analysis.risks.insight}
        />
      </div>

      {/* Action */}
      <div className="rounded-lg bg-muted/50 p-3">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
          Recommended Action
        </p>
        <p className="text-sm text-foreground">{result.action}</p>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Best window: {result.bestTimeWindow}</span>
        <span>
          {new Date(result.analyzedAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
      </div>
    </div>
  );
}
