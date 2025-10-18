# Setup

## Prerequisites

- Bun installed
- Zerodha Kite Connect API key
- Valid Kite access token

## Install

```
bun install
```

## Environment (.env)

```
KITE_API_KEY=your_api_key
KITE_ACCESS_TOKEN=your_access_token
LOG_LEVEL=info
GEMINI_MODEL=gemini-2.5-flash
RISK_MAX_ORDER_VALUE=200000
RISK_MAX_QTY_PER_ORDER=500
RISK_MAX_DAILY_ORDERS=50
RISK_WHITELIST_SYMBOLS=INFY,RELIANCE,TCS,HDFCBANK,SBIN
```

- Leave RISK_WHITELIST_SYMBOLS empty to allow any symbol.
- Tune limits for your risk appetite.

## First run

```
bun run src/index.ts
bun run src/mcp/server.ts
```

Then send:

```
{"id":"1","method":"health"}
```

## Windows notes

- If you saw "unable to determine transport target for pino-pretty", rerun `bun install`.


