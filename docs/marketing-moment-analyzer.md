# Marketing Moment Analyzer

## What It Does

This tool answers one question: **"Is right now a good time to post about [topic] on X/Twitter?"**

It queries live X/Twitter data through Grok's API and returns a scored recommendation (GREEN/YELLOW/RED) based on current trends, sentiment, competitor activity, and risks.

---

## How It Works

```
User asks timing question
        ↓
Chatbot detects intent, calls tool
        ↓
Tool sends 4 parallel queries to Grok API
   ├── Trends (post volume, hashtags, influencers)
   ├── Sentiment (mood, emotions, shifts)
   ├── Competition (competitor posts, campaigns)
   └── Risks (controversies, regulatory news)
        ↓
Each query returns signals (e.g., TRENDING_HIGH, SENTIMENT_WARM)
        ↓
Signals are weighted and summed (base score: 50)
        ↓
Final score determines recommendation
   • 70-100 = GREEN (post now)
   • 40-69  = YELLOW (wait and monitor)
   • 0-39   = RED (hold off)
```

---

## Example Prompts

Just ask naturally:

- "Is it a good time to open a coffee shop in Detroit?"
- "Should I launch my AI startup now?"
- "Is now good for posting about electric vehicles?"
- "We're launching recycled sneakers in NYC tonight—safe to announce?"

The chatbot automatically extracts the topic and context.

---

## Understanding the Score

### What Each Dimension Measures

| Dimension | What It Checks | Good Signals | Bad Signals |
|-----------|---------------|--------------|-------------|
| **Trends** | Is the topic hot? | TRENDING_HIGH, FRESH_NEWS | TRENDING_DROP |
| **Sentiment** | Is the mood positive? | SENTIMENT_POSITIVE | SENTIMENT_NEGATIVE |
| **Competition** | Are competitors quiet? | COMPETITOR_SILENT | COMPETITOR_SPIKE |
| **Risks** | Any controversies? | RISK_NONE | RISK_CRISIS |

### Signal Weights (Strongest Impact)

**Biggest boosts:** TRENDING_SURGE (+20), SENTIMENT_POSITIVE (+15), COMPETITOR_SILENT (+12)

**Biggest penalties:** RISK_CRISIS (-20), TRENDING_DROP (-12), COMPETITOR_DOMINATING (-12)

---

## For Developers

### Modifying Signal Weights

Edit `SIGNAL_WEIGHTS` in `lib/ai/tools/marketing-moment-analyzer.ts`:

```typescript
const SIGNAL_WEIGHTS: Record<QueryKey, Record<string, number>> = {
  trends: {
    TRENDING_SURGE: 20,  // Change these values
    TRENDING_HIGH: 15,
    // ...
  },
  // ...
};
```

### Changing Recommendation Thresholds

In the `evaluateMarketingMoment` function:

```typescript
const recommendation: Recommendation =
  totalScore >= 70 ? "GREEN" :   // Adjust 70 for stricter/looser GREEN
  totalScore >= 40 ? "YELLOW" :  // Adjust 40 for stricter/looser YELLOW
  "RED";
```

### Adding New Signals

1. Add the signal name to `SIGNAL_WEIGHTS[dimension]`
2. Add it to the "Valid signal strings" list in `QUERY_BLUEPRINTS`
3. Grok will start returning it when relevant

---

## Troubleshooting

### "xAI API is currently overloaded"

The Grok API has rate limits. Wait a few minutes and try again.

### "Request timed out"

Each query has different timeouts based on complexity:
- **Trends**: 16 seconds (complex pattern searches across post volume, hashtags, influencer activity)
- **Sentiment**: 12 seconds (emotion analysis and mood detection)
- **Competition/Risks**: 10 seconds (specific brand or incident searches)

The tool returns partial results if some queries timeout. Trends takes longest because it analyzes broad patterns.

### Tool not triggering

The chatbot uses semantic matching. Try rephrasing with timing-related words like "right now", "should I post", "good time to", "launch today".

### All dimensions show "No data"

Check that `XAI_API_KEY` is set in your environment. The tool falls back to YELLOW recommendation when API calls fail.

---

## File Locations

- **Tool implementation**: `lib/ai/tools/marketing-moment-analyzer.ts`
- **Progress UI**: `components/marketing-progress.tsx`
- **State management**: `hooks/use-marketing-progress.tsx`
- **System prompt**: `lib/ai/prompts.ts` (marketingMomentPrompt)
