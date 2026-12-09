import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { strategies } from "@/db/schema";
import { apiError, getWorkspace, isUuid, validateStrategy } from "@/lib/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const config = validateStrategy(body.config);
    const workspace = await getWorkspace();
    const existing = await db.select({ id: strategies.id }).from(strategies).where(eq(strategies.workspaceId, workspace.id));
    if (existing.length >= 30) throw new Error("Your library is full. Delete a strategy before saving another.");
    const [saved] = await db.insert(strategies).values({ workspaceId: workspace.id, name: config.name, config }).returning();
    return Response.json(saved);
  } catch (error) { return apiError(error); }
}
export async function DELETE(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("id");
    if (!isUuid(id)) throw new Error("Invalid strategy.");
    const workspace = await getWorkspace();
    const deleted = await db.delete(strategies).where(and(eq(strategies.id, id), eq(strategies.workspaceId, workspace.id))).returning({ id: strategies.id });
    if (!deleted.length) throw new Error("Strategy not found.");
    return Response.json({ success: true });
  } catch (error) { return apiError(error); }
}
