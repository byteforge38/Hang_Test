import { tool, type UIMessageStreamWriter } from "ai";
import { z } from "zod";
import type { ChatMessage } from "@/lib/types";

type QueryKey = "trends" | "sentiment" | "competition" | "risks";
type Recommendation = "GREEN" | "YELLOW" | "RED";

type DimensionResult = {
  score: number;
  insight: string;
};

export type MarketingMomentResponse = {
  score: number;
  recommendation: Recommendation;
  summary: string;
  analysis: Record<QueryKey, DimensionResult>;
  action: string;
  bestTimeWindow: string;
  topic: string;
  analyzedAt: string;
};

const BASE_SCORE = 50;
const API_URL = "https://api.x.ai/v1/chat/completions";
const DEFAULT_MODEL = process.env.MARKETING_MOMENT_MODEL ?? "grok-2";

// Per-query timeouts (trends needs more time for complex pattern searches)
const QUERY_TIMEOUTS: Record<QueryKey, number> = {
  trends: 16000,      // 16s - Most complex (broad pattern analysis)
  sentiment: 12000,   // 12s - Medium complexity (emotion analysis)
  competition: 10000, // 10s - Faster (specific brand searches)
  risks: 10000,       // 10s - Faster (specific incident searches)
};

const RECOMMENDATION_CONFIG: Record<Recommendation, { time: string; tone: string }> = {
  GREEN: { time: "Next 1-2 hours", tone: "Strong opportunity" },
  YELLOW: { time: "3-6 hours after monitoring", tone: "Mixed signals" },
  RED: { time: "Re-evaluate in 6-12 hours", tone: "High risk moment" },
};

const SIGNAL_WEIGHTS: Record<QueryKey, Record<string, number>> = {
  trends: {
    TRENDING_SURGE: 20, TRENDING_HIGH: 15, TRENDING_STEADY: 8,
    TRENDING_LOW: -6, TRENDING_DROP: -12,
    INFLUENCER_SUPPORT: 6, INFLUENCER_PUSHBACK: -8,
    FRESH_NEWS: 10, TRENDING_UNKNOWN: 0, DATA_GAP: -2,
  },
  sentiment: {
    SENTIMENT_POSITIVE: 15, SENTIMENT_WARM: 10, SENTIMENT_NEUTRAL: 4,
    SENTIMENT_MIXED: 2, SENTIMENT_NEGATIVE: -12, SENTIMENT_VOLATILE: -8,
    SENTIMENT_UNKNOWN: 0, DATA_GAP: -2,
  },
  competition: {
    COMPETITOR_SILENT: 12, COMPETITOR_LIGHT: 6, COMPETITOR_ACTIVE: -4,
    COMPETITOR_SPIKE: -8, COMPETITOR_DOMINATING: -12,
    COMPETITOR_UNKNOWN: 0, DATA_GAP: -2,
  },
  risks: {
    RISK_NONE: 5, RISK_MINOR: -6, RISK_SENSITIVE: -12, RISK_CRISIS: -20,
    POTENTIAL_BACKLASH: -10, REGULATORY_SCRUTINY: -8,
    RISK_UNKNOWN: -3, DATA_GAP: -3,
  },
};

