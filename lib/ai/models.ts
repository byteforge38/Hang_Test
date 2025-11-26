export const DEFAULT_CHAT_MODEL: string = "chat-model";

export type ChatModel = {
  id: string;
  name: string;
  description: string;
};

export const chatModels: ChatModel[] = [
  {
    id: "chat-model",
    name: "Grok 3",
    description: "Advanced model with real-time X data access and tool support",
  },
  {
    id: "chat-model-reasoning",
    name: "Grok 4 Mini",
    description:
      "Uses advanced chain-of-thought reasoning for complex problems",
  },
];
