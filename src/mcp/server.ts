import { kiteService } from "@src/kite/kiteService";
import { logger } from "@src/logger";
import { OrderInputSchema, checkRiskGuards } from "@src/risk/risk";

// Minimal MCP over stdio: read JSON lines from stdin, write JSON lines to stdout
// Protocol: { id: string, method: string, params?: any }
// Responses: { id: string, result?: any, error?: { message: string } }

type RequestMessage = { id: string; method: string; params?: unknown };

async function handleMessage(raw: string) {
  let msg: RequestMessage;
  try {
    msg = JSON.parse(raw);
  } catch (err) {
    logger.error({ err, raw }, "invalid JSON from client");
    return;
  }

  async function respond(payload: Record<string, unknown>) {
    process.stdout.write(JSON.stringify(payload) + "\n");
  }

  try {
    switch (msg.method) {
      case "health": {
        await respond({ id: msg.id, result: { ok: true } });
        break;
      }
      case "place_order": {
        const parsed = OrderInputSchema.parse(msg.params);
        checkRiskGuards(parsed);
        const order = await kiteService.placeOrder(parsed);
        await respond({ id: msg.id, result: order });
        break;
      }
      case "cancel_order": {
        const { order_id } = (msg.params as any) ?? {};
        if (!order_id) throw new Error("order_id is required");
        const res = await kiteService.cancelOrder(order_id);
        await respond({ id: msg.id, result: res });
        break;
      }
      case "get_orders": {
        const res = await kiteService.getOrders();
        await respond({ id: msg.id, result: res });
        break;
      }
      case "get_positions": {
        const res = await kiteService.getPositions();
        await respond({ id: msg.id, result: res });
        break;
      }
      default: {
        await respond({
          id: msg.id,
          error: { message: `unknown method ${msg.method}` },
        });
      }
    }
  } catch (err: any) {
    logger.error({ err }, "handler error");
    await respond({
      id: msg.id,
      error: { message: err?.message ?? "internal error" },
    });
  }
}

logger.info("MCP stdio server started. Listening on stdin.");

let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let idx: number;
  while ((idx = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, idx).trim();
    buffer = buffer.slice(idx + 1);
    if (line.length === 0) continue;
    void handleMessage(line);
  }
});

process.stdin.on("end", () => {
  logger.info("stdin ended; shutting down");
});


