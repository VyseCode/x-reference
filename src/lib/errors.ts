import { NextResponse } from "next/server";
import { ZodError } from "zod";
import mongoose from "mongoose";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (msg = "Validation failed", details?: unknown) => new ApiError(400, "bad_request", msg, details);
export const unauthorized = (msg = "Authentication required") => new ApiError(401, "unauthorized", msg);
export const forbidden = (msg = "Forbidden") => new ApiError(403, "forbidden", msg);
export const notFound = (msg = "Not found") => new ApiError(404, "not_found", msg);
export const conflict = (msg = "Conflict") => new ApiError(409, "conflict", msg);

export function errorResponse(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { ok: false, error: { code: err.code, message: err.message, ...(err.details !== undefined ? { details: err.details } : {}) } },
      { status: err.status }
    );
  }
  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    return NextResponse.json(
      { ok: false, error: { code: "bad_request", message: "Validation failed", details } },
      { status: 400 }
    );
  }
  if (err instanceof mongoose.Error.CastError) {
    return NextResponse.json({ ok: false, error: { code: "bad_request", message: "Invalid identifier" } }, { status: 400 });
  }
  if (err && typeof err === "object" && (err as { code?: number }).code === 11000) {
    return NextResponse.json({ ok: false, error: { code: "conflict", message: "Resource already exists" } }, { status: 409 });
  }
  if (err instanceof mongoose.Error || (err instanceof Error && /connect|ECONNREFUSED|topology/i.test(err.message))) {
    console.error("[db]", err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false, error: { code: "unavailable", message: "Database unavailable" } }, { status: 503 });
  }
  console.error("[unhandled]", err);
  return NextResponse.json({ ok: false, error: { code: "internal", message: "Internal server error" } }, { status: 500 });
}

export function ok(data: unknown, status = 200, meta?: Record<string, unknown>): NextResponse {
  return NextResponse.json({ ok: true, data, ...(meta ? { meta } : {}) }, { status });
}
