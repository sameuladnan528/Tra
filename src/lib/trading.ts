export type Timeframe = "15m" | "1H" | "4H" | "1D";
export type DataSource = "live" | "demo" | "csv" | "manual";
export type StrategyStyle = "trend" | "breakout" | "reversal";
export type MarketCategory = "forex" | "crypto" | "stocks" | "commodities";

export interface Candle { time: number; open: number; high: number; low: number; close: number; volume: number }
export interface StrategyConfig {
  name: string; style: StrategyStyle; notes: string; fastEma: number; slowEma: number;
  rsiMin: number; rsiMax: number; useTrend: boolean; useRsi: boolean; useLevel: boolean;
  riskPercent: number; rewardRatio: number;
}
export interface ManualReadings { price: number; emaFast: number; emaSlow: number; rsi: number; atr: number; reference: number }
export interface AnalysisResult {
  signal: "BUY" | "SELL" | "WAIT"; direction: "long" | "short"; alignment: number;
  entry: number; stopLoss: number; takeProfit: number; lots: number; riskAmount: number;
  riskPercent: number; rewardRatio: number; stopPips: number; targetPips: number;
  emaFast: number; emaSlow: number; rsi: number; atr: number;
  conditions: { name: string; detail: string; passed: boolean; enabled: boolean }[];
  summary: string; source: DataSource; symbol: string; timeframe: Timeframe; strategyName: string;
}
export interface AnalysisRecord { id: string; symbol: string; timeframe: string; strategyName: string; source: string; result: AnalysisResult; createdAt: string }
export interface SavedStrategy { id: string; name: string; config: StrategyConfig; createdAt: string }
export interface PaperTrade {
  id: string; analysisId: string; symbol: string; direction: string; entry: number; stopLoss: number;
  takeProfit: number; lots: number; riskAmount: number; status: string; exitPrice: number | null;
  pnl: number | null; notes: string | null; createdAt: string; closedAt: string | null;
}
export interface Market {
  symbol: string; name: string; base: number; pip: number; digits: number; change: number;
  flag: string; category: MarketCategory; binanceSymbol?: string; contractSize?: number;
}

