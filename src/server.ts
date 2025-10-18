import { logger } from "@src/logger";
import { runPromptAgent } from "@src/bridge/agent";

const server = Bun.serve({
  port: Number(process.env.PORT ?? 3000),
  async fetch(req: Request) {
    const url = new URL(req.url);
    if (req.method === "POST" && url.pathname === "/api/ask") {
      try {
        const body = await req.json();
        const prompt = String(body?.prompt ?? "").trim();
        const conversation = body?.conversation || [];

        if (!prompt) {
          return new Response(JSON.stringify({ error: "prompt is required" }), {
            status: 400,
            headers: { "content-type": "application/json" },
          });
        }
        const answer = await runPromptAgent(prompt, conversation);
        return new Response(JSON.stringify(answer), {
          headers: { "content-type": "application/json" },
        });
      } catch (err: any) {
        logger.error({ err }, "api error");
        return new Response(
          JSON.stringify({ error: err?.message ?? "internal error" }),
          { status: 500, headers: { "content-type": "application/json" } }
        );
      }
    }

    // Serve React build (frontend/dist) in production
    if (req.method === "GET") {
      if (url.pathname === "/" || url.pathname === "/index.html") {
        const file = Bun.file("frontend/dist/index.html");
        if ((await file.exists()) as any) return new Response(file);
      }
      const possible = `frontend/dist${url.pathname}`;
      const file = Bun.file(possible);
      if ((await file.exists()) as any) return new Response(file);
      // Fallback to SPA index.html for unknown routes
      const fallback = Bun.file("frontend/dist/index.html");
      if ((await fallback.exists()) as any) return new Response(fallback);
    }
    return new Response("Not found", { status: 404 });
  },
});

logger.info({ port: server.port }, "HTTP server started");
