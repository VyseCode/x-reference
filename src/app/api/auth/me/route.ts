import { getSessionUser } from "@/lib/auth";
import { getUserById } from "@/lib/services/auth-service";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) return ok({ user: null });
    const user = await getUserById(session.id);
    return ok({ user });
  } catch (err) {
    return errorResponse(err);
  }
}