const QUERY_BLUEPRINTS: { key: QueryKey; instructions: string }[] = [
  {
    key: "trends",
    instructions: `Search X (Twitter) RIGHT NOW for posts about "{{topic}}" from the LAST 6 HOURS.

Analyze the current trending status:
- Post volume and velocity changes in the last 6 hours
- Appearance on X trending topics or hashtags
- Notable accounts (>10K followers) discussing this
- Geographic concentration of activity

Return JSON like this example:
{
  "insight": "Posts about {{topic}} increased 40% in the last 3 hours, with tech influencers driving discussion",
  "signals": ["TRENDING_HIGH", "INFLUENCER_SUPPORT"]
}

Valid signal strings: TRENDING_SURGE, TRENDING_HIGH, TRENDING_STEADY, TRENDING_LOW, TRENDING_DROP, INFLUENCER_SUPPORT, INFLUENCER_PUSHBACK, FRESH_NEWS, TRENDING_UNKNOWN.`,
  },
  {
    key: "sentiment",
    instructions: `Analyze CURRENT sentiment on X (Twitter) about "{{topic}}" from posts in the LAST 3 HOURS.

Examine:
- Dominant emotions (excited, angry, skeptical, neutral)
- Ratio of positive vs negative posts
- Any sudden sentiment shifts
- Key phrases driving sentiment

Return JSON like this:
{
  "insight": "70% positive sentiment with excitement about new developments, but 20% expressing cost concerns",
  "signals": ["SENTIMENT_WARM"]
}

Valid signal strings: SENTIMENT_POSITIVE, SENTIMENT_WARM, SENTIMENT_NEUTRAL, SENTIMENT_MIXED, SENTIMENT_NEGATIVE, SENTIMENT_VOLATILE, SENTIMENT_UNKNOWN.`,
  },
  {
    key: "competition",
    instructions: `Search X RIGHT NOW for competitor activity in the "{{topic}}" space from the LAST 12 HOURS.

Look for:
- Posts from competitor brand accounts
- Product launches or announcements
- Share of voice in the conversation
- Competitor-related hashtags

Return JSON like this:
{
  "insight": "Starbucks posted 2 hours ago about new fall drinks, but no major competitor campaigns active",
  "signals": ["COMPETITOR_LIGHT"]
}

Valid signal strings: COMPETITOR_SILENT, COMPETITOR_LIGHT, COMPETITOR_ACTIVE, COMPETITOR_SPIKE, COMPETITOR_DOMINATING, COMPETITOR_UNKNOWN.`,
  },
  {
    key: "risks",
    instructions: `Scan X RIGHT NOW for risks, controversies, or sensitive events related to "{{topic}}" from the LAST 24 HOURS.

Look for:
- Regulatory news or government statements
- Safety incidents or recalls
- Public backlash or viral criticism
- Cultural sensitivities or trending controversies

Return JSON like this:
{
  "insight": "No major controversies, but minor discussion about environmental impact with 500 posts",
  "signals": ["RISK_MINOR"]
}

Valid signal strings: RISK_NONE, RISK_MINOR, RISK_SENSITIVE, RISK_CRISIS, POTENTIAL_BACKLASH, REGULATORY_SCRUTINY, RISK_UNKNOWN.`,
  },
];

const HIGHLIGHT_LABELS: Record<QueryKey, { positive: string; negative: string }> = {
  trends: { positive: "momentum looks favorable", negative: "momentum is cooling" },
  sentiment: { positive: "audience mood is upbeat", negative: "audience mood is cautious" },
  competition: { positive: "competitors are quiet", negative: "competitors are loud" },
  risks: { positive: "", negative: "risks need attention" },
};

function normalizeSignals(signals: unknown): string[] {
  if (!Array.isArray(signals)) return ["DATA_GAP"];

  return signals
    .filter((s): s is string => typeof s === "string")
    .map((s) => s.trim().toUpperCase().replace(/[^A-Z0-9_]+/g, "_"))
    .filter(Boolean);
}

function computeScore(key: QueryKey, signals: string[]): number {
  const weights = SIGNAL_WEIGHTS[key];
  return signals.reduce((sum, signal) => sum + (weights[signal] ?? 0), 0);
}

function buildSummary(
  recommendation: Recommendation,
  topic: string,
  analysis: Record<QueryKey, DimensionResult>
): string {
  const highlights: string[] = [];

  for (const [key, { score }] of Object.entries(analysis) as [QueryKey, DimensionResult][]) {
    const labels = HIGHLIGHT_LABELS[key];
    if (score > 0 && labels.positive) highlights.push(labels.positive);
    else if (score < 0 && labels.negative) highlights.push(labels.negative);
  }

  const tone = RECOMMENDATION_CONFIG[recommendation].tone;
  const detail = highlights.length > 0 ? highlights.slice(0, 2).join("; ") : "signal quality is limited";
  return `${tone} – ${detail} for ${topic}.`;
}

