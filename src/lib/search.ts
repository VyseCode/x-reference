export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function sanitizeQuery(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.trim().slice(0, 100);
}

export function extractHashtags(content: string): string[] {
  const matches = content.match(/#[\p{L}\p{N}_]+/gu) ?? [];
  return matches.map((m) => m.toLowerCase());
}

export function extractMentions(content: string): string[] {
  const matches = content.match(/@([a-zA-Z0-9_]{3,20})/g) ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of matches) {
    const name = m.slice(1).toLowerCase();
    if (!seen.has(name)) {
      seen.add(name);
      out.push(name);
    }
  }
  return out.slice(0, 5);
}
