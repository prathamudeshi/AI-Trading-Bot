# kite-gemini-mcp

## Web UI (Chat-like)

- Set env vars: `GEMINI_API_KEY`, `KITE_API_KEY`, `KITE_ACCESS_TOKEN` (and optional risk envs)
- Start server:

```bash
bun run web
```

- Open `http://localhost:3000` and chat. The agent may call MCP tools (place orders, get positions) when the prompt requires it.

## CLI

- Ask:

```bash
bun run dev:bridge ask What are my positions?
```

- Place order (explicit side required):

```bash
bun run dev:bridge place BUY INFY 1
```