export const MARKETS: Market[] = [
  // ── Forex ──────────────────────────────────────────────────────────
  { symbol: "EUR/USD", name: "Euro / US Dollar",        base: 1.08482, pip: 0.0001, digits: 5, change:  0.28, flag: "🇪🇺", category: "forex" },
  { symbol: "GBP/USD", name: "British Pound / US Dollar",base: 1.27346, pip: 0.0001, digits: 5, change:  0.34, flag: "🇬🇧", category: "forex" },
  { symbol: "USD/JPY", name: "US Dollar / Japanese Yen", base: 157.632, pip: 0.01,   digits: 3, change: -0.16, flag: "🇯🇵", category: "forex" },
  { symbol: "AUD/USD", name: "Australian Dollar / USD",  base: 0.66524, pip: 0.0001, digits: 5, change:  0.21, flag: "🇦🇺", category: "forex" },
  { symbol: "USD/CHF", name: "US Dollar / Swiss Franc",  base: 0.89428, pip: 0.0001, digits: 5, change: -0.12, flag: "🇨🇭", category: "forex" },
  { symbol: "NZD/USD", name: "New Zealand Dollar / USD", base: 0.60871, pip: 0.0001, digits: 5, change:  0.19, flag: "🇳🇿", category: "forex" },
  { symbol: "USD/CAD", name: "US Dollar / Canadian Dollar",base:1.36542, pip: 0.0001, digits: 5, change: -0.08, flag: "🇨🇦", category: "forex" },
  { symbol: "EUR/GBP", name: "Euro / British Pound",     base: 0.85211, pip: 0.0001, digits: 5, change:  0.05, flag: "🇪🇺", category: "forex" },
  { symbol: "EUR/JPY", name: "Euro / Japanese Yen",      base: 170.983, pip: 0.01,   digits: 3, change:  0.14, flag: "🇪🇺", category: "forex" },
  { symbol: "GBP/JPY", name: "British Pound / Japanese Yen",base:198.42,pip: 0.01,   digits: 3, change:  0.22, flag: "🇬🇧", category: "forex" },
  // ── Crypto ─────────────────────────────────────────────────────────
  { symbol: "BTC/USD", name: "Bitcoin / US Dollar",      base: 67420,   pip: 1,      digits: 2, change:  1.84, flag: "₿",   category: "crypto", binanceSymbol: "BTCUSDT",  contractSize: 1 },
  { symbol: "ETH/USD", name: "Ethereum / US Dollar",     base: 3498,    pip: 0.1,    digits: 2, change:  2.11, flag: "Ξ",   category: "crypto", binanceSymbol: "ETHUSDT",  contractSize: 1 },
  { symbol: "BNB/USD", name: "BNB / US Dollar",          base: 598.4,   pip: 0.01,   digits: 2, change:  0.95, flag: "🟡",  category: "crypto", binanceSymbol: "BNBUSDT",  contractSize: 1 },
  { symbol: "SOL/USD", name: "Solana / US Dollar",       base: 172.3,   pip: 0.01,   digits: 2, change:  3.42, flag: "◎",   category: "crypto", binanceSymbol: "SOLUSDT",  contractSize: 1 },
  { symbol: "XRP/USD", name: "Ripple / US Dollar",       base: 0.5284,  pip: 0.0001, digits: 4, change:  1.27, flag: "✕",   category: "crypto", binanceSymbol: "XRPUSDT",  contractSize: 1 },
  { symbol: "ADA/USD", name: "Cardano / US Dollar",      base: 0.4621,  pip: 0.0001, digits: 4, change:  0.73, flag: "₳",   category: "crypto", binanceSymbol: "ADAUSDT",  contractSize: 1 },
  { symbol: "DOGE/USD",name: "Dogecoin / US Dollar",     base: 0.1583,  pip: 0.0001, digits: 4, change:  2.18, flag: "🐕",  category: "crypto", binanceSymbol: "DOGEUSDT", contractSize: 1 },
  { symbol: "AVAX/USD",name: "Avalanche / US Dollar",    base: 38.74,   pip: 0.01,   digits: 2, change:  1.65, flag: "🔺",  category: "crypto", binanceSymbol: "AVAXUSDT", contractSize: 1 },
  { symbol: "DOT/USD", name: "Polkadot / US Dollar",     base: 7.84,    pip: 0.001,  digits: 3, change: -0.42, flag: "⬤",  category: "crypto", binanceSymbol: "DOTUSDT",  contractSize: 1 },
  { symbol: "LINK/USD",name: "Chainlink / US Dollar",    base: 14.92,   pip: 0.001,  digits: 3, change:  1.08, flag: "⬡",  category: "crypto", binanceSymbol: "LINKUSDT", contractSize: 1 },
  { symbol: "LTC/USD", name: "Litecoin / US Dollar",     base: 84.21,   pip: 0.01,   digits: 2, change:  0.63, flag: "Ł",   category: "crypto", binanceSymbol: "LTCUSDT",  contractSize: 1 },
  { symbol: "SHIB/USD",name: "Shiba Inu / US Dollar",    base: 0.0000248,pip:0.0000001,digits: 8,change: 3.14, flag: "🐕‍🦺",category: "crypto", binanceSymbol: "SHIBUSDT", contractSize: 1 },
  { symbol: "UNI/USD", name: "Uniswap / US Dollar",      base: 10.43,   pip: 0.001,  digits: 3, change:  0.92, flag: "🦄",  category: "crypto", binanceSymbol: "UNIUSDT",  contractSize: 1 },
  { symbol: "NEAR/USD",name: "NEAR Protocol / US Dollar",base: 6.84,    pip: 0.001,  digits: 3, change:  1.37, flag: "Ⓝ",  category: "crypto", binanceSymbol: "NEARUSDT", contractSize: 1 },
  { symbol: "ARB/USD", name: "Arbitrum / US Dollar",     base: 1.08,    pip: 0.0001, digits: 4, change:  2.44, flag: "🌀",  category: "crypto", binanceSymbol: "ARBUSDT",  contractSize: 1 },
  { symbol: "OP/USD",  name: "Optimism / US Dollar",     base: 2.14,    pip: 0.0001, digits: 4, change:  1.76, flag: "🔴",  category: "crypto", binanceSymbol: "OPUSDT",   contractSize: 1 },
  { symbol: "PEPE/USD",name: "Pepe / US Dollar",         base: 0.0000131,pip:0.000000001,digits:9,change: 5.22,flag: "🐸", category: "crypto", binanceSymbol: "PEPEUSDT", contractSize: 1 },
  // ── Stocks (CFD-style, illustrative) ───────────────────────────────
  { symbol: "AAPL",    name: "Apple Inc.",                base: 189.84,  pip: 0.01,   digits: 2, change:  0.73, flag: "🍎",  category: "stocks", contractSize: 1 },
  { symbol: "TSLA",    name: "Tesla Inc.",                base: 174.60,  pip: 0.01,   digits: 2, change:  1.42, flag: "⚡",  category: "stocks", contractSize: 1 },
  { symbol: "NVDA",    name: "NVIDIA Corporation",        base: 875.40,  pip: 0.01,   digits: 2, change:  2.17, flag: "🟢",  category: "stocks", contractSize: 1 },
  { symbol: "MSFT",    name: "Microsoft Corporation",     base: 420.21,  pip: 0.01,   digits: 2, change:  0.58, flag: "🪟",  category: "stocks", contractSize: 1 },
  { symbol: "AMZN",    name: "Amazon.com Inc.",           base: 182.30,  pip: 0.01,   digits: 2, change:  0.94, flag: "📦",  category: "stocks", contractSize: 1 },
  { symbol: "GOOGL",   name: "Alphabet Inc.",             base: 171.95,  pip: 0.01,   digits: 2, change:  0.31, flag: "🔍",  category: "stocks", contractSize: 1 },
  { symbol: "META",    name: "Meta Platforms Inc.",       base: 503.12,  pip: 0.01,   digits: 2, change:  1.08, flag: "👥",  category: "stocks", contractSize: 1 },
  // ── Commodities ────────────────────────────────────────────────────
  { symbol: "XAU/USD", name: "Gold / US Dollar",         base: 2345.60, pip: 0.1,    digits: 2, change:  0.42, flag: "🥇",  category: "commodities", contractSize: 100 },
  { symbol: "XAG/USD", name: "Silver / US Dollar",       base: 29.84,   pip: 0.001,  digits: 3, change:  0.68, flag: "🥈",  category: "commodities", contractSize: 5000 },
  { symbol: "OIL/USD", name: "Crude Oil (WTI) / USD",    base: 78.42,   pip: 0.01,   digits: 2, change: -0.53, flag: "🛢️", category: "commodities", contractSize: 1000 },
  { symbol: "BRENT",   name: "Brent Crude Oil",          base: 82.74,   pip: 0.01,   digits: 2, change: -0.41, flag: "⚫",  category: "commodities", contractSize: 1000 },
  { symbol: "NGAS",    name: "Natural Gas",              base: 2.584,   pip: 0.001,  digits: 3, change: -1.24, flag: "🔥",  category: "commodities", contractSize: 10000 },
  { symbol: "COPPER",  name: "Copper",                   base: 4.512,   pip: 0.0001, digits: 4, change:  0.37, flag: "🟤",  category: "commodities", contractSize: 25000 },
];

