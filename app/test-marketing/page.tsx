"use client";

import { useState } from "react";

export default function TestMarketingPage() {
  const [status, setStatus] = useState("Ready to test");
  const [response, setResponse] = useState<any>(null);

  const testChat = async () => {
    try {
      setStatus("Testing...");
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: "test-" + Date.now(),
          message: {
            id: "msg-" + Date.now(),
            role: "user",
            parts: [
              {
                type: "text",
                text: "Is it a good time to launch a coffee shop in Seattle?",
              },
            ],
          },
          selectedChatModel: "chat-model-default",
          selectedVisibilityType: "private",
        }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        setStatus(`Error: ${res.status} - ${errorText}`);
        setResponse({ error: errorText });
        return;
      }

      setStatus("Success!");
      setResponse({ ok: true });
    } catch (error: any) {
      setStatus(`Exception: ${error.message}`);
      setResponse({ error: error.message });
    }
  };

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Marketing Tool Test</h1>
      <div className="space-y-4">
        <button
          onClick={testChat}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Test Marketing Query
        </button>
        <div>
          <strong>Status:</strong> {status}
        </div>
        {response && (
          <pre className="bg-gray-100 p-4 rounded overflow-auto">
            {JSON.stringify(response, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}