function buildAction(recommendation: Recommendation, analysis: Record<QueryKey, DimensionResult>): string {
  const { trends, sentiment, competition, risks } = analysis;

  if (recommendation === "GREEN") {
    return `Post now. Lean into the current buzz (${trends.insight}) and echo the positive mood (${sentiment.insight}). Mention the whitespace created by competitors (${competition.insight}) while steering clear of emerging concerns (${risks.insight}).`;
  }
  if (recommendation === "YELLOW") {
    return `Prep content but monitor feeds. Use the trend cues (${trends.insight}) while testing copy that addresses mixed sentiment (${sentiment.insight}). Watch competitors (${competition.insight}) and only publish once risks stabilize (${risks.insight}).`;
  }
  return `Hold off on publishing. Current risks (${risks.insight}) outweigh the upside. Keep listening for improvements in sentiment (${sentiment.insight}) and only re-enter when trend conditions change (${trends.insight}).`;
}

function fallbackResponse(topic: string, reason: string): MarketingMomentResponse {
  return {
    score: 45,
    recommendation: "YELLOW",
    summary: `Unable to query live signals (${reason}). Defaulting to cautious guidance.`,
    analysis: {
      trends: { score: 0, insight: "Live trend data unavailable." },
      sentiment: { score: 0, insight: "Sentiment signals unavailable." },
      competition: { score: 0, insight: "Competitor activity unknown." },
      risks: { score: 0, insight: "Risk indicators unavailable." },
    },
    action: "Monitor X dashboards manually and retry once connectivity is restored.",
    bestTimeWindow: RECOMMENDATION_CONFIG.RED.time,
    topic,
    analyzedAt: new Date().toISOString(),
  };
}

