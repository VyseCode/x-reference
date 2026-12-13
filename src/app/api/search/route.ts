import { requireUser } from "@/lib/auth";
import { searchQuerySchema } from "@/lib/schemas";
import { searchAll } from "@/lib/services/search-service";
import { errorResponse, ok } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const parsed = searchQuerySchema.parse({
      q: url.searchParams.get("q") ?? "",
      type: url.searchParams.get("type") ?? "all",
      limit: url.searchParams.get("limit") ?? undefined,
    });
    const result = await searchAll(parsed.q, parsed.type, user.id, parsed.limit);
    return ok(result);
  } catch (err) {
    return errorResponse(err);
  }
}
