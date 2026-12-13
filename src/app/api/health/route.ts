import { connectDB } from "@/lib/db";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    await connectDB();
    return ok({ status: "ok" });
  } catch (err) {
    return errorResponse(err);
  }
}
