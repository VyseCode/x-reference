import { badRequest } from "./errors";

export interface CursorPayload {
  c: string; // ISO createdAt
  i: string; // _id hex
}

export function clampLimit(raw: string | null | undefined, fallback = 20): number {
  if (raw === null || raw === undefined || raw === "") return fallback;
  const n = Number.parseInt(raw, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(100, Math.max(1, n));
}

export function encodeCursor(c: Date | string, i: string): string {
  const payload: CursorPayload = { c: c instanceof Date ? c.toISOString() : c, i };
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

export function decodeCursor(raw: string | null | undefined): CursorPayload | null {
  if (!raw) return null;
  try {
    const json = Buffer.from(raw, "base64url").toString("utf8");
    const parsed = JSON.parse(json) as Partial<CursorPayload>;
    if (typeof parsed.c !== "string" || typeof parsed.i !== "string") throw new Error("bad cursor");
    if (!/^[a-f\d]{24}$/i.test(parsed.i)) throw new Error("bad cursor");
    const d = new Date(parsed.c);
    if (Number.isNaN(d.getTime())) throw new Error("bad cursor");
    return { c: d.toISOString(), i: parsed.i };
  } catch {
    throw badRequest("Invalid cursor");
  }
}

/** Mongo filter fragment for "older than cursor" in desc (createdAt,_id) order. */
export function cursorFilterDesc(cursor: CursorPayload | null): Record<string, unknown> {
  if (!cursor) return {};
  return {
    $or: [
      { createdAt: { $lt: new Date(cursor.c) } },
      { createdAt: new Date(cursor.c), _id: { $lt: cursor.i } },
    ],
  };
}

export function pageMeta<T extends { _id: unknown; createdAt: Date }>(docs: T[], limit: number): { items: T[]; nextCursor: string | null } {
  if (docs.length > limit) {
    const items = docs.slice(0, limit);
    const last = items[items.length - 1];
    return { items, nextCursor: encodeCursor(last.createdAt, String(last._id)) };
  }
  return { items: docs, nextCursor: null };
}
