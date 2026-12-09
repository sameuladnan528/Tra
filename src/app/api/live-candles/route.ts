import { MARKETS } from "@/lib/trading";

export const dynamic = "force-dynamic";

// Return the Binance URL so the browser can fetch directly (CORS is open on Binance).
// The server proxies when possible but falls back to a client-redirect response.
const TF_MAP: Record<string, string> = { "15m": "15m", "1H": "1h", "4H": "4h", "1D": "1d" };

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbol    = searchParams.get("symbol") ?? "BTC/USD";
  const timeframe = searchParams.get("timeframe") ?? "1H";
  const market    = MARKETS.find(m => m.symbol === symbol);
  if (!market?.binanceSymbol) return Response.json({ error: "Live data is only available for crypto markets." }, { status: 400 });
  const interval  = TF_MAP[timeframe] ?? "1h";
  const binanceUrl = `https://api.binance.com/api/v3/klines?symbol=${market.binanceSymbol}&interval=${interval}&limit=200`;
  try {
    const controller = new AbortController();
    const timeoutId  = setTimeout(() => controller.abort(), 8000);
    const response   = await fetch(binanceUrl, { cache: "no-store", signal: controller.signal, headers: { "Accept": "application/json" } });
    clearTimeout(timeoutId);
    if (!response.ok) throw new Error(`Binance returned ${response.status}`);
    const raw = await response.json() as [number, string, string, string, string, string, ...unknown[]][];
    if (!Array.isArray(raw) || raw.length < 2) throw new Error("Unexpected Binance response format.");
    const candles = raw.map(k => ({ time: k[0], open: Number(k[1]), high: Number(k[2]), low: Number(k[3]), close: Number(k[4]), volume: Number(k[5]) }));
    return Response.json({ candles, symbol, timeframe, fetchedAt: Date.now() });
  } catch {
    // Server-side blocked — tell client to fetch Binance directly from the browser
    return Response.json({ clientFetch: binanceUrl, symbol, timeframe }, { status: 200 });
  }
}
