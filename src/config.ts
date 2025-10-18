import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const ConfigSchema = z.object({
  KITE_API_KEY: z.string().min(1, "KITE_API_KEY is required"),
  KITE_ACCESS_TOKEN: z.string().min(1, "KITE_ACCESS_TOKEN is required"),
  LOG_LEVEL: z.string().default("info"),
  GEMINI_MODEL: z.string().default("gemini-2.5-flash"),
  GEMINI_API_KEY: z.string().min(1, "GEMINI_API_KEY is required"),
  // Risk
  RISK_MAX_ORDER_VALUE: z
    .string()
    .default("200000")
    .transform((v) => Number(v)),
  RISK_MAX_QTY_PER_ORDER: z
    .string()
    .default("500")
    .transform((v) => Number(v)),
  RISK_MAX_DAILY_ORDERS: z
    .string()
    .default("50")
    .transform((v) => Number(v)),
  RISK_WHITELIST_SYMBOLS: z.string().default(""),
});

const parsed = ConfigSchema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues
    .map((i) => `${i.path.join(".")}: ${i.message}`)
    .join("; ");
  throw new Error(`Invalid configuration: ${issues}`);
}

export type AppConfig = z.infer<typeof ConfigSchema> & {
  RISK_WHITELIST_ARRAY: string[];
};

const whitelist = parsed.data.RISK_WHITELIST_SYMBOLS
  ? parsed.data.RISK_WHITELIST_SYMBOLS.split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  : [];

export const config: AppConfig = {
  ...parsed.data,
  RISK_WHITELIST_ARRAY: whitelist,
} as AppConfig;
