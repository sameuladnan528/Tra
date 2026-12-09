"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Bell, BookOpen, CandlestickChart,
  ChartNoAxesCombined, Check, CheckCheck, CheckCircle2, ChevronRight, ChevronsUpDown,
  CircleDollarSign, CircleHelp, CirclePlay, Clock3, Download, FileSpreadsheet, Gauge,
  History, ImagePlus, Info, Layers3, LayoutDashboard, LoaderCircle, Menu, Plus,
  ScanLine, Settings2, ShieldCheck, SlidersHorizontal, Sparkles, Target, TrendingUp,
  Upload, Wallet, X, Wifi, ChevronDown,
} from "lucide-react";
import MarketChart from "@/components/market-chart";
import MarketPicker from "@/components/market-picker";
import StrategyPanel from "@/components/strategy-panel";
import Modal from "@/components/modal";
import { AnalyticsView, downloadCSV, JournalView, StrategiesView } from "@/components/secondary-views";
import {
  analyzeMarket, DEFAULT_STRATEGY, formatPrice, generateCandles,
  MARKETS, marketFor, money, parseCSV, TEMPLATES,
  type AnalysisRecord, type Candle, type DataSource, type ManualReadings,
  type Market, type PaperTrade, type SavedStrategy, type StrategyConfig, type Timeframe,
} from "@/lib/trading";

type Page   = "workspace" | "strategies" | "journal" | "analytics";
type Dialog = "help" | "rules" | "readings" | "trade" | "close" | "settings" | null;
interface WorkspaceData { balance: number; strategies: SavedStrategy[]; analyses: AnalysisRecord[]; trades: PaperTrade[] }
const initialData: WorkspaceData = { balance: 10000, strategies: [], analyses: [], trades: [] };
const pageLabels: Record<Page, string> = { workspace: "Trading workspace", strategies: "My strategies", journal: "Trade journal", analytics: "Analytics" };
const readingFields: { key: keyof ManualReadings; label: string; hint: string }[] = [
  { key: "price",     label: "Current price",   hint: "Latest closing price" },
  { key: "emaFast",   label: "Fast EMA",         hint: "Value of your fast EMA" },
  { key: "emaSlow",   label: "Slow EMA",         hint: "Value of your slow EMA" },
  { key: "rsi",       label: "RSI (14)",          hint: "0 – 100" },
  { key: "atr",       label: "ATR (14)",          hint: "Price distance, not pips" },
  { key: "reference", label: "Structure level",  hint: "Support (longs) / Resistance (shorts)" },
];

async function requestJSON<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...options, headers: { "Content-Type": "application/json", ...options?.headers } });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? "Something went wrong. Please try again.");
  return body as T;
}

