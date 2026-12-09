import { db } from "@/db";
import { analyses } from "@/db/schema";
import { analyzeMarket, generateCandles, parseCSV, type Candle, type DataSource } from "@/lib/trading";
import { apiError, getWorkspace, validateCandles, validateManual, validateMarket, validateStrategy } from "@/lib/server";

export async function POST(request: Request) {
  try {
    if (Number(request.headers.get("content-length") ?? 0) > 3_000_000) throw new Error("Analysis data is too large. Use up to 5,000 candles.");
    const body = await request.json();
    const { symbol, timeframe } = validateMarket(body.symbol, body.timeframe);
    const strategy = validateStrategy(body.strategy);
    if (!["live", "demo", "csv", "manual"].includes(body.source)) throw new Error("Choose a chart data source.");
    const source = body.source as DataSource;
    let candles: Candle[];
    if (source === "live") {
      // Live candles are pre-fetched on the client and sent as parsed OHLC rows
      candles = validateCandles(body.candles, Math.max(51, strategy.slowEma));
    } else if (source === "csv") {
      if (typeof body.rawCsv === "string") {
        candles = parseCSV(body.rawCsv);
      } else {
        candles = validateCandles(body.candles, Math.max(51, strategy.slowEma));
      }
    } else {
      candles = generateCandles(symbol, timeframe);
    }
    if (source === "demo" && strategy.slowEma > candles.length) throw new Error("Upload more candles for EMA periods above 96.");
    const manual = source === "manual" ? validateManual(body.manual) : undefined;
    const workspace = await getWorkspace();
    if (workspace.balance <= 0) throw new Error("Your paper balance is depleted. Reset your practice account to continue.");
    const result = analyzeMarket(candles, strategy, symbol, timeframe, source, workspace.balance, manual);
    if (result.stopLoss <= 0 || result.takeProfit <= 0) throw new Error("The calculated stop or target is invalid. Check ATR and reward ratio.");
    const [analysis] = await db.insert(analyses).values({ workspaceId: workspace.id, symbol, timeframe, strategyName: strategy.name, source, result }).returning();
    return Response.json(analysis);
  } catch (error) { return apiError(error); }
}
