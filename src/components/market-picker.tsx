"use client";
import { useMemo, useState } from "react";
import { ArrowUpRight, Search, X } from "lucide-react";
import { MARKET_CATEGORIES, MARKETS, money, type Market, type MarketCategory } from "@/lib/trading";

interface Props { current: string; onSelect: (m: Market) => void; onClose: () => void; }
export default function MarketPicker({ current, onSelect, onClose }: Props) {
  const [category, setCategory] = useState<MarketCategory | "all">("all");
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => MARKETS.filter(m =>
    (category === "all" || m.category === category) &&
    (!search || m.symbol.toLowerCase().includes(search.toLowerCase()) || m.name.toLowerCase().includes(search.toLowerCase()))
  ), [category, search]);
  return (
    <div className="picker-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="picker-modal" role="dialog" aria-label="Choose a market">
        <div className="picker-header">
          <h2>Market watch</h2>
          <div className="picker-search"><Search size={14}/><input autoFocus placeholder="Search symbol or name…" value={search} onChange={e => setSearch(e.target.value)} aria-label="Search markets"/></div>
          <button className="icon-button" onClick={onClose} aria-label="Close market picker"><X size={18}/></button>
        </div>
        <div className="picker-cats">
          <button className={category === "all" ? "active" : ""} onClick={() => setCategory("all")}>All <span>{MARKETS.length}</span></button>
          {MARKET_CATEGORIES.map(c => <button key={c.key} className={category === c.key ? "active" : ""} onClick={() => setCategory(c.key)}>{c.emoji} {c.label} <span>{MARKETS.filter(m => m.category === c.key).length}</span></button>)}
        </div>
        <div className="picker-list">
          {filtered.length === 0 && <div className="picker-empty"><Search size={22}/><p>No markets match "{search}"</p></div>}
          {filtered.map(m => (
            <button key={m.symbol} className={`picker-row ${m.symbol === current ? "picker-row-active" : ""}`} onClick={() => { onSelect(m); onClose(); }}>
              <span className="picker-flag">{m.flag}</span>
              <span className="picker-info"><strong>{m.symbol}</strong><small>{m.name}</small></span>
              <span className={`picker-change ${m.change >= 0 ? "positive" : "negative"}`}>{m.change >= 0 ? "+" : ""}{m.change.toFixed(2)}%</span>
              <span className="picker-price">{m.base.toLocaleString("en-US", { minimumFractionDigits: m.digits, maximumFractionDigits: m.digits })}</span>
              {m.symbol === current && <span className="picker-current-dot"/>}
              {m.symbol !== current && <ArrowUpRight size={14} className="picker-arrow"/>}
            </button>
          ))}
        </div>
        <div className="picker-footer">
          <span className="outline-tag">Live data: Crypto via Binance</span>
          <span className="outline-tag">Stocks/Commodities/Forex: Illustrative</span>
        </div>
      </div>
    </div>
  );
}
