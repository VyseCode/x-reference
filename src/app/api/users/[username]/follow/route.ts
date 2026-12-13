import { requireUser } from "@/lib/auth";
import { setFollowing } from "@/lib/services/user-service";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(_req: Request, ctx: { params: Promise<{ username: string }> }) {
  try {
    const user = await requireUser();
    const { username } = await ctx.params;
    const result = await setFollowing(username, user.id, true);
    return ok(result);
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ username: string }> }) {
  try {
    const user = await requireUser();
    const { username } = await ctx.params;
    const result = await setFollowing(username, user.id, false);
    return ok(result);
  } catch (err) {
    return errorResponse(err);
  }
}
