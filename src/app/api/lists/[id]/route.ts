import { requireUser } from "@/lib/auth";
import { objectId, updateListSchema } from "@/lib/schemas";
import { deleteList, getList, getListPosts, updateList } from "@/lib/services/list-service";
import { clampLimit } from "@/lib/pagination";
import { errorResponse, ok } from "@/lib/errors";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const url = new URL(req.url);
    if (url.searchParams.get("posts") === "1") {
      const limit = clampLimit(url.searchParams.get("limit"), 20);
      const cursor = url.searchParams.get("cursor") ?? undefined;
      const result = await getListPosts(id, user.id, user.id, cursor, limit);
      return ok({ posts: result.posts }, 200, { nextCursor: result.nextCursor });
    }
    const list = await getList(id, user.id);
    return ok({ list });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = await req.json().catch(() => { throw new Error("Invalid JSON"); });
    const patch = updateListSchema.parse(body);
    const list = await updateList(id, user.id, patch);
    return ok({ list });
  } catch (err) {
    if (err instanceof Error && err.message === "Invalid JSON") {
      return Response.json({ ok: false, error: { code: "bad_request", message: "Invalid JSON body" } }, { status: 400 });
    }
    return errorResponse(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    await deleteList(id, user.id);
    return ok({ deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
