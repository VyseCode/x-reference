import { requireUser } from "@/lib/auth";
import { getBookmarks } from "@/lib/services/post-service";
import { clampLimit } from "@/lib/pagination";
import { errorResponse, ok } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const limit = clampLimit(url.searchParams.get("limit"), 20);
    const cursor = url.searchParams.get("cursor") ?? undefined;
    const { posts, nextCursor } = await getBookmarks(user.id, cursor, limit);
    return ok({ posts }, 200, { nextCursor });
  } catch (err) {
    return errorResponse(err);
  }
}
