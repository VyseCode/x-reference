import { requireUser } from "@/lib/auth";
import { markAllRead } from "@/lib/services/notification-service";
import { errorResponse, ok } from "@/lib/errors";

export async function POST() {
  try {
    const user = await requireUser();
    const result = await markAllRead(user.id);
    return ok(result);
  } catch (err) {
    return errorResponse(err);
  }
}
