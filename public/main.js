const chat = document.getElementById("chat");
const form = document.getElementById("form");
const textarea = document.getElementById("prompt");

function addMessage(role, text, tool) {
  const wrap = document.createElement("div");
  wrap.className = `msg ${role}`;
  const avatar = document.createElement("div");
  avatar.className = "role";
  avatar.textContent = role === "user" ? "U" : "A";
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  wrap.appendChild(avatar);
  wrap.appendChild(bubble);
  if (tool) {
    const t = document.createElement("div");
    t.className = "tool";
    t.textContent = tool;
    bubble.appendChild(document.createElement("br"));
    bubble.appendChild(t);
  }
  chat.appendChild(wrap);
  chat.scrollTop = chat.scrollHeight;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const prompt = textarea.value.trim();
  if (!prompt) return;
  addMessage("user", prompt);
  textarea.value = "";

  const res = await fetch("/api/ask", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ prompt }),
  });
  if (!res.ok) {
    const err = await res.text();
    addMessage("assistant", `Error: ${err}`);
    return;
  }
  const data = await res.json();
  addMessage("assistant", data.message || "");
  if (Array.isArray(data.tools) && data.tools.length) {
    const toolSummary = data.tools
      .map((t) => (t.error ? `${t.name}: error` : `${t.name}: ok`))
      .join("; ");
    addMessage("assistant", "Tools", toolSummary);
  }
});
