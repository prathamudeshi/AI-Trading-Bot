import { z } from "zod";
import { config } from "@src/config";

export const OrderInputSchema = z.object({
  exchange: z.string().default("NSE"),
  tradingsymbol: z.string().min(1),
  transaction_type: z.enum(["BUY", "SELL"]),
  quantity: z.number().int().positive(),
  order_type: z.enum(["MARKET", "LIMIT", "SL", "SL-M"]).default("MARKET"),
  price: z.number().positive().optional(),
  product: z.enum(["CNC", "MIS", "NRML"]).default("CNC"),
  validity: z.enum(["DAY", "IOC"]).default("DAY"),
});

export type OrderInput = z.infer<typeof OrderInputSchema>;

export function checkRiskGuards(input: OrderInput): void {
  if (
    config.RISK_MAX_QTY_PER_ORDER &&
    input.quantity > config.RISK_MAX_QTY_PER_ORDER
  ) {
    throw new Error(
      `Quantity ${input.quantity} exceeds max per order ${config.RISK_MAX_QTY_PER_ORDER}`
    );
  }
  if (
    config.RISK_WHITELIST_ARRAY.length > 0 &&
    !config.RISK_WHITELIST_ARRAY.includes(input.tradingsymbol)
  ) {
    throw new Error(`Symbol ${input.tradingsymbol} not whitelisted`);
  }
  if (
    config.RISK_MAX_ORDER_VALUE &&
    input.price &&
    input.price * input.quantity > config.RISK_MAX_ORDER_VALUE
  ) {
    throw new Error(
      `Order value exceeds max of ${config.RISK_MAX_ORDER_VALUE}`
    );
  }
}


