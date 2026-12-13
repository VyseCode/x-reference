import { requireUser } from "@/lib/auth";
import { addMemberSchema, objectId } from "@/lib/schemas";
import { addMember, removeMember } from "@/lib/services/list-service";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = await req.json().catch(() => { throw new Error("Invalid JSON"); });
    const input = addMemberSchema.parse(body);
    const list = await addMember(id, user.id, input.userId);
    return ok({ list });
  } catch (err) {
    if (err instanceof Error && err.message === "Invalid JSON") {
      return Response.json({ ok: false, error: { code: "bad_request", message: "Invalid JSON body" } }, { status: 400 });
    }
    return errorResponse(err);
  }
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const url = new URL(req.url);
    const userId = url.searchParams.get("userId") ?? "";
    objectId.parse(userId);
    const list = await removeMember(id, user.id, userId);
    return ok({ list });
  } catch (err) {
    return errorResponse(err);
  }
}
