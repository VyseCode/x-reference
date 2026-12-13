import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

/** Minimal .env.local loader for standalone scripts (tsx seed). Next.js loads env itself for server code. */
export function loadEnvLocal(): void {
  if (process.env.MONGODB_URI && process.env.JWT_SECRET) return;
  const path = resolve(process.cwd(), ".env.local");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = value;
  }
}
