import { getSessionUser, requireUser } from "@/lib/auth";
import { objectId } from "@/lib/schemas";
import { deletePost, getPostById, getThread } from "@/lib/services/post-service";
import { errorResponse, ok } from "@/lib/errors";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    objectId.parse(id);
    const session = await getSessionUser();
    const url = new URL(req.url);
    if (url.searchParams.get("thread") === "1") {
      const result = await getThread(id, session?.id ?? null);
      return ok(result);
    }
    const post = await getPostById(id, session?.id ?? null);
    return ok({ post });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    await deletePost(id, user.id);
    return ok({ deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
