import { requireUser } from "@/lib/auth";
import { objectId, pollVoteSchema } from "@/lib/schemas";
import { votePoll } from "@/lib/services/post-service";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = await req.json().catch(() => { throw new Error("Invalid JSON"); });
    const input = pollVoteSchema.parse(body);
    const result = await votePoll(id, user.id, input.optionIndex);
    return ok(result);
  } catch (err) {
    if (err instanceof Error && err.message === "Invalid JSON") {
      return Response.json({ ok: false, error: { code: "bad_request", message: "Invalid JSON body" } }, { status: 400 });
    }
    return errorResponse(err);
  }
}
