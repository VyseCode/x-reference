import { requireUser } from "@/lib/auth";
import { updateProfileSchema } from "@/lib/schemas";
import { updateProfile } from "@/lib/services/user-service";
import { errorResponse, ok } from "@/lib/errors";

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json().catch(() => { throw new Error("Invalid JSON"); });
    const patch = updateProfileSchema.parse(body);
    const updated = await updateProfile(user.id, patch as Record<string, unknown>);
    return ok({ user: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "Invalid JSON") {
      return Response.json({ ok: false, error: { code: "bad_request", message: "Invalid JSON body" } }, { status: 400 });
    }
    return errorResponse(err);
  }
}
