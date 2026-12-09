"use client";

import { useState } from "react";
import { ArrowUpRight, Bookmark, Check, ChevronDown, Layers3, LoaderCircle, Plus, ShieldCheck, SlidersHorizontal, Sparkles, TrendingUp, Zap, RotateCcw } from "lucide-react";
import { TEMPLATES, type StrategyConfig, type Timeframe } from "@/lib/trading";

interface Props {
  strategy: StrategyConfig; onChange: (value: StrategyConfig) => void; timeframe: Timeframe;
  onTimeframeChange: (value: Timeframe) => void; onAnalyze: () => void; onSave: () => void;
  onEditRules: () => void; analyzing: boolean; saving: boolean;
}
export default function StrategyPanel({ strategy, onChange, timeframe, onTimeframeChange, onAnalyze, onSave, onEditRules, analyzing, saving }: Props) {
  const [tab, setTab] = useState<"builder" | "templates">("builder");
  const update = <K extends keyof StrategyConfig>(key: K, value: StrategyConfig[K]) => onChange({ ...strategy, [key]: value });
  return <section className="strategy-card panel">
    <div className="panel-topline"><div className="panel-title"><Layers3 size={15}/>Your strategy</div><button className="text-button save-strategy" onClick={onSave} disabled={saving}>{saving ? <LoaderCircle size={13} className="spin"/> : <Bookmark size={13}/>}Save</button></div>
    <div className="strategy-tabs"><button className={tab === "builder" ? "active" : ""} onClick={() => setTab("builder")}>Strategy builder</button><button className={tab === "templates" ? "active" : ""} onClick={() => setTab("templates")}>Templates<span className="tiny-count">3</span></button></div>
    {tab === "templates" ? <div className="inline-templates"><p>A proven framework. Your own rules.</p>{TEMPLATES.map((template, i) => { const Icon = [TrendingUp, Zap, RotateCcw][i]; return <button className="inline-template" key={template.name} onClick={() => { onChange({ ...template }); setTab("builder"); }}><span className={`template-icon tone-${i}`}><Icon size={18}/></span><span><strong>{template.name}</strong><small>{i === 0 ? "Ride the trend, manage the risk" : i === 1 ? "Trade a confirmed range break" : "Find the return to the mean"}</small></span><Plus size={15}/></button>; })}<div className="template-explainer"><ShieldCheck size={17}/><p>Templates are starting points, not promises. Test every strategy before risking capital.</p></div></div> : <>
      <div className="strategy-content">
        <div className="strategy-name-row"><span className="strategy-type">{strategy.style === "trend" ? "TREND FOLLOWING" : strategy.style === "breakout" ? "MOMENTUM" : "MEAN REVERSION"}</span><span className="custom-tag">Custom</span></div>
        <input className="strategy-name-input" aria-label="Strategy name" value={strategy.name} onChange={e => update("name", e.target.value)} maxLength={80}/>
        <div className="strategy-notes-wrap"><textarea className="strategy-notes" aria-label="Strategy notes" value={strategy.notes} onChange={e => update("notes", e.target.value)} maxLength={3000} spellCheck={false}/><span className="notes-corner"><PencilIcon/></span></div>
        <p className="notes-helper">Your trading plan. The rules below drive the analysis.</p>
        <div className="strategy-selectors"><label>Timeframe<div className="select-wrap"><select value={timeframe} onChange={e => onTimeframeChange(e.target.value as Timeframe)} aria-label="Strategy timeframe"><option value="15m">15 minutes</option><option value="1H">1 hour</option><option value="4H">4 hours</option><option value="1D">1 day</option></select><ChevronDown size={12}/></div></label><label>Risk per trade<div className="select-wrap"><select value={strategy.riskPercent} onChange={e => update("riskPercent", Number(e.target.value))} aria-label="Risk per trade">{[0.25, 0.5, 1, 1.5, 2, 3, 5].map(r => <option key={r} value={r}>{r}% of balance</option>)}</select><ChevronDown size={12}/></div></label></div>
        <div className="entry-conditions-header"><span>Entry conditions</span><button className="text-button" onClick={onEditRules}><SlidersHorizontal size={11}/>Edit rules</button></div>
        <div className="condition-list">
          <label className="condition-checkbox"><input type="checkbox" checked={strategy.useTrend} onChange={e => update("useTrend", e.target.checked)}/><span className="checkbox-visual"><Check size={10}/></span><span>{strategy.style === "reversal" ? "Price extended from fast EMA" : `EMA ${strategy.fastEma} / ${strategy.slowEma} trend alignment`}</span></label>
          <label className="condition-checkbox"><input type="checkbox" checked={strategy.useRsi} onChange={e => update("useRsi", e.target.checked)}/><span className="checkbox-visual"><Check size={10}/></span><span>RSI (14) between {strategy.rsiMin} and {strategy.rsiMax}<small>mirrored for shorts</small></span></label>
          <label className="condition-checkbox"><input type="checkbox" checked={strategy.useLevel} onChange={e => update("useLevel", e.target.checked)}/><span className="checkbox-visual"><Check size={10}/></span><span>{strategy.style === "breakout" ? "Close beyond the 20-candle range" : strategy.style === "reversal" ? "Price reaches a reversal zone" : "Price confirms market structure"}</span></label>
        </div>
        <div className="reward-row"><span>Target risk / reward</span><div><span>1 :</span><select value={strategy.rewardRatio} aria-label="Risk to reward ratio" onChange={e => update("rewardRatio", Number(e.target.value))}>{[1, 1.5, 2, 2.5, 3, 4, 5].map(n => <option key={n} value={n}>{n.toFixed(1)}</option>)}</select><ChevronDown size={11}/></div></div>
      </div>
      <div className="strategy-action"><button className="primary-button analyze-button" disabled={analyzing} onClick={onAnalyze}>{analyzing ? <LoaderCircle size={16} className="spin"/> : <Sparkles size={16}/>}<span>{analyzing ? "Analyzing your setup…" : "Analyze setup"}</span>{!analyzing && <ArrowUpRight size={17}/>}</button><p><ShieldCheck size={11}/>Your rules. Your risk. You’re in control.</p></div>
    </>}
  </section>;
}
function PencilIcon() { return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m16 3 5 5M3 21l5-1 13-13a2 2 0 0 0-5-5L3 15z"/></svg>; }
