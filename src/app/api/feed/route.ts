import { requireUser } from "@/lib/auth";
import { feedQuerySchema } from "@/lib/schemas";
import { getFeed } from "@/lib/services/post-service";
import { clampLimit } from "@/lib/pagination";
import { errorResponse, ok } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const parsed = feedQuerySchema.parse({
      tab: url.searchParams.get("tab") ?? "foryou",
      cursor: url.searchParams.get("cursor") ?? undefined,
      limit: Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get("limit") ?? "20", 10) || 20)),
    });
    const limit = clampLimit(String(parsed.limit), 20);
    const { posts, nextCursor } = await getFeed(user.id, parsed.tab, parsed.cursor, limit);
    return ok({ posts }, 200, { nextCursor });
  } catch (err) {
    return errorResponse(err);
  }
}