export const MARKET_CATEGORIES: { key: MarketCategory; label: string; emoji: string }[] = [
  { key: "forex",       label: "Forex",       emoji: "💱" },
  { key: "crypto",      label: "Crypto",      emoji: "₿"  },
  { key: "stocks",      label: "Stocks",      emoji: "📈" },
  { key: "commodities", label: "Commodities", emoji: "🛢️" },
];

export const DEFAULT_STRATEGY: StrategyConfig = {
  name: "Trend continuation", style: "trend",
  notes: "Follow the EMA 20 / 50 trend. Confirm RSI between 45 and 70, with price holding above recent support. Enter when all rules align. Target 1:2.5 R/R.",
  fastEma: 20, slowEma: 50, rsiMin: 45, rsiMax: 70, useTrend: true, useRsi: true, useLevel: true, riskPercent: 1, rewardRatio: 2.5,
};
export const TEMPLATES: StrategyConfig[] = [
  DEFAULT_STRATEGY,
  { ...DEFAULT_STRATEGY, name: "Breakout momentum",  style: "breakout",  notes: "Wait for price to close beyond the previous 20-candle range, with EMA alignment and RSI momentum between 50 and 75.", rsiMin: 50, rsiMax: 75, rewardRatio: 3 },
  { ...DEFAULT_STRATEGY, name: "RSI mean reversion", style: "reversal",  notes: "Look for oversold RSI below 35 for long setups, or overbought RSI above 65 for shorts. Use ATR for the stop.", rsiMin: 20, rsiMax: 35, rewardRatio: 2 },
];
export function marketFor(symbol: string): Market { return MARKETS.find(m => m.symbol === symbol) ?? MARKETS[0]; }
export function formatPrice(value: number, symbol = "EUR/USD") { return value.toFixed(marketFor(symbol).digits); }
export function money(value: number) { return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 }).format(value); }

