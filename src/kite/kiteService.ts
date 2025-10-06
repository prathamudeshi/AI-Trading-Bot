import { KiteConnect } from "kiteconnect";
import { config } from "@src/config";
import { logger } from "@src/logger";

export type OrderParams = {
  exchange: "NSE" | "BSE" | "NFO" | string;
  tradingsymbol: string;
  transaction_type: "BUY" | "SELL";
  quantity: number;
  order_type: "MARKET" | "LIMIT" | "SL" | "SL-M";
  price?: number;
  product: "CNC" | "MIS" | "NRML" | string;
  validity?: "DAY" | "IOC" | string;
  tag?: string;
};

export class KiteService {
  private kc: InstanceType<typeof KiteConnect>;
  private dailyOrderCount = 0;

  constructor() {
    this.kc = new KiteConnect({ api_key: config.KITE_API_KEY });
    this.kc.setAccessToken(config.KITE_ACCESS_TOKEN);
  }

  public resetDailyCounters(): void {
    this.dailyOrderCount = 0;
  }

  public async placeOrder(params: OrderParams) {
    const maxDaily = Number(process.env.RISK_MAX_DAILY_ORDERS ?? "0");
    if (maxDaily && this.dailyOrderCount >= maxDaily) {
      throw new Error(
        `Daily order count limit reached: ${this.dailyOrderCount}/${maxDaily}`
      );
    }
    logger.info({ params }, "placing order request");
    const order = await this.kc.placeOrder("regular", {
      exchange: params.exchange,
      tradingsymbol: params.tradingsymbol,
      transaction_type: params.transaction_type,
      quantity: params.quantity,
      order_type: params.order_type,
      price: params.price,
      product: params.product,
      validity: params.validity ?? "DAY",
      tag: params.tag ?? "gemini-mcp",
    } as any);
    this.dailyOrderCount += 1;
    logger.info({ order_id: (order as any).order_id }, "order placed");
    return order;
  }

  public async cancelOrder(orderId: string) {
    return this.kc.cancelOrder("regular", orderId);
  }

  public async getOrders() {
    return this.kc.getOrders();
  }

  public async getPositions() {
    return this.kc.getPositions();
  }
}

export const kiteService = new KiteService();
