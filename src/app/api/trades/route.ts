import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { analyses, paperTrades, workspaces } from "@/db/schema";
import { apiError, getWorkspace, isUuid } from "@/lib/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!isUuid(body.analysisId)) throw new Error("Run an analysis before placing a paper trade.");
    const workspace = await getWorkspace();
    const trade = await db.transaction(async tx => {
      const [account] = await tx.select().from(workspaces).where(eq(workspaces.id, workspace.id)).for("update");
      const [analysis] = await tx.select().from(analyses).where(and(eq(analyses.id, body.analysisId), eq(analyses.workspaceId, workspace.id))).limit(1);
      if (!analysis) throw new Error("Analysis not found. Run a new analysis.");
      const result = analysis.result;
      if (result.signal === "WAIT") throw new Error("This setup has not met every enabled strategy rule.");
      if (result.lots < 0.01) throw new Error("The position is below the minimum 0.01 lot size.");
      if (result.riskAmount > account.balance * result.riskPercent / 100 + 0.01) throw new Error("Your balance changed after this analysis. Analyze the setup again to refresh your position size.");
      const open = await tx.select().from(paperTrades).where(and(eq(paperTrades.workspaceId, workspace.id), eq(paperTrades.status, "open")));
      if (open.length >= 5) throw new Error("Close a paper position first. Your account supports five open positions.");
      if (open.reduce((sum, t) => sum + t.riskAmount, 0) + result.riskAmount > account.balance * 0.05 + 0.01) throw new Error("This position would exceed the 5% total open-risk limit.");
      const [previous] = await tx.select({ id: paperTrades.id }).from(paperTrades).where(eq(paperTrades.analysisId, analysis.id)).limit(1);
      if (previous) throw new Error("A paper trade has already been placed for this analysis.");
      const [created] = await tx.insert(paperTrades).values({ workspaceId: workspace.id, analysisId: analysis.id, symbol: analysis.symbol, direction: result.direction, entry: result.entry, stopLoss: result.stopLoss, takeProfit: result.takeProfit, lots: result.lots, riskAmount: result.riskAmount, notes: `${analysis.strategyName} · ${analysis.source} data · simulated fill` }).returning();
      return created;
    });
    return Response.json(trade);
  } catch (error) { return apiError(error); }
}
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    if (!isUuid(body.id) || !Number.isFinite(body.exitPrice) || body.exitPrice <= 0) throw new Error("Enter a valid exit price.");
    const workspace = await getWorkspace();
    const trade = await db.transaction(async tx => {
      await tx.select({ id: workspaces.id }).from(workspaces).where(eq(workspaces.id, workspace.id)).for("update");
      const [position] = await tx.select().from(paperTrades).where(and(eq(paperTrades.id, body.id), eq(paperTrades.workspaceId, workspace.id))).for("update");
      if (!position || position.status !== "open") throw new Error("This position is no longer open.");
      if (body.exitPrice > position.entry * 10) throw new Error("That exit price appears too far from entry. Please check it.");
      const quoteConversion = position.symbol.startsWith("USD/") ? 1 / body.exitPrice : 1;
      const pnl = Number(((body.exitPrice - position.entry) * (position.direction === "long" ? 1 : -1) * position.lots * 100000 * quoteConversion).toFixed(2));
      const [closed] = await tx.update(paperTrades).set({ status: "closed", exitPrice: body.exitPrice, pnl, closedAt: new Date() }).where(eq(paperTrades.id, position.id)).returning();
      await tx.update(workspaces).set({ balance: sql`${workspaces.balance} + ${pnl}` }).where(eq(workspaces.id, workspace.id));
      return closed;
    });
    return Response.json(trade);
  } catch (error) { return apiError(error); }
}
