import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { workspaces } from "@/db/schema";
import { MARKETS, type Candle, type ManualReadings, type StrategyConfig, type Timeframe } from "@/lib/trading";

export const isUuid = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export async function getWorkspace() {
  const jar = await cookies();
  const id = jar.get("edgefx-workspace")?.value;
  if (isUuid(id)) {
    const [existing] = await db.select().from(workspaces).where(eq(workspaces.id, id)).limit(1);
    if (existing) return existing;
  }
  const [workspace] = await db.insert(workspaces).values({}).returning();
  jar.set("edgefx-workspace", workspace.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return workspace;
}
export function validateStrategy(value: unknown): StrategyConfig {
  if (!value || typeof value !== "object") throw new Error("A strategy is required.");
  const s = value as StrategyConfig;
  if (typeof s.name !== "string" || !s.name.trim() || s.name.length > 80) throw new Error("Give your strategy a name of 1–80 characters.");
  if (!["trend", "breakout", "reversal"].includes(s.style)) throw new Error("Choose a supported strategy template.");
  if (typeof s.notes !== "string" || s.notes.length > 3000) throw new Error("Strategy notes must be under 3,000 characters.");
  if (!Number.isInteger(s.fastEma) || !Number.isInteger(s.slowEma) || s.fastEma < 2 || s.slowEma > 200 || s.fastEma >= s.slowEma) throw new Error("EMA periods must be between 2 and 200, with the fast EMA below the slow EMA.");
  if (![s.rsiMin, s.rsiMax, s.riskPercent, s.rewardRatio].every(Number.isFinite) || s.rsiMin < 0 || s.rsiMax > 100 || s.rsiMin >= s.rsiMax || s.riskPercent < 0.1 || s.riskPercent > 5 || s.rewardRatio < 1 || s.rewardRatio > 10) throw new Error("Check your RSI range, risk (0.1–5%), and reward ratio (1–10).");
  if (![s.useTrend, s.useRsi, s.useLevel].every(v => typeof v === "boolean") || ![s.useTrend, s.useRsi, s.useLevel].some(Boolean)) throw new Error("Enable at least one strategy condition.");
  return { ...s, name: s.name.trim(), notes: s.notes.trim() };
}
export function validateMarket(symbol: unknown, timeframe: unknown) {
  if (typeof symbol !== "string" || !MARKETS.some(m => m.symbol === symbol)) throw new Error("Select a supported market.");
  if (typeof timeframe !== "string" || !["15m", "1H", "4H", "1D"].includes(timeframe)) throw new Error("Select a supported timeframe.");
  return { symbol, timeframe: timeframe as Timeframe };
}
export function validateCandles(value: unknown, minimum: number): Candle[] {
  if (!Array.isArray(value) || value.length < minimum || value.length > 5000) throw new Error(`Provide ${minimum}–5,000 OHLC candles for this strategy.`);
  let previous = -Infinity;
  for (const candle of value as Candle[]) {
    if (!candle || ![candle.time, candle.open, candle.high, candle.low, candle.close].every(Number.isFinite) || candle.time <= previous || Math.min(candle.open, candle.high, candle.low, candle.close) <= 0 || candle.high < Math.max(candle.open, candle.close) || candle.low > Math.min(candle.open, candle.close)) throw new Error("Invalid OHLC candles. Prices must be positive and timestamps must increase.");
    previous = candle.time;
  }
  return value as Candle[];
}
export function validateManual(value: unknown): ManualReadings {
  if (!value || typeof value !== "object") throw new Error("Enter your screenshot’s chart readings first.");
  const m = value as ManualReadings;
  if (![m.price, m.emaFast, m.emaSlow, m.atr, m.reference].every(n => Number.isFinite(n) && n > 0) || !Number.isFinite(m.rsi) || m.rsi < 0 || m.rsi > 100 || m.atr > m.price / 4) throw new Error("Check all six chart readings. RSI must be between 0 and 100, and ATR must be a price distance.");
  return m;
}
export function apiError(error: unknown) {
  console.error("Workspace request:", error);
  const message = error instanceof Error ? error.message : "Unable to complete this request.";
  const safe = !/relation|connect|postgres|constraint|syntax|database|ECONN/i.test(message);
  return Response.json({ error: safe ? message : "Your workspace is temporarily unavailable. Please try again." }, { status: safe ? 400 : 500 });
}
