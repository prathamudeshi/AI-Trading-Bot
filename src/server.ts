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
        if (!prompt) {
          return new Response(JSON.stringify({ error: "prompt is required" }), {
            status: 400,
            headers: { "content-type": "application/json" },
          });
        }
        const answer = await runPromptAgent(prompt);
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

    if (
      req.method === "GET" &&
      (url.pathname === "/" || url.pathname === "/index.html")
    ) {
      return new Response(Bun.file("public/index.html"));
    }
    if (req.method === "GET" && url.pathname.startsWith("/public/")) {
      return new Response(Bun.file(url.pathname.slice(1)));
    }
    return new Response("Not found", { status: 404 });
  },
});

logger.info({ port: server.port }, "HTTP server started");