export default function Dashboard() {
  const [page,          setPage]          = useState<Page>("workspace");
  const [data,          setData]          = useState<WorkspaceData>(initialData);
  const [connected,     setConnected]     = useState(false);
  const [loading,       setLoading]       = useState(true);
  const [symbol,        setSymbol]        = useState("BTC/USD");
  const [timeframe,     setTimeframe]     = useState<Timeframe>("1H");
  const [strategy,      setStrategy]      = useState<StrategyConfig>({ ...DEFAULT_STRATEGY });
  const [source,        setSource]        = useState<DataSource>("live");
  const [csvCandles,    setCsvCandles]    = useState<Candle[] | null>(null);
  const [liveCandles,   setLiveCandles]   = useState<Candle[] | null>(null);
  const [liveFetching,  setLiveFetching]  = useState(false);
  const [liveError,     setLiveError]     = useState<string | null>(null);
  const [imageUrl,      setImageUrl]      = useState<string | null>(null);
  const [fileName,      setFileName]      = useState("");
  const [manual,        setManual]        = useState<ManualReadings | undefined>();
  const [readingValues, setReadingValues] = useState<Record<string, string>>({});
  const [activeAnalysis,setActiveAnalysis]= useState<AnalysisRecord | null>(null);
  const [analyzing,     setAnalyzing]     = useState(false);
  const [saving,        setSaving]        = useState(false);
  const [busy,          setBusy]          = useState(false);
  const [modal,         setModal]         = useState<Dialog>(null);
  const [showPicker,    setShowPicker]    = useState(false);
  const [toast,         setToast]         = useState<{ message: string; error?: boolean } | null>(null);
  const [mobileNav,     setMobileNav]     = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [dragOver,      setDragOver]      = useState(false);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [acknowledged,  setAcknowledged]  = useState(false);
  const [closingTrade,  setClosingTrade]  = useState<PaperTrade | null>(null);
  const [exitPrice,     setExitPrice]     = useState("");
  const [resetConfirm,  setResetConfirm]  = useState(false);
  const inputRef    = useRef<HTMLInputElement>(null);
  const resultRef   = useRef<HTMLElement>(null);
  const liveTimer   = useRef<ReturnType<typeof setInterval> | null>(null);

  const notice = (message: string, error = false) => setToast({ message, error });
  const reloadWorkspace = useCallback(async () => {
    const next = await requestJSON<WorkspaceData>("/api/workspace");
    setData(next); setConnected(true); return next;
  }, []);

  useEffect(() => {
    reloadWorkspace().catch((e: Error) => { setConnected(false); setToast({ message: e.message, error: true }); }).finally(() => setLoading(false));
  }, [reloadWorkspace]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 5500); return () => clearTimeout(t); }, [toast]);
  useEffect(() => { return () => { if (imageUrl) URL.revokeObjectURL(imageUrl); }; }, [imageUrl]);
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (e.key === "?" && !(e.target as HTMLElement).closest("input,textarea,select")) setModal("help");
      if (e.key === "Escape") { setNotifications(false); setMobileNav(false); setShowPicker(false); }
    };
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);

  const market = marketFor(symbol);
  const isCrypto = market.category === "crypto";

  // ── Live data fetching ──────────────────────────────────────────────
  const fetchLiveCandles = useCallback(async (sym: string, tf: Timeframe) => {
    if (!marketFor(sym).binanceSymbol) return;
    setLiveFetching(true); setLiveError(null);
    try {
      // 1. Ask our API route (server-side proxy attempt)
      const proxyResponse = await fetch(`/api/live-candles?symbol=${encodeURIComponent(sym)}&timeframe=${tf}`);
      const proxyBody     = await proxyResponse.json() as { candles?: Candle[]; clientFetch?: string; error?: string };
      if (!proxyResponse.ok) throw new Error(proxyBody.error ?? "Could not load live data.");
      let candles: Candle[];
      if (proxyBody.candles && proxyBody.candles.length > 1) {
        candles = proxyBody.candles;
      } else if (proxyBody.clientFetch) {
        // 2. Server was geo-blocked → fetch Binance directly from the browser (CORS is open)
        const binanceResponse = await fetch(proxyBody.clientFetch);
        if (!binanceResponse.ok) throw new Error(`Binance returned ${binanceResponse.status}.`);
        const raw = await binanceResponse.json() as [number, string, string, string, string, string, ...unknown[]][];
        if (!Array.isArray(raw) || raw.length < 2) throw new Error("Unexpected Binance response.");
        candles = raw.map(k => ({ time: k[0], open: Number(k[1]), high: Number(k[2]), low: Number(k[3]), close: Number(k[4]), volume: Number(k[5]) }));
      } else {
        throw new Error("No candles received.");
      }
      setLiveCandles(candles);
      setSource("live");
    } catch (e) {
      setLiveError((e as Error).message);
      setSource("demo");
      setLiveCandles(null);
    } finally { setLiveFetching(false); }
  }, []);

  useEffect(() => {
    if (liveTimer.current) clearInterval(liveTimer.current);
    if (isCrypto) {
      void fetchLiveCandles(symbol, timeframe);
      liveTimer.current = setInterval(() => { void fetchLiveCandles(symbol, timeframe); }, 30000);
    } else {
      setLiveCandles(null);
      setSource("demo");
    }
    return () => { if (liveTimer.current) clearInterval(liveTimer.current); };
  }, [symbol, timeframe, isCrypto, fetchLiveCandles]);

  // ── Derived state ───────────────────────────────────────────────────
  const candles = useMemo(() => {
    if (source === "csv" && csvCandles) return csvCandles;
    if (source === "live" && liveCandles && liveCandles.length > 0) return liveCandles;
    return generateCandles(symbol, timeframe);
  }, [source, csvCandles, liveCandles, symbol, timeframe]);

  const preview        = useMemo(() => analyzeMarket(candles, strategy, symbol, timeframe, source, data.balance, source === "manual" ? manual : undefined), [candles, strategy, symbol, timeframe, source, data.balance, manual]);
  const result         = activeAnalysis?.result ?? preview;
  const needsReadings  = source === "manual" && !manual;
  const placedTrade    = data.trades.find(t => t.analysisId === activeAnalysis?.id);
  const enabledConditions = result.conditions.filter(c => c.enabled);
  const passedConditions  = enabledConditions.filter(c => c.passed).length;
  const openTrades     = data.trades.filter(t => t.status === "open");
  const livePrice      = source === "live" && liveCandles?.length ? liveCandles[liveCandles.length - 1].close : undefined;

  const invalidate = () => { setActiveAnalysis(null); setDetailsExpanded(false); };
  const changeStrategy  = (next: StrategyConfig) => { setStrategy(next); invalidate(); };
  const changeTimeframe = (next: Timeframe) => { setTimeframe(next); invalidate(); };
  const clearChart = () => { setSource(isCrypto ? "live" : "demo"); setCsvCandles(null); setImageUrl(null); setFileName(""); setManual(undefined); setReadingValues({}); invalidate(); };
  const selectMarket = (m: Market) => {
    setSymbol(m.symbol); invalidate(); setCsvCandles(null); setImageUrl(null); setFileName("");
    setManual(undefined); setReadingValues({});
    if (!m.binanceSymbol) setSource("demo");
  };
  const goPage = (next: Page) => { setPage(next); setMobileNav(false); setNotifications(false); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const useStrategy = (next: StrategyConfig) => { changeStrategy({ ...next }); goPage("workspace"); notice(`"${next.name}" is ready in your workspace.`); };

  async function handleUpload(file?: File) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { notice("Please choose a file smaller than 10 MB.", true); return; }
    try {
      if (/\.csv$/i.test(file.name)) {
        const text     = await file.text();
        const imported = parseCSV(text);
        setCsvCandles(imported); setSource("csv"); setImageUrl(null); setManual(undefined); setFileName(file.name); invalidate();
        notice(`${imported.length.toLocaleString()} candles imported. Check the pair and timeframe before analyzing.`);
      } else if (["image/png","image/jpeg","image/webp"].includes(file.type)) {
        setImageUrl(URL.createObjectURL(file)); setSource("manual"); setCsvCandles(null); setManual(undefined); setFileName(file.name); setReadingValues({}); invalidate(); setModal("readings");
      } else throw new Error("Use a PNG, JPG, WebP screenshot, or an OHLC CSV file.");
    } catch (e) { notice((e as Error).message, true); }
  }

  async function runAnalysis() {
    if (needsReadings) { setModal("readings"); return; }
    setAnalyzing(true);
    try {
      const payload: Record<string, unknown> = { symbol, timeframe, strategy, source };
      if (source === "live" && liveCandles) payload.candles = liveCandles;
      if (source === "csv"  && csvCandles)  payload.candles = csvCandles;
      if (source === "manual") payload.manual = manual;
      const [record] = await Promise.all([
        requestJSON<AnalysisRecord>("/api/analyze", { method: "POST", body: JSON.stringify(payload) }),
        new Promise(r => setTimeout(r, 900)),
      ]);
      setActiveAnalysis(record);
      setData(old => ({ ...old, analyses: [record, ...old.analyses].slice(0, 20) }));
      setDetailsExpanded(true);
      notice(record.result.signal === "WAIT" ? "Analysis complete. Wait for all enabled rules to align." : "Your setup is ready. Review every level before placing a paper trade.");
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 100);
    } catch (e) { notice((e as Error).message, true); } finally { setAnalyzing(false); }
  }

  async function saveStrategy() {
    setSaving(true);
    try { const saved = await requestJSON<SavedStrategy>("/api/strategies", { method: "POST", body: JSON.stringify({ config: strategy }) }); setData(old => ({ ...old, strategies: [saved, ...old.strategies] })); notice("Strategy saved to your personal playbook."); }
    catch (e) { notice((e as Error).message, true); } finally { setSaving(false); }
  }
  async function deleteStrategy(id: string) {
    try { await requestJSON("/api/strategies?id=" + id, { method: "DELETE" }); setData(old => ({ ...old, strategies: old.strategies.filter(s => s.id !== id) })); notice("Strategy removed from your library."); }
    catch (e) { notice((e as Error).message, true); }
  }
  function saveReadings(event: FormEvent) {
    event.preventDefault();
    const values = Object.fromEntries(readingFields.map(({ key }) => [key, Number(readingValues[key])])) as unknown as ManualReadings;
    if (readingFields.some(({ key }) => !readingValues[key]?.trim() || !Number.isFinite(values[key])) || values.price <= 0 || values.emaFast <= 0 || values.emaSlow <= 0 || values.reference <= 0 || values.atr <= 0 || values.rsi < 0 || values.rsi > 100 || values.atr > values.price / 4) { notice("Check all six readings. Use price values for EMA and ATR, 0–100 for RSI.", true); return; }
    setManual(values); invalidate(); setModal(null); notice("Chart readings saved. Your screenshot is ready to analyze.");
  }
  async function placeTrade() {
    if (!activeAnalysis || !acknowledged) return;
    setBusy(true);
    try { const trade = await requestJSON<PaperTrade>("/api/trades", { method: "POST", body: JSON.stringify({ analysisId: activeAnalysis.id }) }); setData(old => ({ ...old, trades: [trade, ...old.trades] })); setModal(null); notice(`${trade.symbol} ${trade.direction} paper trade opened. View it in your trade journal.`); }
    catch (e) { notice((e as Error).message, true); } finally { setBusy(false); }
  }
  function openCloseTrade(trade: PaperTrade) { setClosingTrade(trade); setExitPrice(formatPrice(trade.entry, trade.symbol)); setModal("close"); }
  async function closeTrade(event: FormEvent) {
    event.preventDefault(); if (!closingTrade) return; setBusy(true);
    try { const trade = await requestJSON<PaperTrade>("/api/trades", { method: "PATCH", body: JSON.stringify({ id: closingTrade.id, exitPrice: Number(exitPrice) }) }); await reloadWorkspace(); setModal(null); notice(`Paper trade closed. Realized P&L: ${money(trade.pnl ?? 0)}.`); }
    catch (e) { notice((e as Error).message, true); } finally { setBusy(false); }
  }
  async function resetAccount() {
    setBusy(true);
    try { await requestJSON("/api/workspace", { method: "PATCH", body: JSON.stringify({ action: "reset-paper-account" }) }); await reloadWorkspace(); invalidate(); setModal(null); setResetConfirm(false); notice("Fresh start. Your paper balance is back to $10,000."); }
    catch (e) { notice((e as Error).message, true); } finally { setBusy(false); }
  }
  function sampleCSV() { const sample = generateCandles(symbol, timeframe); downloadCSV("edgefx-ohlc-example.csv", [["time","open","high","low","close","volume"], ...sample.map(c => [new Date(c.time).toISOString(), c.open.toFixed(market.digits), c.high.toFixed(market.digits), c.low.toFixed(market.digits), c.close.toFixed(market.digits), c.volume])]); }

  return <div className="app-shell">
    {mobileNav && <div className="mobile-nav-scrim" onClick={() => setMobileNav(false)}/>}
    <aside className={`sidebar ${mobileNav ? "mobile-open" : ""}`}>
      <button className="brand" aria-label="EdgeFX home" onClick={() => goPage("workspace")}>
        <span className="brand-mark"><i/><i/><i/><i/></span>
        <span>edge<span className="brand-fx">fx</span><span className="brand-period">.</span></span>
      </button>
      <button className="workspace-picker" onClick={() => { setResetConfirm(false); setModal("settings"); }}>
        <span className="workspace-letter">P</span>
        <span><strong>Personal workspace</strong><small>Free plan <span>·</span> Paper trading</small></span>
        <ChevronsUpDown size={13}/>
      </button>
      <div className="nav-section-label">WORKSPACE</div>
      <nav className="main-nav" aria-label="Main navigation">
        {([
          { key: "workspace",  label: "Trading workspace", icon: LayoutDashboard },
          { key: "strategies", label: "My strategies",     icon: Layers3 },
          { key: "journal",    label: "Trade journal",     icon: BookOpen },
          { key: "analytics",  label: "Analytics",         icon: ChartNoAxesCombined },
        ] as const).map(item =>
          <button key={item.key} className={`nav-link ${page === item.key ? "active" : ""}`} onClick={() => goPage(item.key)}>
            <item.icon size={17}/><span>{item.label}</span>
            {item.key === "journal" && openTrades.length > 0 && <span className="nav-count">{openTrades.length}</span>}
            {item.key === "workspace" && <span className="nav-active-dot"/>}
          </button>
        )}
      </nav>
      <div className="nav-section-label tools-label">TOOLS & RESOURCES</div>
      <nav className="main-nav" aria-label="Tools">
        <button className="nav-link" onClick={() => setShowPicker(true)}><CandlestickChart size={17}/><span>Market watch</span><ArrowUpRight className="nav-external" size={13}/></button>
        <button className="nav-link" onClick={() => setModal("help")}><CirclePlay size={17}/><span>Getting started</span></button>
      </nav>
      <div className="sidebar-spacer"/>
      <div className="sidebar-note">
        <span className="note-icon"><ShieldCheck size={20}/></span>
        <h3>Process over impulse.</h3>
        <p>A clear plan is your most<br/>valuable trading tool.</p>
        <button onClick={() => goPage("strategies")}>Build your edge<ArrowUpRight size={13}/></button>
        <div className="note-decoration"/>
      </div>
      <button className="sidebar-help" onClick={() => setModal("help")}><CircleHelp size={16}/><span>Help & quick guide</span><kbd>?</kbd></button>
      <button className="sidebar-profile" onClick={() => { setResetConfirm(false); setModal("settings"); }}>
        <span className="avatar">DT</span>
        <span><strong>Demo trader</strong><small>Personal account</small></span>
        <Settings2 size={16}/>
      </button>
    </aside>

    <div className="main-shell">
      <header className="topbar">
        <div className="breadcrumbs">
          <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileNav(true)}><Menu size={19}/></button>
          <span className="breadcrumb-home">Workspace</span><ChevronRight size={12}/><span>{pageLabels[page]}</span>
        </div>
        <div className="topbar-actions">
          <span className="environment-badge"><span/>Paper trading</span>
          <span className="topbar-separator"/>
          <button className="icon-button help-top" aria-label="Open quick guide" onClick={() => setModal("help")}><CircleHelp size={17}/></button>
          <div className="notification-wrap">
            <button className={`icon-button ${notifications ? "is-open" : ""}`} aria-label="Workspace notifications" aria-expanded={notifications} onClick={() => setNotifications(!notifications)}>
              <Bell size={17}/>{data.analyses.length > 0 && <i className="notification-dot"/>}
            </button>
            {notifications && <div className="notification-popover">
              <div className="popover-title">Workspace activity<button className="icon-button" aria-label="Close activity" onClick={() => setNotifications(false)}><X size={13}/></button></div>
              <div className="notification-item"><span className="notification-icon"><Wallet size={16}/></span><div><strong>Your practice account is ready</strong><p>{money(data.balance)} in virtual funds.</p></div></div>
              {data.analyses.slice(0,2).map(a => <div className="notification-item" key={a.id}><span className="notification-icon"><ScanLine size={16}/></span><div><strong>{a.symbol} analysis complete</strong><p>{a.result.signal === "WAIT" ? "Waiting for rule alignment" : `${a.result.signal} setup · ${a.result.alignment}% aligned`}</p></div></div>)}
            </div>}
          </div>
          <button className="avatar top-avatar" aria-label="Account settings" onClick={() => { setResetConfirm(false); setModal("settings"); }}>DT</button>
        </div>
      </header>

      <main className="main-content">
        {page === "workspace" && <>
          <div className="page-heading workspace-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-line"/>BUILT AROUND YOUR STRATEGY</div>
              <h1>Your next trade, with a plan<span>.</span></h1>
              <p>Your chart. Your rules. A clearer next move.</p>
            </div>
            <button className="secondary-button guide-button" onClick={() => setModal("help")}><CirclePlay size={15}/>How it works<ArrowUpRight size={13}/></button>
          </div>

          {/* Overview metrics */}
          <section className="overview-grid" aria-label="Workspace overview">
            <div className="overview-card"><div className="overview-label">Paper balance<Wallet size={15}/></div><div className="overview-value">{money(data.balance)}<span className="currency-label">USD</span></div><div className="overview-bottom"><span className="mini-pill"><span/>Practice account</span><span>Virtual funds</span></div></div>
            <div className="overview-card"><div className="overview-label">Market bias<TrendingUp size={15}/></div><div className={`overview-value ${result.direction === "long" ? "positive" : "negative"}`}>{needsReadings ? "—" : result.direction === "long" ? "Bullish" : "Bearish"}<svg className="mini-trend" viewBox="0 0 85 27" aria-hidden="true"><path d="M1 24 10 20 17 22 26 13 33 17 44 9 52 12 60 5 69 8 82 2" fill="none" stroke="currentColor" strokeWidth="1.6"/><path d="m76 2 6 0 0 6" stroke="currentColor" strokeWidth="1.4" fill="none"/></svg></div><div className="overview-bottom"><span>{symbol}</span><span className="muted">EMA bias <i>·</i> {timeframe}</span></div></div>
            <div className="overview-card"><div className="overview-label">Risk / reward<Target size={15}/></div><div className="overview-value ratio-value"><span>1</span><em>:</em>{strategy.rewardRatio.toFixed(1)}<span className="metric-mini-badge">R/R</span></div><div className="overview-bottom"><span className="positive"><ShieldCheck size={11}/>{strategy.riskPercent}% risk</span><span>ATR stop</span></div></div>
            <div className="overview-card"><div className="overview-label">Rule alignment<ScanLine size={15}/></div><div className="overview-value">{needsReadings ? "—" : passedConditions}<span className="alignment-out-of">/ {enabledConditions.length || 0}<small>rules</small></span><div className="alignment-bars">{result.conditions.map((c, i) => <i key={i} className={c.enabled && c.passed && !needsReadings ? "filled" : ""}/>)}</div></div><div className="overview-bottom"><span className={activeAnalysis ? "positive" : "muted"}>{activeAnalysis ? <><CheckCircle2 size={10}/>Analyzed</> : "Preview mode"}</span><span>{source === "live" ? <><Wifi size={10}/>Live data</> : source === "csv" ? "CSV data" : "Demo data"}</span></div></div>
          </section>

          {/* Live data error banner */}
          {liveError && <div className="live-error-banner"><Info size={15}/><span>Live data unavailable — {liveError}</span><button onClick={() => void fetchLiveCandles(symbol, timeframe)}>Retry</button><button onClick={() => setLiveError(null)}><X size={14}/></button></div>}

          {/* Workspace grid */}
          <div className="workspace-grid">
            <div className="chart-column">
              <MarketChart
                candles={candles} symbol={symbol} timeframe={timeframe} source={source} imageUrl={imageUrl}
                livePrice={livePrice} liveFetching={liveFetching}
                onOpenPicker={() => setShowPicker(true)} onTimeframeChange={changeTimeframe}
                onReadings={() => setModal("readings")} onRemoveImage={clearChart}
                fastEma={strategy.fastEma} slowEma={strategy.slowEma}
              />

              {/* Upload card */}
              <section className={`upload-card ${dragOver ? "drag-over" : ""} ${fileName ? "has-upload" : ""}`}
                onDragOver={e => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)}
                onDrop={e => { e.preventDefault(); setDragOver(false); void handleUpload(e.dataTransfer.files[0]); }}
                aria-label="Upload your forex chart">
                <span className="upload-icon">{fileName ? source === "csv" ? <FileSpreadsheet size={22}/> : <ImagePlus size={22}/> : <Upload size={21}/>}</span>
                <div className="upload-copy">
                  <h3>{fileName || "Bring your own chart"}{fileName && <CheckCircle2 size={12} className="positive"/>}</h3>
                  <p>{fileName ? source === "csv" ? `${csvCandles?.length.toLocaleString()} candles · ${symbol} · ${timeframe}` : manual ? "Screenshot · readings confirmed" : "Screenshot · readings needed" : <>Drop a screenshot or OHLC data. Make this workspace yours.</>}</p>
                  {!fileName && <small>PNG, JPG, WEBP or CSV <span>·</span> Max. 10 MB</small>}
                </div>
                {fileName
                  ? <div className="upload-actions">{source === "manual" && <button className="secondary-button small" onClick={() => setModal("readings")}>Edit readings</button>}<button className="icon-button" aria-label="Remove uploaded file" onClick={clearChart}><X size={16}/></button></div>
                  : <button className="secondary-button upload-button" onClick={() => inputRef.current?.click()}><Plus size={14}/>Upload chart</button>
                }
                <input type="file" ref={inputRef} accept=".csv,image/png,image/jpeg,image/webp" className="hidden-input" aria-label="Chart file" onChange={e => { void handleUpload(e.target.files?.[0]); e.target.value = ""; }}/>
              </section>
            </div>

            <StrategyPanel strategy={strategy} onChange={changeStrategy} timeframe={timeframe} onTimeframeChange={changeTimeframe} onAnalyze={() => void runAnalysis()} onSave={() => void saveStrategy()} onEditRules={() => setModal("rules")} analyzing={analyzing} saving={saving}/>
          </div>

          {/* Setup analysis card */}
          <section className={`setup-card panel ${activeAnalysis ? "analyzed" : ""}`} ref={resultRef} aria-live="polite">
            <div className="setup-header">
              <div className="panel-title"><span className="setup-icon"><Sparkles size={15}/></span>Setup analysis<span className={`analysis-state ${activeAnalysis ? "complete" : ""}`}>{analyzing ? "ANALYZING" : activeAnalysis ? "COMPLETE" : "PREVIEW"}</span></div>
              <div className="setup-header-right">
                <span><i className={source === "live" ? "" : source === "demo" ? "demo-dot" : ""}/>{source === "live" ? <><Wifi size={9}/>Live data</> : source === "demo" ? "Demo data" : source === "csv" ? "Imported OHLC" : "Manual readings"}</span>
                <button className="icon-button" aria-label="Toggle analysis details" onClick={() => setDetailsExpanded(!detailsExpanded)}><SlidersHorizontal size={14}/></button>
              </div>
            </div>
            <div className="setup-main">
              <div className="setup-direction">
                <span className={`signal-label ${activeAnalysis && result.signal !== "WAIT" ? result.direction === "long" ? "buy" : "sell" : "preview-signal"}`}>
                  {needsReadings ? <ScanLine size={15}/> : result.direction === "long" ? <ArrowUpRight size={16}/> : <ArrowDownRight size={16}/>}
                  {needsReadings ? "ADD READINGS" : !activeAnalysis ? "POTENTIAL SETUP" : result.signal === "WAIT" ? "WAIT / NO TRADE" : `${result.signal} / ${result.direction.toUpperCase()}`}
                </span>
                <h3>{symbol}<span>·</span>{timeframe}</h3>
                <p>{activeAnalysis ? `${passedConditions} of ${enabledConditions.length} conditions matched` : "Run analysis to validate"}</p>
              </div>
              <div className="setup-level"><span>Entry price</span><strong>{needsReadings ? "—" : formatPrice(result.entry, symbol)}</strong><small>{activeAnalysis ? "Simulated market entry" : "Indicative price"}</small></div>
              <div className="setup-level"><span><i className="level-dot stop"/>Stop loss</span><strong>{needsReadings ? "—" : formatPrice(result.stopLoss, symbol)}</strong><small className="negative">{needsReadings ? "—" : `${result.stopPips} pts · 1.5 × ATR`}</small></div>
              <div className="setup-level"><span><i className="level-dot target"/>Take profit</span><strong>{needsReadings ? "—" : formatPrice(result.takeProfit, symbol)}</strong><small className="positive">{needsReadings ? "—" : `${result.targetPips} pts · ${result.rewardRatio}R`}</small></div>
              <div className="setup-trade-action">
                <button className={`primary-button ${!activeAnalysis ? "preview-button" : ""}`} disabled={!activeAnalysis || result.signal === "WAIT" || analyzing || result.lots < 0.01} onClick={() => { if (placedTrade) goPage("journal"); else { setAcknowledged(false); setModal("trade"); } }}>
                  {placedTrade ? <CheckCheck size={14}/> : <Plus size={14}/>}
                  <span>{placedTrade ? "View paper trade" : "Place paper trade"}</span>
                  {!placedTrade && <ArrowUpRight size={14}/>}
                </button>
                <span>{!activeAnalysis ? "Run analysis to unlock your setup" : `${result.lots.toFixed(2)} lots · ${money(result.riskAmount)} est. risk`}</span>
              </div>
            </div>
            {detailsExpanded && <div className="analysis-details"><p>{result.summary}</p><div>{result.conditions.map((c, i) => <div className={`analysis-condition ${!c.enabled ? "condition-disabled" : ""}`} key={i}><span className={`condition-status ${c.enabled && c.passed ? "passed" : ""}`}>{c.enabled && c.passed ? <Check size={12}/> : c.enabled ? <Clock3 size={12}/> : <span>−</span>}</span><div><strong>{c.name}{!c.enabled && " · disabled"}</strong><small>{c.detail}</small></div></div>)}</div></div>}
            <div className="setup-footer"><span><ShieldCheck size={11}/>{!activeAnalysis ? "Preview only." : result.signal === "WAIT" ? "Discipline is an edge. No trade is a valid decision." : "A plan, not a promise. Always review your risk."}</span><button className="text-button" onClick={() => setDetailsExpanded(!detailsExpanded)}>View conditions<ChevronDown size={12} className={detailsExpanded ? "rotate" : ""}/></button></div>
          </section>

          {/* Recent analyses */}
          <section className="recent-section">
            <div className="section-heading"><h2><History size={15}/>Recent analyses<span className="count-badge">{data.analyses.length}</span></h2>{data.analyses.length > 3 && <button className="text-button" onClick={() => setHistoryExpanded(!historyExpanded)}>{historyExpanded ? "Show less" : "View all"}<ArrowRight size={12}/></button>}</div>
            {data.analyses.length ? <div className="recent-list panel">{data.analyses.slice(0, historyExpanded ? 20 : 3).map(a => <div className="recent-analysis" key={a.id}><span className="recent-symbol-icon"><CandlestickChart size={16}/></span><strong>{a.symbol}</strong><span>{a.strategyName}</span><span className="outline-tag">{a.timeframe}</span><span className={`history-signal ${a.result.signal === "BUY" ? "positive" : a.result.signal === "SELL" ? "negative" : "muted"}`}>{a.result.signal === "BUY" ? <ArrowUpRight size={12}/> : <Clock3 size={12}/>} {a.result.signal}</span><span>{a.result.alignment}% aligned</span><time>{new Date(a.createdAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</time></div>)}</div>
            : <div className="recent-empty"><span><History size={15}/>Your decisions deserve a record.</span><p>Run your first analysis and start building a more intentional trading routine.</p><span className="recent-empty-arrow"><ArrowUpRight size={18}/></span></div>}
          </section>
        </>}

        {page === "strategies" && <StrategiesView strategies={data.strategies} onUse={useStrategy} onDelete={id => void deleteStrategy(id)}/>}
        {page === "journal"    && <JournalView trades={data.trades} balance={data.balance} onClose={openCloseTrade} onWorkspace={() => goPage("workspace")}/>}
        {page === "analytics"  && <AnalyticsView trades={data.trades} onWorkspace={() => goPage("workspace")}/>}

        <footer className="app-footer">
          <span className={`connection-status ${connected ? "connected" : loading ? "connecting" : "offline"}`}><i/>{loading ? "Connecting" : connected ? "Workspace connected" : "Workspace offline"}</span>
          <span className="footer-disclaimer">Made for a better process. Not financial advice.</span>
          <button onClick={() => setModal("help")}><kbd>?</kbd>Quick guide</button>
        </footer>
      </main>
    </div>

    {/* Market picker */}
    {showPicker && <MarketPicker current={symbol} onSelect={selectMarket} onClose={() => setShowPicker(false)}/>}

    {toast && <div className={`toast ${toast.error ? "toast-error" : ""}`} role={toast.error ? "alert" : "status"}>{toast.error ? <Info size={18}/> : <CheckCircle2 size={18}/>}<span>{toast.message}</span><button aria-label="Dismiss" onClick={() => setToast(null)}><X size={15}/></button></div>}

    {modal === "help" && <Modal title="A clear path from chart to plan." subtitle="Three steps. One more intentional trading process." onClose={() => setModal(null)} wide>
      <p className="bengali-guide" lang="bn">চার্ট যোগ করুন (Crypto-তে Binance লাইভ ডেটা), স্ট্র্যাটেজির নিয়ম ঠিক করুন, তারপর বিশ্লেষণ করে পেপার ট্রেড অনুশীলন করুন।</p>
      <div className="guide-steps">
        <div><span className="guide-step-icon"><Upload size={22}/><b>01</b></span><h3>Choose your market</h3><p>Select from crypto (live Binance data), forex pairs, stocks, or commodities. Upload a CSV or screenshot at any time.</p></div>
        <div><span className="guide-step-icon"><SlidersHorizontal size={22}/><b>02</b></span><h3>Define your edge</h3><p>Choose a template. Edit EMA periods, RSI thresholds, risk %, and reward ratio. Toggle individual rules on or off.</p></div>
        <div><span className="guide-step-icon"><Sparkles size={22}/><b>03</b></span><h3>Analyze, then practice</h3><p>Review transparent rule checks and ATR-based levels. If every enabled rule passes, confirm a simulated paper trade.</p></div>
      </div>
      <div className="info-callout"><Wifi size={20}/><div><strong>Live crypto charts via Binance</strong><p>BTC, ETH, BNB, SOL and 13 more coins update automatically every 30 seconds from the Binance public API — no key required. Forex, stocks and commodities use illustrative data.</p></div></div>
      <div className="warning-callout"><ShieldCheck size={17}/><p>No broker is connected. All trades are simulated paper fills. Stops and targets do not auto-execute. This tool does not predict returns.</p></div>
      <button className="primary-button full-width" onClick={() => { setModal(null); goPage("workspace"); }}>Let's find your edge<ArrowRight size={16}/></button>
    </Modal>}

    {modal === "rules" && <Modal title="Make the rules your own." subtitle="Only enabled conditions are evaluated." onClose={() => setModal(null)}>
      <div className="form-field"><label htmlFor="style">Strategy framework</label><div className="select-wrap"><select id="style" value={strategy.style} onChange={e => changeStrategy({ ...strategy, style: e.target.value as StrategyConfig["style"] })}><option value="trend">Trend continuation</option><option value="breakout">Breakout momentum</option><option value="reversal">RSI mean reversion</option></select><ChevronDown size={14}/></div></div>
      <div className="form-grid"><NumberField label="Fast EMA period" value={strategy.fastEma} min={2} max={199} onChange={v => changeStrategy({ ...strategy, fastEma: v })}/><NumberField label="Slow EMA period" value={strategy.slowEma} min={3} max={200} onChange={v => changeStrategy({ ...strategy, slowEma: v })}/><NumberField label="Long RSI minimum" value={strategy.rsiMin} min={0} max={99} onChange={v => changeStrategy({ ...strategy, rsiMin: v })}/><NumberField label="Long RSI maximum" value={strategy.rsiMax} min={1} max={100} onChange={v => changeStrategy({ ...strategy, rsiMax: v })}/></div>
      <div className="info-callout"><Info size={17}/><p>Short setups mirror the RSI range around 50. Stops use 1.5 × ATR (14) with a minimum of 5 pips/points. Risk is sized against your paper account balance.</p></div>
      <button className="primary-button full-width" onClick={() => { if (strategy.fastEma >= strategy.slowEma || strategy.rsiMin >= strategy.rsiMax) { notice("Fast EMA must be below slow EMA, and minimum RSI must be below maximum RSI.", true); return; } setModal(null); }}>Apply rules<Check size={15}/></button>
    </Modal>}

    {modal === "readings" && <Modal title="Read the chart. Set the context." subtitle={`${symbol} · ${timeframe} · Your screenshot stays in your browser.`} onClose={() => setModal(null)}>
      <div className="info-callout"><ScanLine size={20}/><div><strong>We don't guess prices from pixels.</strong><p>Enter the six values shown on your chart. For automatic indicator calculations, upload an OHLC CSV instead.</p></div></div>
      <form onSubmit={saveReadings}><div className="form-grid readings-grid">{readingFields.map(f => <label className="form-field" key={f.key}><span>{f.label}{f.key === "emaFast" ? ` (${strategy.fastEma})` : f.key === "emaSlow" ? ` (${strategy.slowEma})` : ""}</span><input type="number" step="any" min={f.key === "rsi" ? 0 : 0.000001} max={f.key === "rsi" ? 100 : undefined} required value={readingValues[f.key] ?? ""} placeholder={f.key === "rsi" ? "e.g. 58.4" : "Enter value"} onChange={e => setReadingValues(v => ({ ...v, [f.key]: e.target.value }))}/><small>{f.hint}</small></label>)}</div><button className="primary-button full-width" type="submit">Confirm chart readings<Check size={15}/></button></form>
    </Modal>}

    {modal === "trade" && activeAnalysis && <Modal title="A plan worth reviewing." subtitle="Confirm your simulated paper trade." onClose={() => { if (!busy) setModal(null); }}>
      <div className="order-market"><span className="order-symbol-icon"><CandlestickChart size={25}/></span><div><h3>{symbol}<span className={`direction-tag ${result.direction === "long" ? "positive" : "negative"}`}>{result.direction.toUpperCase()}</span></h3><p>{strategy.name} · {timeframe}</p></div><span className="outline-tag">PAPER</span></div>
      <div className="order-details"><div><span>Entry</span><strong>{formatPrice(result.entry, symbol)}</strong></div><div><span>Stop loss</span><strong className="negative">{formatPrice(result.stopLoss, symbol)}</strong></div><div><span>Take profit</span><strong className="positive">{formatPrice(result.takeProfit, symbol)}</strong></div><div><span>Size</span><strong>{result.lots.toFixed(2)} lots</strong></div><div><span>Est. risk</span><strong>{money(result.riskAmount)} <small>≤ {result.riskPercent}%</small></strong></div><div><span>R/R</span><strong>1 : {result.rewardRatio}</strong></div></div>
      <div className="warning-callout"><ShieldCheck size={18}/><p>Simulated fill only. Stop-loss and take-profit are a plan — close positions manually in your journal.</p></div>
      <label className="acknowledgement"><input type="checkbox" checked={acknowledged} onChange={e => setAcknowledged(e.target.checked)}/><span>I've reviewed the levels and understand this is paper trading with virtual funds.</span></label>
      <button className="primary-button full-width" disabled={!acknowledged || busy} onClick={() => void placeTrade()}>{busy ? <LoaderCircle size={16} className="spin"/> : <CheckCircle2 size={16}/>}Confirm paper trade<ArrowUpRight size={15}/></button>
    </Modal>}

    {modal === "close" && closingTrade && <Modal title="Close this chapter." subtitle={`${closingTrade.symbol} · ${closingTrade.direction.toUpperCase()} · ${closingTrade.lots.toFixed(2)} lots`} onClose={() => { if (!busy) setModal(null); }}>
      <form onSubmit={closeTrade}>
        <div className="info-callout"><Info size={18}/><p>Choose a simulated exit price. Realized P&L will be calculated and added to your paper balance.</p></div>
        <label className="form-field"><span>Simulated exit price</span><input type="number" step="any" min="0.000001" required value={exitPrice} onChange={e => setExitPrice(e.target.value)}/></label>
        <div className="exit-shortcuts"><button type="button" onClick={() => setExitPrice(String(closingTrade.stopLoss))}>At stop loss</button><button type="button" onClick={() => setExitPrice(String(closingTrade.entry))}>At entry</button><button type="button" onClick={() => setExitPrice(String(closingTrade.takeProfit))}>At take profit</button></div>
        <div className="order-details"><div><span>Entry</span><strong>{formatPrice(closingTrade.entry, closingTrade.symbol)}</strong></div><div><span>Est. P&L</span><strong className={(Number(exitPrice) - closingTrade.entry) * (closingTrade.direction === "long" ? 1 : -1) >= 0 ? "positive" : "negative"}>{Number(exitPrice) > 0 ? money((Number(exitPrice) - closingTrade.entry) * (closingTrade.direction === "long" ? 1 : -1) * closingTrade.lots * 100000 * (closingTrade.symbol.startsWith("USD/") ? 1 / Number(exitPrice) : 1)) : "—"}</strong></div></div>
        <button type="submit" className="primary-button full-width" disabled={busy}>{busy ? <LoaderCircle size={16} className="spin"/> : <CheckCircle2 size={16}/>}Close paper position</button>
      </form>
    </Modal>}

    {modal === "settings" && <Modal title="Your personal workspace." subtitle="A little space to build a more disciplined process." onClose={() => { if (!busy) setModal(null); }}>
      <div className="account-identity"><span className="avatar large-avatar">DT</span><div><h3>Demo trader</h3><p>Paper trading account · USD</p></div><span className="outline-tag">FREE</span></div>
      <div className="order-details"><div><span>Paper balance</span><strong>{money(data.balance)}</strong></div><div><span>Open positions</span><strong>{openTrades.length} / 5</strong></div><div><span>Max combined risk</span><strong>5% of balance</strong></div><div><span>Saved strategies</span><strong>{data.strategies.length} / 30</strong></div></div>
      <div className="info-callout"><ShieldCheck size={18}/><p>Your workspace is saved to this browser using a private cookie. No brokerage connection or real-money orders are supported.</p></div>
      <div className="reset-account"><div><h4>Start fresh</h4><p>Reset balance to $10,000 and delete analyses and trades. Saved strategies are kept.</p></div>{!resetConfirm ? <button className="secondary-button small" onClick={() => setResetConfirm(true)}>Reset paper account</button> : <div className="reset-confirm"><p>This permanently removes your paper trade history.</p><button className="danger-button" disabled={busy} onClick={() => void resetAccount()}>{busy ? "Resetting…" : "Yes, reset account"}</button><button className="text-button" onClick={() => setResetConfirm(false)}>Keep my progress</button></div>}</div>
    </Modal>}
  </div>;
}
function NumberField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) { return <label className="form-field"><span>{label}</span><input type="number" min={min} max={max} value={value} onChange={e => onChange(Number(e.target.value))}/></label>; }
