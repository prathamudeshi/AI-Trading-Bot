import { config } from "@src/config";

export type BridgeRequest = { id: string; method: string; params?: unknown };
export type ToolResult = { name: string; result?: unknown; error?: string };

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

export async function runPromptAgent(userPrompt: string) {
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
            name: "get_positions",
            description: "Fetch current positions",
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

  const response = await model.generateContent({
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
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
    const summary = toolResults
      .map((t) => (t.error ? `${t.name}: error: ${t.error}` : `${t.name}: ok`))
      .join("; ");
    return { message: summary, tools: toolResults } as const;
  }

  const text = (response as any).response?.text?.() ?? "";
  return { message: text, tools: [] } as const;
}
