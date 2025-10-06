# Architecture

## Components

- `src/kite/kiteService.ts`

  - Wraps KiteConnect client
  - `placeOrder`, `cancelOrder`, `getOrders`, `getPositions`
  - Tracks daily order count with `RISK_MAX_DAILY_ORDERS`

- `src/risk/risk.ts`

  - zod `OrderInputSchema` validation
  - `checkRiskGuards`: quantity cap, order value cap, whitelist

- `src/mcp/server.ts`

  - Minimal JSON-over-stdio MCP server
  - Methods: `health`, `place_order`, `cancel_order`, `get_orders`, `get_positions`
  - Reads newline-delimited JSON from stdin; writes newline-delimited JSON to stdout

- `src/bridge/geminiBridge.ts`

  - Spawns MCP server via Bun (`bun run`)
  - Sends one request, resolves on the first valid MCP response line
  - Ignores non-JSON log lines

- `src/config.ts`

  - Loads env with dotenv, validates via zod
  - Parses whitelist into array

- `src/logger.ts`
  - pino logger with pretty transport unless `NODE_ENV=production`

## Data flow

Client → MCP stdio server → Kite service → Kite Connect API
↘ risk checks (validation/limits)


