import { config } from "@src/config";

export type BridgeRequest = { id: string; method: string; params?: unknown };
export type ToolResult = { name: string; result?: unknown; error?: string };

// Formatting functions for tool results
function formatHoldings(holdings: any): string {
  if (!Array.isArray(holdings) || holdings.length === 0) {
    return "📊 **Holdings**: No equity holdings found";
  }

  let result = "📊 **Your Equity Holdings:**\n\n";

  holdings.forEach((holding: any) => {
    const pnl = holding.pnl || 0;
    const pnlColor = pnl >= 0 ? "🟢" : "🔴";
    const pnlSign = pnl >= 0 ? "+" : "";

    result += `**${holding.tradingsymbol}** (${holding.exchange})\n`;
    result += `• Quantity: ${holding.quantity}\n`;
    result += `• Avg Price: ₹${holding.average_price?.toFixed(2) || "0.00"}\n`;
    result += `• Current Price: ₹${holding.last_price?.toFixed(2) || "0.00"}\n`;
    result += `• P&L: ${pnlColor} ${pnlSign}₹${Math.abs(pnl).toFixed(2)}\n`;
    result += `• Day Change: ${
      holding.day_change_percentage?.toFixed(2) || "0.00"
    }%\n\n`;
  });

  return result;
}

function formatOrders(orders: any): string {
  if (!Array.isArray(orders) || orders.length === 0) {
    return "📋 **Orders**: No orders found";
  }

  let result = "📋 **Your Orders:**\n\n";

  orders.slice(0, 10).forEach((order: any) => {
    // Show only first 10 orders
    const status = order.status || "UNKNOWN";
    const statusEmoji =
      {
        COMPLETE: "✅",
        REJECTED: "❌",
        CANCELLED: "🚫",
        OPEN: "⏳",
        "TRIGGER PENDING": "⏳",
      }[status] || "❓";

    result += `${statusEmoji} **${order.tradingsymbol}** (${order.exchange})\n`;
    result += `• ${order.transaction_type} ${order.quantity} @ ₹${
      order.price || "Market"
    }\n`;
    result += `• Status: ${status}\n`;
    result += `• Order ID: ${order.order_id}\n\n`;
  });

  if (orders.length > 10) {
    result += `... and ${orders.length - 10} more orders`;
  }

  return result;
}

function formatOrderPlacement(order: any): string {
  const orderId = order.order_id || "Unknown";
  return `✅ **Order Placed Successfully!**\n• Order ID: ${orderId}\n• Status: ${
    order.status || "PENDING"
  }`;
}

function formatOrderCancellation(result: any): string {
  return `🚫 **Order Cancelled Successfully!**\n• Order ID: ${
    result.order_id || "Unknown"
  }`;
}

export async function send(method: string, params?: unknown) {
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
      tryParseLines();
      reject(new Error("MCP server exited without response"));
    });
    cp.stdin.write(JSON.stringify(req) + "\n");
    cp.stdin.end();
  });
}

export async function runPromptAgent(
  userPrompt: string,
  conversation: any[] = []
) {
  const { GoogleGenerativeAI } = (await import("@google/generative-ai")) as any;
  const genAI = new GoogleGenerativeAI(config.GEMINI_API_KEY as any);
  const model = genAI.getGenerativeModel({
    model: config.GEMINI_MODEL,
    tools: [
      {
        functionDeclarations: [
          {
            name: "place_order",
            description:
              "Place an order via broker. Use only when the user explicitly instructs or when the prompt clearly implies execution under risk constraints.",
            parameters: {
              type: "OBJECT",
              properties: {
                exchange: { type: "STRING", enum: ["NSE", "BSE", "NFO"] },
                tradingsymbol: { type: "STRING" },
                transaction_type: { type: "STRING", enum: ["BUY", "SELL"] },
                quantity: { type: "NUMBER" },
                order_type: {
                  type: "STRING",
                  enum: ["MARKET", "LIMIT", "SL", "SL-M"],
                },
                price: { type: "NUMBER" },
                product: { type: "STRING", enum: ["CNC", "MIS", "NRML"] },
                validity: { type: "STRING", enum: ["DAY", "IOC"] },
              },
              required: [
                "exchange",
                "tradingsymbol",
                "transaction_type",
                "quantity",
                "order_type",
                "product",
              ],
            },
          },
          {
            name: "get_orders",
            description: "Fetch all orders",
            parameters: { type: "OBJECT", properties: {}, required: [] },
          },
          {
            name: "get_holdings",
            description: "Fetch current equity holdings",
            parameters: { type: "OBJECT", properties: {}, required: [] },
          },
          {
            name: "cancel_order",
            description: "Cancel an order by id",
            parameters: {
              type: "OBJECT",
              properties: { order_id: { type: "STRING" } },
              required: ["order_id"],
            },
          },
        ],
      },
    ],
    systemInstruction: {
      role: "system",
      parts: [
        {
          text: "You are a trading assistant with access to MCP tools. Answer questions directly when possible. Only place orders when explicitly instructed or clearly implied. Never assume BUY as default; require explicit side. Respect risk constraints implicitly.",
        },
      ],
    },
    generationConfig: { temperature: 0.2 },
  });

  // Build conversation history for context
  const contents = [];

  // Add conversation history (excluding the current prompt)
  for (const msg of conversation) {
    if (msg.role === "user" || msg.role === "assistant") {
      contents.push({
        role: msg.role === "user" ? "user" : "model",
        parts: [{ text: msg.content }],
      });
    }
  }

  // Add the current user prompt
  contents.push({ role: "user", parts: [{ text: userPrompt }] });

  const response = await model.generateContent({
    contents,
  });

  const toolCalls: { name: string; args: any }[] = [];
  const candidates = (response as any).response?.candidates ?? [];
  for (const c of candidates) {
    const parts = c.content?.parts ?? [];
    for (const p of parts) {
      if (p.functionCall && p.functionCall.name) {
        toolCalls.push({
          name: p.functionCall.name,
          args: p.functionCall.args ?? {},
        });
      }
    }
  }

  const toolResults: ToolResult[] = [];
  if (toolCalls.length > 0) {
    for (const call of toolCalls) {
      try {
        const rpcRes: any = await send(call.name, call.args ?? {});
        if (rpcRes.error)
          toolResults.push({ name: call.name, error: rpcRes.error.message });
        else toolResults.push({ name: call.name, result: rpcRes.result });
      } catch (err: any) {
        toolResults.push({
          name: call.name,
          error: err?.message ?? String(err),
        });
      }
    }

    // Format tool results for user display
    const formattedResults = toolResults.map((t) => {
      if (t.error) {
        return `${t.name}: Error - ${t.error}`;
      }

      // Format specific tool results
      switch (t.name) {
        case "get_holdings":
          return formatHoldings(t.result);
        case "get_orders":
          return formatOrders(t.result);
        case "place_order":
          return formatOrderPlacement(t.result);
        case "cancel_order":
          return formatOrderCancellation(t.result);
        default:
          return `${t.name}: Success`;
      }
    });

    return {
      message: formattedResults.join("\n\n"),
      tools: toolResults,
    } as const;
  }

  const text = (response as any).response?.text?.() ?? "";
  return { message: text, tools: [] } as const;
}
