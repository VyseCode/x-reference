import { NextResponse } from "next/server";
import { registerSchema } from "@/lib/schemas";
import { registerUser } from "@/lib/services/auth-service";
import { signToken, COOKIE_NAME, cookieOptions } from "@/lib/auth";
import { errorResponse } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => { throw new Error("Invalid JSON"); });
    const input = registerSchema.parse(body);
    const user = await registerUser(input);
    const token = await signToken(user.id);
    const res = NextResponse.json({ ok: true, data: { user } }, { status: 201 });
    res.cookies.set(COOKIE_NAME, token, cookieOptions());
    return res;
  } catch (err) {
    if (err instanceof Error && err.message === "Invalid JSON") {
      return NextResponse.json({ ok: false, error: { code: "bad_request", message: "Invalid JSON body" } }, { status: 400 });
    }
    return errorResponse(err);
  }
}
