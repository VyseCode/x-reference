import { requireUser } from "@/lib/auth";
import { objectId } from "@/lib/schemas";
import { setBookmarked } from "@/lib/services/post-service";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const result = await setBookmarked(id, user.id, true);
    return ok(result);
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const result = await setBookmarked(id, user.id, false);
    return ok(result);
  } catch (err) {
    return errorResponse(err);
  }
}
