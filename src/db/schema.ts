import { pgTable, uuid, varchar, text, doublePrecision, jsonb, timestamp } from "drizzle-orm/pg-core";
import type { AnalysisResult, StrategyConfig } from "@/lib/trading";

export const workspaces = pgTable("workspaces", {
  id: uuid("id").defaultRandom().primaryKey(),
  balance: doublePrecision("balance").notNull().default(10000),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const strategies = pgTable("strategies", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 80 }).notNull(),
  config: jsonb("config").$type<StrategyConfig>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const analyses = pgTable("analyses", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  symbol: varchar("symbol", { length: 12 }).notNull(),
  timeframe: varchar("timeframe", { length: 5 }).notNull(),
  strategyName: varchar("strategy_name", { length: 80 }).notNull(),
  source: varchar("source", { length: 12 }).notNull(),
  result: jsonb("result").$type<AnalysisResult>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const paperTrades = pgTable("paper_trades", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  analysisId: uuid("analysis_id").notNull().unique().references(() => analyses.id),
  symbol: varchar("symbol", { length: 12 }).notNull(),
  direction: varchar("direction", { length: 5 }).notNull(),
  entry: doublePrecision("entry").notNull(),
  stopLoss: doublePrecision("stop_loss").notNull(),
  takeProfit: doublePrecision("take_profit").notNull(),
  lots: doublePrecision("lots").notNull(),
  riskAmount: doublePrecision("risk_amount").notNull(),
  status: varchar("status", { length: 8 }).notNull().default("open"),
  exitPrice: doublePrecision("exit_price"),
  pnl: doublePrecision("pnl"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  closedAt: timestamp("closed_at"),
});
