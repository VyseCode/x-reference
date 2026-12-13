import { requireUser } from "@/lib/auth";
import { objectId } from "@/lib/schemas";
import { recordView } from "@/lib/services/post-service";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const result = await recordView(id);
    return ok(result);
  } catch (err) {
    return errorResponse(err);
  }
}
