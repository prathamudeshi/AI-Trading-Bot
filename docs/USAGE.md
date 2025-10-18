# Usage

## CLI bridge

- Health:

```
bun run src/bridge/geminiBridge.ts health
```

- Place order (BUY, MARKET, CNC by default):

```
bun run src/bridge/geminiBridge.ts place RELIANCE 1
```

## MCP stdio directly

Run server:

```
bun run src/mcp/server.ts
```

Then send one JSON line per request:

```
{"id":"1","method":"place_order","params":{"exchange":"NSE","tradingsymbol":"RELIANCE","transaction_type":"BUY","quantity":1,"order_type":"MARKET","product":"CNC","validity":"DAY"}}
```

## Environment switches

- LOG_LEVEL: debug|info|warn|error
- Set NODE_ENV=production for JSON logs (disables pretty transport)

## Risk guardrails

- RISK_MAX_ORDER_VALUE: rejects if price\*qty exceeds limit (if price provided)
- RISK_MAX_QTY_PER_ORDER: hard cap per order
- RISK_MAX_DAILY_ORDERS: hard cap per process/day counter
- RISK_WHITELIST_SYMBOLS: comma-separated whitelist (blank = no whitelist)

## Generate Presentation (PPT)

- Install dependency (already in repo lockfile, but run if needed):

```
bun add pptxgenjs
```

- Generate slides with required sections (Introduction, Objective, Literature Survey, Implementation, Future Scope):

```
bun run ppt
```

- Output file: `docs/Project_Presentation.pptx`
