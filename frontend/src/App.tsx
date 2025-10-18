import React, { useEffect, useRef, useState } from "react";

type ChatMessage = {
  role: "user" | "assistant";
  text: string;
  tool?: string;
};

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [prompt, setPrompt] = useState("");
  const chatRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const value = prompt.trim();
    if (!value) return;

    const newMessages = [...messages, { role: "user" as const, text: value }];
    setMessages(newMessages);
    setPrompt("");

    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          prompt: value,
          conversation: newMessages.map((m) => ({
            role: m.role,
            content: m.text,
          })),
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        setMessages((m) => [
          ...m,
          { role: "assistant", text: `Error: ${errText}` },
        ]);
        return;
      }
      const data = await res.json();
      const next: ChatMessage[] = [];
      next.push({ role: "assistant", text: String(data.message || "") });
      if (Array.isArray(data.tools) && data.tools.length) {
        const toolSummary = data.tools
          .map((t: any) => (t.error ? `${t.name}: error` : `${t.name}: ok`))
          .join("; ");
        next.push({ role: "assistant", text: "Tools", tool: toolSummary });
      }
      setMessages((m) => [...m, ...next]);
    } catch (err: any) {
      setMessages((m) => [
        ...m,
        { role: "assistant", text: `Error: ${err?.message || err}` },
      ]);
    }
  }

  return (
    <div className="app">
      <header className="header">Trading Assistant</header>
      <main ref={chatRef} className="chat">
        {messages.map((m, i) => (
          <div className={`msg ${m.role}`} key={i}>
            <div className="role">{m.role === "user" ? "U" : "A"}</div>
            <div className="bubble">
              {m.text}
              {m.tool && (
                <>
                  <br />
                  <div className="tool">{m.tool}</div>
                </>
              )}
            </div>
          </div>
        ))}
      </main>
      <form className="input" onSubmit={onSubmit}>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Send a message..."
          rows={1}
        />
        <button type="submit">Send</button>
      </form>
    </div>
  );
}
