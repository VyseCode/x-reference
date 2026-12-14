import { requireUser } from "@/lib/auth";
import { getDiscoverLists } from "@/lib/services/list-service";
import { clampLimit } from "@/lib/pagination";
import { errorResponse, ok } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const limit = clampLimit(url.searchParams.get("limit"), 20);
    const cursor = url.searchParams.get("cursor") ?? undefined;
    const { lists, nextCursor } = await getDiscoverLists(user.id, cursor, limit);
    return ok({ lists }, 200, { nextCursor });
  } catch (err) {
    return errorResponse(err);
  }
}
