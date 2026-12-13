import { requireUser } from "@/lib/auth";
import { createListSchema } from "@/lib/schemas";
import { createList, getMyLists } from "@/lib/services/list-service";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    const lists = await getMyLists(user.id);
    return ok({ lists });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json().catch(() => { throw new Error("Invalid JSON"); });
    const input = createListSchema.parse(body);
    const list = await createList(user.id, input);
    return ok({ list }, 201);
  } catch (err) {
    if (err instanceof Error && err.message === "Invalid JSON") {
      return Response.json({ ok: false, error: { code: "bad_request", message: "Invalid JSON body" } }, { status: 400 });
    }
    return errorResponse(err);
  }
}
