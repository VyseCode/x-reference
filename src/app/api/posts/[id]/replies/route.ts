import { getSessionUser } from "@/lib/auth";
import { objectId } from "@/lib/schemas";
import { getThread } from "@/lib/services/post-service";
import { errorResponse, ok } from "@/lib/errors";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    objectId.parse(id);
    const session = await getSessionUser();
    const result = await getThread(id, session?.id ?? null);
    return ok(result);
  } catch (err) {
    return errorResponse(err);
  }
}