async function fetchGrokSignals(prompt: string, signal: AbortSignal) {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) throw new Error("Missing XAI_API_KEY");

  const response = await fetch(API_URL, {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: DEFAULT_MODEL,
      temperature: 0.3,
      messages: [
        { role: "system", content: "You are a real-time marketing intelligence bot with live access to X (Twitter) data. Only respond with valid JSON per the requested schema." },
        { role: "user", content: prompt },
      ],
      search_parameters: {
        mode: "on",
        sources: [{ type: "x" }],
        return_citations: false,
        max_search_results: 10,
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Grok API ${response.status}: ${errorText.slice(0, 200)}`);
  }

  const json = await response.json();
  const content = json?.choices?.[0]?.message?.content || "";

  if (!content) throw new Error("Empty response from Grok");

  try {
    const parsed = JSON.parse(content);
    const insight = (typeof parsed.insight === "string" ? parsed.insight : content).replace(/\s+/g, " ").trim() || "No insight available.";
    return { insight, signals: normalizeSignals(parsed.signals) };
  } catch {
    return { insight: content.replace(/\s+/g, " ").trim() || "No structured response.", signals: ["DATA_GAP"] };
  }
}

async function runQuery(
  blueprint: { key: QueryKey; instructions: string },
  topic: string,
  context?: string
): Promise<{ key: QueryKey; score: number; insight: string }> {
  const contextLine = context?.trim()
    ? `Marketing context: "${context.trim()}". Apply this context when interpreting live signals.`
    : "Marketing context: Not provided. Base your analysis on general topic activity.";
  const prompt = `${contextLine}\n\n${blueprint.instructions.replace(/{{topic}}/g, topic)}`;

  const controller = new AbortController();
  const timeoutMs = QUERY_TIMEOUTS[blueprint.key];
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const { insight, signals } = await fetchGrokSignals(prompt, controller.signal);
    return { key: blueprint.key, score: computeScore(blueprint.key, signals), insight };
  } catch (error: any) {
    const insight = error.message?.includes("429")
      ? "xAI API is currently overloaded. Try again in a few minutes."
      : error.message?.includes("aborted")
        ? "Request timed out. The API may be slow right now."
        : `Unable to fetch ${blueprint.key} data.`;
    return { key: blueprint.key, score: 0, insight };
  } finally {
    clearTimeout(timeout);
  }
}

async function evaluateMarketingMoment(
  topic: string,
  context?: string,
  dataStream?: UIMessageStreamWriter<ChatMessage>
): Promise<MarketingMomentResponse> {
  if (dataStream) {
    dataStream.write({
      type: "data-marketingProgress",
      data: { stage: "starting", insight: "Starting real-time analysis of X/Twitter data...", score: 0 },
    });
  }

  try {
    const results = await Promise.all(
      QUERY_BLUEPRINTS.map(async (blueprint) => {
        const result = await runQuery(blueprint, topic, context);
        if (dataStream) {
          dataStream.write({
            type: "data-marketingProgress",
            data: { stage: result.key, insight: result.insight, score: result.score },
          });
        }
        return result;
      })
    );

    const analysis: Record<QueryKey, DimensionResult> = {
      trends: { score: 0, insight: "No data." },
      sentiment: { score: 0, insight: "No data." },
      competition: { score: 0, insight: "No data." },
      risks: { score: 0, insight: "No data." },
    };
    for (const r of results) {
      analysis[r.key] = { score: r.score, insight: r.insight };
    }

    const totalScore = Math.max(0, Math.min(100, Math.round(
      BASE_SCORE + analysis.trends.score + analysis.sentiment.score + analysis.competition.score + analysis.risks.score
    )));

    const recommendation: Recommendation = totalScore >= 70 ? "GREEN" : totalScore >= 40 ? "YELLOW" : "RED";

    const response: MarketingMomentResponse = {
      score: totalScore,
      recommendation,
      summary: buildSummary(recommendation, topic, analysis),
      analysis,
      action: buildAction(recommendation, analysis),
      bestTimeWindow: RECOMMENDATION_CONFIG[recommendation].time,
      topic,
      analyzedAt: new Date().toISOString(),
    };

    if (dataStream) {
      dataStream.write({
        type: "data-marketingProgress",
        data: { stage: "complete", insight: response.summary, score: totalScore },
      });
    }

    return response;
  } catch (error: any) {
    console.error("[Marketing] Error:", error.message);
    return fallbackResponse(topic, error?.message ?? "unexpected error");
  }
}

export const analyzeMarketingMoment = ({ dataStream }: { dataStream: UIMessageStreamWriter<ChatMessage> }) =>
  tool({
    description: `Real-time X/Twitter marketing timing analyzer.

USE THIS TOOL when users ask questions about timing for business or marketing decisions, such as:
- "Is it a good time to open a coffee shop in Detroit?"
- "Should I launch my startup now?"
- "Is now good for posting about AI?"
- "When should I announce my product?"

This tool makes LIVE queries to X (Twitter) to analyze:
- Current trends and momentum
- Public sentiment
- Competitor activity
- Potential risks

Returns a scored 0-100 recommendation (GREEN/YELLOW/RED) with specific timing advice.

IMPORTANT: Extract the topic/business (e.g., "coffee shop", "AI startup") and location/context (e.g., "Detroit, MI", "tech industry") from the user's question.`,
    inputSchema: z.object({
      topic: z.string().min(1, "A topic or keyword is required.").describe(
        "The main topic, business type, or product to analyze. Examples: 'coffee shop', 'AI startup', 'electric vehicles'"
      ),
      context: z.string().max(400, "Context should be under 400 characters.").optional().describe(
        "Additional context like location, industry, target audience. Examples: 'Detroit, MI', 'targeting millennials', 'B2B SaaS'"
      ),
    }),
    execute: async ({ topic, context }) => {
      try {
        console.log("[Marketing Tool] Executing with:", { topic, context });
        const result = await evaluateMarketingMoment(topic.trim(), context?.trim(), dataStream);
        console.log("[Marketing Tool] Success:", result.recommendation, result.score);
        return result;
      } catch (error: any) {
        console.error("[Marketing Tool] Error:", error);
        return fallbackResponse(topic, error.message || "Unknown error");
      }
    },
  });
