import { logger } from "@src/logger";
import { config } from "@src/config";
import { runPromptAgent } from "@src/bridge/agent";

// Manual bridge: send stdin JSON-RPC-ish to MCP server's stdin via child process
// And expose small CLI to send commands.

type BridgeRequest = { id: string; method: string; params?: unknown };

async function send(method: string, params?: unknown) {
  const { spawn } = await import("node:child_process");
  const cp = spawn(process.execPath, ["run", "src/mcp/server.ts"], {
    stdio: ["pipe", "pipe", "inherit"],
  });
  const req: BridgeRequest = { id: `${Date.now()}`, method, params };

  return await new Promise((resolve, reject) => {
    cp.stdout.setEncoding("utf8");
    let buffer = "";
    const tryParseLines = () => {
      let idx: number;
      while ((idx = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, idx).trim();
        buffer = buffer.slice(idx + 1);
        if (!line) continue;
        try {
          const parsed = JSON.parse(line);
          if (
            parsed &&
            typeof parsed === "object" &&
            "id" in parsed &&
            ("result" in parsed || "error" in parsed)
          ) {
            resolve(parsed);
            cp.kill();
            return;
          }
        } catch (_) {
          // ignore non-JSON log lines
        }
      }
    };
    cp.stdout.on("data", (chunk) => {
      buffer += chunk;
      tryParseLines();
    });
    cp.on("error", reject);
    cp.on("exit", () => {
      // If we exit without having resolved, attempt final parse
      tryParseLines();
      reject(new Error("MCP server exited without response"));
    });
    cp.stdin.write(JSON.stringify(req) + "\n");
    cp.stdin.end();
  });
}

async function main() {
  const arg = process.argv[2] ?? "health";
  switch (arg) {
    case "health": {
      const res = await send("health");
      logger.info({ res }, "bridge health");
      break;
    }
    case "place": {
      const side = process.argv[3];
      const symbol = process.argv[4];
      const qty = Number(process.argv[5] ?? 1);
      if (!side || !["BUY", "SELL"].includes(side)) {
        throw new Error(
          "Usage: bun run dev:bridge place <BUY|SELL> <SYMBOL> [QTY]"
        );
      }
      if (!symbol)
        throw new Error(
          "Usage: bun run dev:bridge place <BUY|SELL> <SYMBOL> [QTY]"
        );
      const res = await send("place_order", {
        exchange: "NSE",
        tradingsymbol: symbol,
        transaction_type: side,
        quantity: qty,
        order_type: "MARKET",
        product: "CNC",
        validity: "DAY",
      });
      logger.info({ res }, "bridge place result");
      break;
    }
    case "ask":
    case "prompt": {
      const prompt = process.argv.slice(3).join(" ").trim();
      if (!prompt) {
        throw new Error(
          "Usage: bun run dev:bridge ask <your question or instruction>"
        );
      }
      const answer = await runPromptAgent(prompt);
      logger.info({ answer }, "agent answer");
      break;
    }
    default:
      logger.info(
        "Commands: health | place <BUY|SELL> <SYMBOL> [QTY] | ask <PROMPT>"
      );
  }
}

void main();
