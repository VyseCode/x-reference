import { requireUser } from "@/lib/auth";
import { createPostSchema } from "@/lib/schemas";
import { createPost } from "@/lib/services/post-service";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json().catch(() => { throw new Error("Invalid JSON"); });
    const input = createPostSchema.parse(body);
    const post = await createPost(user.id, input, input.clientMutationId);
    return ok({ post }, 201);
  } catch (err) {
    if (err instanceof Error && err.message === "Invalid JSON") {
      return Response.json({ ok: false, error: { code: "bad_request", message: "Invalid JSON body" } }, { status: 400 });
    }
    return errorResponse(err);
  }
}
