import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { analyses, paperTrades, strategies, workspaces } from "@/db/schema";
import { apiError, getWorkspace } from "@/lib/server";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const account = await getWorkspace();
    const [savedStrategies, recentAnalyses, trades] = await Promise.all([
      db.select().from(strategies).where(eq(strategies.workspaceId, account.id)).orderBy(desc(strategies.createdAt)).limit(30),
      db.select().from(analyses).where(eq(analyses.workspaceId, account.id)).orderBy(desc(analyses.createdAt)).limit(20),
      db.select().from(paperTrades).where(eq(paperTrades.workspaceId, account.id)).orderBy(desc(paperTrades.createdAt)).limit(200),
    ]);
    return Response.json({ balance: account.balance, strategies: savedStrategies, analyses: recentAnalyses, trades });
  } catch (error) { return apiError(error); }
}
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    if (body.action !== "reset-paper-account") throw new Error("Unsupported account action.");
    const workspace = await getWorkspace();
    await db.transaction(async tx => {
      await tx.delete(paperTrades).where(eq(paperTrades.workspaceId, workspace.id));
      await tx.delete(analyses).where(eq(analyses.workspaceId, workspace.id));
      await tx.update(workspaces).set({ balance: 10000 }).where(eq(workspaces.id, workspace.id));
    });
    return Response.json({ success: true });
  } catch (error) { return apiError(error); }
}
