import { requireUser } from "@/lib/auth";
import { objectId } from "@/lib/schemas";
import { followList, unfollowList } from "@/lib/services/list-service";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const list = await followList(id, user.id);
    return ok({ list });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const list = await unfollowList(id, user.id);
    return ok({ list });
  } catch (err) {
    return errorResponse(err);
  }
}
