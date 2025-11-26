import { createXai } from "@ai-sdk/xai";
import {
  customProvider,
  extractReasoningMiddleware,
  wrapLanguageModel,
} from "ai";
import { isTestEnvironment } from "../constants";

const xaiApiKey = process.env.XAI_API_KEY;

if (!isTestEnvironment && !xaiApiKey) {
  console.warn("[providers] XAI_API_KEY is missing – model calls will fail.");
}

const xaiProvider = createXai({
  apiKey: xaiApiKey,
});

export const myProvider = isTestEnvironment
  ? (() => {
      const {
        artifactModel,
        chatModel,
        reasoningModel,
        titleModel,
      } = require("./models.mock");
      return customProvider({
        languageModels: {
          "chat-model": chatModel,
          "chat-model-reasoning": reasoningModel,
          "title-model": titleModel,
          "artifact-model": artifactModel,
        },
      });
    })()
  : customProvider({
      languageModels: {
        "chat-model": xaiProvider.languageModel("grok-3"),
        "chat-model-reasoning": wrapLanguageModel({
          model: xaiProvider.languageModel("grok-4-mini"),
          middleware: extractReasoningMiddleware({ tagName: "think" }),
        }),
        "title-model": xaiProvider.languageModel("grok-3"),
        "artifact-model": xaiProvider.languageModel("grok-3"),
      },
    });