export function generateCandles(symbol = "EUR/USD", timeframe: Timeframe = "1H"): Candle[] {
  const market = marketFor(symbol);
  const steps = { "15m": 900000, "1H": 3600000, "4H": 14400000, "1D": 86400000 };
  const anchors = [0, 4, 1, 12, 9, 20, 17, 28, 22, 35, 31, 45, 39, 49, 44, 53];
  let seed = symbol.split("").reduce((a, c) => a * 31 + c.charCodeAt(0), 7) + timeframe.length * 13;
  const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const factor = market.pip;
  const start = market.base - 53 * factor;
  const candles: Candle[] = [];
  let previous = start;
  for (let i = 0; i < 96; i++) {
    const step = i / 95 * (anchors.length - 1);
    const index = Math.min(Math.floor(step), anchors.length - 2);
    const value = anchors[index] + (anchors[index + 1] - anchors[index]) * (step - index);
    const close = i === 95 ? market.base : start + (value + (random() - 0.5) * 5.8) * factor;
    const open  = previous + (random() - 0.5) * 1.2 * factor;
    candles.push({ time: Date.UTC(2026, 5, 18, 15) - (95 - i) * steps[timeframe], open, close,
      high: Math.max(open, close) + (0.7 + random() * 2.4) * factor,
      low:  Math.min(open, close) - (0.7 + random() * 2.4) * factor,
      volume: Math.round(120 + random() * 700 + Math.abs(close - open) / factor * 35),
    });
    previous = close;
  }
  return candles;
}
export function emaSeries(values: number[], period: number): number[] {
  const multiplier = 2 / (period + 1);
  return values.reduce<number[]>((out, price, i) => { out.push(i === 0 ? price : price * multiplier + out[i - 1] * (1 - multiplier)); return out; }, []);
}
export function rsiValue(values: number[], period = 14): number {
  let gains = 0, losses = 0;
  for (let i = 1; i <= period; i++) { const delta = values[i] - values[i - 1]; gains += Math.max(delta, 0); losses += Math.max(-delta, 0); }
  gains /= period; losses /= period;
  for (let i = period + 1; i < values.length; i++) { const delta = values[i] - values[i - 1]; gains = (gains * (period - 1) + Math.max(delta, 0)) / period; losses = (losses * (period - 1) + Math.max(-delta, 0)) / period; }
  return losses === 0 ? (gains === 0 ? 50 : 100) : 100 - 100 / (1 + gains / losses);
}
export function analyzeMarket(candles: Candle[], strategy: StrategyConfig, symbol: string, timeframe: Timeframe, source: DataSource, balance: number, manual?: ManualReadings): AnalysisResult {
  const closes  = candles.map(c => c.close);
  const last    = candles[candles.length - 1];
  const price   = manual?.price  ?? last.close;
  const fast    = manual?.emaFast ?? emaSeries(closes, strategy.fastEma).at(-1)!;
  const slow    = manual?.emaSlow ?? emaSeries(closes, strategy.slowEma).at(-1)!;
  const rsi     = manual?.rsi    ?? rsiValue(closes);
  const ranges  = candles.slice(1).map((c, i) => Math.max(c.high - c.low, Math.abs(c.high - candles[i].close), Math.abs(c.low - candles[i].close)));
  const atr     = manual?.atr    ?? ranges.slice(-14).reduce((a, b) => a + b, 0) / 14;
  const prior   = candles.slice(-21, -1);
  const recentHigh = Math.max(...prior.map(c => c.high));
  const recentLow  = Math.min(...prior.map(c => c.low));
  const direction  = strategy.style === "reversal" ? (rsi < 50 ? "long" : "short") : (fast >= slow ? "long" : "short");
  const long = direction === "long";
  let trendPassed = long ? fast > slow && price > fast : fast < slow && price < fast;
  let rsiPassed   = long ? rsi >= strategy.rsiMin && rsi <= strategy.rsiMax : rsi >= 100 - strategy.rsiMax && rsi <= 100 - strategy.rsiMin;
  let levelPassed = manual ? (long ? price > manual.reference : price < manual.reference) : (long ? price > closes[closes.length - 12] : price < closes[closes.length - 12]);
  let levelName   = "Market structure";
  let levelDetail = long ? "Price is holding above recent support" : "Price is holding below recent resistance";
  if (strategy.style === "breakout") {
    const reference = manual?.reference ?? (long ? recentHigh : recentLow);
    levelPassed = long ? price > reference : price < reference;
    levelName   = "Range breakout";
    levelDetail = `Price ${levelPassed ? "has closed" : "has not closed"} ${long ? "above resistance" : "below support"} at ${formatPrice(reference, symbol)}`;
  }
  if (strategy.style === "reversal") {
    trendPassed = long ? price < fast : price > fast;
    levelPassed = manual ? (long ? price >= manual.reference : price <= manual.reference) : (long ? last.low <= recentLow + atr : last.high >= recentHigh - atr);
    levelName   = "Reversal zone";
    levelDetail = long ? "Price is near the lower range boundary" : "Price is near the upper range boundary";
  }
  const conditions = [
    { name: strategy.style === "reversal" ? "Price extension" : "EMA alignment", detail: `${strategy.fastEma} EMA ${fast > slow ? "above" : "below"} ${strategy.slowEma} EMA · price ${price > fast ? "above" : "below"} fast EMA`, passed: trendPassed, enabled: strategy.useTrend },
    { name: "RSI confirmation", detail: `RSI (14) at ${rsi.toFixed(1)} · target ${long ? strategy.rsiMin : 100 - strategy.rsiMax}–${long ? strategy.rsiMax : 100 - strategy.rsiMin}`, passed: rsiPassed, enabled: strategy.useRsi },
    { name: levelName, detail: levelPassed ? levelDetail : `Waiting for ${strategy.style === "breakout" ? "a confirmed range break" : "price structure confirmation"}`, passed: levelPassed, enabled: strategy.useLevel },
  ];
  const enabled = conditions.filter(c => c.enabled);
  const alignment = enabled.length ? Math.round(enabled.filter(c => c.passed).length / enabled.length * 100) : 0;
  const signal = alignment === 100 ? (long ? "BUY" : "SELL") : "WAIT";
  const market = marketFor(symbol);
  const round  = (n: number) => Number(n.toFixed(market.digits));
  const entry  = round(price);
  const suggestedDistance = Math.max(atr * 1.5, market.pip * 5);
  const stopLoss   = round(entry + (long ? -1 : 1) * suggestedDistance);
  const stopDistance = Math.abs(entry - stopLoss);
  const takeProfit = round(entry + (long ? 1 : -1) * stopDistance * strategy.rewardRatio);
  const riskBudget  = Math.max(0, balance) * strategy.riskPercent / 100;
  const contractSize = market.contractSize ?? 100000;
  const quoteConversion = symbol.startsWith("USD/") ? 1 / entry : 1;
  const lots = Math.max(0, Math.floor(riskBudget / (stopDistance * quoteConversion * contractSize) * 100) / 100);
  const riskAmount = lots * contractSize * stopDistance * quoteConversion;
  return {
    signal, direction, alignment, entry, stopLoss, takeProfit, lots, riskAmount: Number(riskAmount.toFixed(2)),
    riskPercent: strategy.riskPercent, rewardRatio: strategy.rewardRatio,
    stopPips: Number((stopDistance / market.pip).toFixed(1)),
    targetPips: Number((Math.abs(takeProfit - entry) / market.pip).toFixed(1)),
    emaFast: fast, emaSlow: slow, rsi, atr, conditions, source, symbol, timeframe, strategyName: strategy.name,
    summary: signal === "WAIT"
      ? `${enabled.filter(c => c.passed).length} of ${enabled.length} rules align. Stay patient.`
      : `All ${enabled.length} rules align for a ${long ? "long" : "short"} setup. ATR stop keeps risk within ${strategy.riskPercent}% of your paper balance.`,
  };
}
export function parseCSV(text: string): Candle[] {
  const rows = text.trim().replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
  if (rows.length < 52)   throw new Error("Please upload at least 51 candles plus a header row.");
  if (rows.length > 5001) throw new Error("Use a CSV with no more than 5,000 candles.");
  const headers = rows[0].toLowerCase().split(/[,;\t]/).map(h => h.trim().replace(/["<>]/g, ""));
  const index   = (names: string[]) => headers.findIndex(h => names.includes(h));
  const fields  = { time: index(["time","date","datetime","timestamp"]), open: index(["open","o"]), high: index(["high","h"]), low: index(["low","l"]), close: index(["close","c"]), volume: index(["volume","vol","tickvol"]) };
  if ([fields.time, fields.open, fields.high, fields.low, fields.close].some(v => v < 0)) throw new Error("CSV headers must include time, open, high, low, and close. Volume is optional.");
  const candles = rows.slice(1).map((row, i) => {
    const cells    = row.split(/[,;\t]/).map(c => c.trim().replace(/"/g, ""));
    const rawTime  = cells[fields.time];
    const numeric  = Number(rawTime);
    const time     = Number.isFinite(numeric) && numeric > 0 ? (numeric < 1e12 ? numeric * 1000 : numeric) : Date.parse(rawTime);
    const candle   = { time, open: Number(cells[fields.open]), high: Number(cells[fields.high]), low: Number(cells[fields.low]), close: Number(cells[fields.close]), volume: fields.volume >= 0 && Number.isFinite(Number(cells[fields.volume])) ? Math.max(0, Number(cells[fields.volume])) : 0 };
    if (!Number.isFinite(time) || [candle.open,candle.high,candle.low,candle.close].some(v => !Number.isFinite(v)||v<=0) || candle.high<Math.max(candle.open,candle.close) || candle.low>Math.min(candle.open,candle.close)) throw new Error(`Invalid OHLC data on row ${i+2}.`);
    return candle;
  }).sort((a, b) => a.time - b.time);
  if (new Set(candles.map(c => c.time)).size !== candles.length) throw new Error("Each candle must have a unique timestamp.");
  return candles;
}
