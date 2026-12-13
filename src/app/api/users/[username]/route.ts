import { getSessionUser } from "@/lib/auth";
import { profileTabSchema } from "@/lib/schemas";
import { getUserByUsername } from "@/lib/services/auth-service";
import { getUserPosts } from "@/lib/services/post-service";
import { isFollowing } from "@/lib/services/user-service";
import { clampLimit } from "@/lib/pagination";
import { errorResponse, notFound, ok } from "@/lib/errors";

export async function GET(req: Request, ctx: { params: Promise<{ username: string }> }) {
  try {
    const { username } = await ctx.params;
    const url = new URL(req.url);
    const tab = profileTabSchema.parse(url.searchParams.get("tab") ?? "posts");
    const limit = clampLimit(url.searchParams.get("limit"), 20);
    const cursor = url.searchParams.get("cursor") ?? undefined;
    const session = await getSessionUser();
    const user = await getUserByUsername(username);
    if (!user) throw notFound("User not found");
    const following = await isFollowing(session?.id ?? null, user.id);
    const { posts, nextCursor } = await getUserPosts(username, tab, session?.id ?? null, cursor, limit);
    return ok({ user, following, posts }, 200, { nextCursor });
  } catch (err) {
    return errorResponse(err);
  }
}
