import { requireUser } from "@/lib/auth";
import { markReadSchema } from "@/lib/schemas";
import { listNotifications, markAllRead, markRead } from "@/lib/services/notification-service";
import { clampLimit } from "@/lib/pagination";
import { errorResponse, ok } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const limit = clampLimit(url.searchParams.get("limit"), 20);
    const cursor = url.searchParams.get("cursor") ?? undefined;
    const result = await listNotifications(user.id, cursor, limit);
    return ok({ notifications: result.notifications }, 200, { nextCursor: result.nextCursor, unreadCount: result.unreadCount });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json().catch(() => { throw new Error("Invalid JSON"); });
    const input = markReadSchema.parse(body);
    await markRead(user.id, input.notificationId);
    return ok({ marked: true });
  } catch (err) {
    if (err instanceof Error && err.message === "Invalid JSON") {
      return Response.json({ ok: false, error: { code: "bad_request", message: "Invalid JSON body" } }, { status: 400 });
    }
    return errorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    if (url.pathname.endsWith("/read-all")) {
      const result = await markAllRead(user.id);
      return ok(result);
    }
    return Response.json({ ok: false, error: { code: "not_found", message: "Not found" } }, { status: 404 });
  } catch (err) {
    return errorResponse(err);
  }
}
