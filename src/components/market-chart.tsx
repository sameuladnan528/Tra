"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Minimize2, SlidersHorizontal, Minus, Plus, RotateCcw, Radio, X, ImageIcon, PencilLine, ChevronDown, Wifi } from "lucide-react";
import { emaSeries, formatPrice, marketFor, type Candle, type DataSource, type Timeframe } from "@/lib/trading";

interface Props {
  candles: Candle[]; symbol: string; timeframe: Timeframe; source: DataSource; imageUrl: string | null;
  livePrice?: number; liveFetching?: boolean;
  onOpenPicker: () => void; onTimeframeChange: (timeframe: Timeframe) => void;
  onReadings: () => void; onRemoveImage: () => void; fastEma: number; slowEma: number;
}
export default function MarketChart({ candles, symbol, timeframe, source, imageUrl, livePrice, liveFetching, onOpenPicker, onTimeframeChange, onReadings, onRemoveImage, fastEma, slowEma }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [indicators, setIndicators] = useState(true);
  const [zoom, setZoom] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const [dimensions, setDimensions] = useState({ width: 850, height: 316 });
  const chartRef = useRef<HTMLDivElement>(null);
  const market = marketFor(symbol);

  useEffect(() => {
    const node = chartRef.current;
    if (!node) return;
    const measure = () => {
      const width  = Math.max(280, Math.round(node.clientWidth));
      const height = Math.max(200, Math.round(node.clientHeight));
      setDimensions(p => p.width === width && p.height === height ? p : { width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [imageUrl, expanded]);

  const compact = dimensions.width < 550;
  const visible = useMemo(() => candles.slice(-Math.max(24, (compact ? 48 : 96) - zoom * (compact ? 6 : 16))), [candles, zoom, compact]);
  const allFast = useMemo(() => emaSeries(candles.map(c => c.close), fastEma).slice(-visible.length), [candles, fastEma, visible.length]);
  const allSlow = useMemo(() => emaSeries(candles.map(c => c.close), slowEma).slice(-visible.length), [candles, slowEma, visible.length]);

  const W = dimensions.width, H = dimensions.height;
  const left = 14, right = compact ? 66 : 75, top = 29, bottom = 60;
  const plotW = W - left - right;
  const low  = Math.min(...visible.map(c => c.low),  ...(indicators ? allSlow : []));
  const high = Math.max(...visible.map(c => c.high));
  const span = Math.max(high - low, market.pip * 10);
  const min = low - span * 0.1, max = high + span * 0.14;
  const y = (price: number) => top + (max - price) / (max - min) * (H - top - bottom);
  const x = (i: number) => left + (i + 0.5) / visible.length * plotW;
  const last     = visible[visible.length - 1];
  const rangeChange = visible[0] ? (last.close / visible[0].open - 1) * 100 : 0;
  const selected = hover === null ? last : visible[Math.min(visible.length - 1, hover)];
  const maxVolume = Math.max(...visible.map(c => c.volume), 1);
  const support   = allSlow[Math.max(0, allSlow.length - 15)];
  const line = (values: number[]) => values.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(2)},${y(p).toFixed(2)}`).join(" ");
  const displayPrice = livePrice ?? last.close;
  const isLive = source === "live";
  const sourceLabel = isLive ? "Live · Binance" : source === "csv" ? "Your OHLC data" : source === "manual" ? "Chart reference" : "Demo feed";

  return <>
    {expanded && <div className="chart-scrim" onClick={() => setExpanded(false)} />}
    <section className={`market-card panel ${expanded ? "chart-expanded" : ""}`} aria-label="Market chart">
      <div className="panel-topline">
        <div className="panel-title"><span className="section-marker" />Market chart</div>
        <span className={`source-badge ${isLive ? "source-badge-live" : ""}`}>
          {isLive ? <Wifi size={10}/> : <i/>}{sourceLabel}{liveFetching && <span className="live-loading">…</span>}
        </span>
      </div>

      {/* Toolbar */}
      <div className="chart-toolbar">
        <button className="market-select-wrap" onClick={onOpenPicker} aria-label="Open market picker">
          <div className="currency-pair">
            <span className="currency-flag euro">{market.flag}</span>
          </div>
          <div className="market-select-text">
            <div className="market-select-label">{symbol}<ChevronDown size={13}/></div>
            <span>{market.name}</span>
          </div>
        </button>
        <div className="chart-toolbar-right">
          <div className="timeframe-switch" aria-label="Chart timeframe">
            {(["15m","1H","4H","1D"] as Timeframe[]).map(t =>
              <button key={t} className={timeframe === t ? "selected" : ""} onClick={() => onTimeframeChange(t)}>{t}</button>
            )}
          </div>
          <span className="toolbar-divider"/>
          <button title={indicators ? "Hide indicators" : "Show indicators"} aria-label="Toggle indicators" aria-pressed={indicators} className={`icon-button ${indicators ? "indicator-active" : ""}`} onClick={() => setIndicators(!indicators)}><SlidersHorizontal size={15}/></button>
          <button className="icon-button expand-button" aria-label={expanded ? "Exit expanded chart" : "Expand chart"} onClick={() => setExpanded(!expanded)}>
            {expanded ? <Minimize2 size={15}/> : <Maximize2 size={15}/>}
          </button>
        </div>
      </div>

      {/* Content */}
      {imageUrl ? (
        <div className="uploaded-chart">
          <img src={imageUrl} alt="Your uploaded forex chart"/>
          <div className="image-toolbar">
            <span><ImageIcon size={13}/>Screenshot reference</span>
            <button onClick={onReadings}><PencilLine size={12}/>Chart readings</button>
            <button aria-label="Remove chart image" onClick={onRemoveImage}><X size={14}/></button>
          </div>
          <div className="image-note">Images are visual references. Analysis uses the indicator readings you provide.</div>
        </div>
      ) : <>
        <div className="chart-quote">
          <strong>{formatPrice(displayPrice, symbol)}</strong>
          <span className={rangeChange >= 0 ? "positive" : "negative"}>{rangeChange >= 0 ? "+" : ""}{rangeChange.toFixed(2)}% <span className="quote-caption">{isLive ? "live range" : "visible range"}</span></span>
          {isLive && <span className="live-dot-badge"><i/>LIVE</span>}
          <span className="chart-ohlc">O <b>{formatPrice(selected.open, symbol)}</b><span>H <b>{formatPrice(selected.high, symbol)}</b></span><span>L <b>{formatPrice(selected.low, symbol)}</b></span></span>
        </div>
        <div className="svg-chart" ref={chartRef}>
          <svg viewBox={`0 0 ${W} ${H}`} role="img"
            aria-label={`${symbol} ${timeframe} candlestick chart`}
            onMouseMove={e => { const rect = e.currentTarget.getBoundingClientRect(); const px = (e.clientX - rect.left) / rect.width * W; setHover(Math.max(0, Math.min(visible.length - 1, Math.floor((px - left) / plotW * visible.length)))); }}
            onMouseLeave={() => setHover(null)}
          >
            <defs>
              <linearGradient id="supportFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#b5e986" stopOpacity="0.06"/><stop offset="100%" stopColor="#b5e986" stopOpacity="0.015"/></linearGradient>
              <clipPath id="chartClip"><rect x={left} y={top - 10} width={plotW} height={H - top - 24}/></clipPath>
            </defs>
            {/* Grid */}
            {Array.from({ length: 6 }, (_, i) => { const yy = top + i * (H - top - bottom) / 5; const price = max - i / 5 * (max - min); return <g key={`h${i}`}><line x1={left} x2={W - right + 2} y1={yy} y2={yy} stroke="#242a2e" strokeWidth="0.7" strokeDasharray="3 5"/><text x={W - right + 10} y={yy + 3} fill="#727b83" fontSize={compact ? "8.5" : "9.5"} fontFamily="monospace">{formatPrice(price, symbol)}</text></g>; })}
            {Array.from({ length: compact ? 5 : 8 }, (_, i) => { const count = compact ? 5 : 8; const xx = left + (i + 0.4) / count * plotW; const candle = visible[Math.min(visible.length - 1, Math.floor(i / count * visible.length))]; return <g key={`v${i}`}><line x1={xx} x2={xx} y1={top} y2={H - 32} stroke="#242a2e" strokeWidth="0.7" strokeDasharray="3 5"/><text x={xx} y={H - 10} fill="#727b83" fontSize="9" textAnchor="middle">{timeframe === "1D" ? new Date(candle.time).toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" }) : new Date(candle.time).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })}</text></g>; })}
            <g clipPath="url(#chartClip)">
              {/* Support zone */}
              {indicators && support && <><rect x={left} y={y(support + span * 0.055)} width={plotW} height={Math.max(7, y(support - span * 0.055) - y(support + span * 0.055))} fill="url(#supportFill)"/><line x1={left} x2={W - right} y1={y(support)} y2={y(support)} stroke="#7a9e69" strokeWidth="0.6" strokeDasharray="5 5" opacity="0.65"/><text x={left + 13} y={y(support) - 8} fill="#72876a" fontSize="8" letterSpacing="1.5">SUPPORT ZONE</text></>}
              {/* Candles */}
              {visible.map((c, i) => { const green = c.close >= c.open; const color = green ? "#a8d6ad" : "#dc848a"; const bodyY = y(Math.max(c.open, c.close)); const bodyH = Math.max(1.3, Math.abs(y(c.open) - y(c.close))); const bw = Math.max(2.2, plotW / visible.length * 0.52); return <g key={c.time}><line x1={x(i)} x2={x(i)} y1={y(c.high)} y2={y(c.low)} stroke={color} strokeWidth="1"/><rect x={x(i) - bw / 2} y={bodyY} width={bw} height={bodyH} rx="0.45" fill={color}/><rect x={x(i) - bw / 2} y={H - 33 - c.volume / maxVolume * 27} width={bw} height={c.volume / maxVolume * 27} fill={color} opacity="0.22" rx="0.4"/></g>; })}
              {/* EMAs */}
              {indicators && <><path d={line(allSlow)} fill="none" stroke="#c6a976" strokeWidth="1.3" opacity="0.8"/><path d={line(allFast)} fill="none" stroke="#8c9fd0" strokeWidth="1.35" opacity="0.9"/></>}
              {/* Crosshair */}
              {hover !== null && <><line x1={x(hover)} x2={x(hover)} y1={top} y2={H - 32} stroke="#737c87" strokeWidth="0.8" strokeDasharray="3 3"/><line x1={left} x2={W - right} y1={y(selected.close)} y2={y(selected.close)} stroke="#737c87" strokeWidth="0.8" strokeDasharray="3 3"/><circle cx={x(hover)} cy={y(selected.close)} r="3" fill="#b9e98b"/></>}
            </g>
            {/* Last price line */}
            <line x1={left} x2={W - right + 4} y1={y(displayPrice)} y2={y(displayPrice)} stroke="#a7d785" strokeWidth="0.8" strokeDasharray="3 4" opacity="0.65"/>
            <rect x={W - right + 3} y={y(displayPrice) - 9.5} width={68} height={19} rx="3" fill={isLive ? "#7ec94e" : "#b6e58d"}/>
            <text x={W - right + 37} y={y(displayPrice) + 3.1} fill="#172214" fontSize="10" fontWeight="600" textAnchor="middle" fontFamily="monospace">{formatPrice(displayPrice, symbol)}</text>
          </svg>
          {indicators && <div className="indicator-legend"><span><i className="legend-fast"/>EMA {fastEma} <b>{formatPrice(allFast.at(-1)!, symbol)}</b></span><span><i className="legend-slow"/>EMA {slowEma} <b>{formatPrice(allSlow.at(-1)!, symbol)}</b></span></div>}
        </div>
      </>}

      <div className="chart-footer">
        <span><Radio size={11}/>{sourceLabel}<span className="footer-dot">·</span>{timeframe}</span>
        <div className="chart-zoom">
          <button aria-label="Zoom out"       disabled={zoom === 0} onClick={() => setZoom(Math.max(0, zoom - 1))}><Minus size={12}/></button>
          <button aria-label="Zoom in"        disabled={zoom === 4} onClick={() => setZoom(Math.min(4, zoom + 1))}><Plus size={12}/></button>
          <button aria-label="Reset chart zoom" onClick={() => { setZoom(0); setHover(null); }}><RotateCcw size={11}/></button>
          <span>UTC</span>
        </div>
      </div>
    </section>
  </>;
}
