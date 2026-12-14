import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { registerSchema, loginSchema, createPostSchema, updateProfileSchema, createListSchema, updateListSchema } from "../../src/lib/schemas";
import { escapeRegex, extractHashtags, extractMentions, sanitizeQuery } from "../../src/lib/search";
import { encodeCursor, decodeCursor, clampLimit } from "../../src/lib/pagination";
import { formatCount, relativeTime } from "../../src/lib/serialize";

describe("registerSchema", () => {
  it("accepts valid payload and normalizes", () => {
    const v = registerSchema.parse({ email: "  Maya@Test.COM ", password: "Demo1234!", username: "Maya_Builds", displayName: " Maya Chen " });
    assert.equal(v.email, "maya@test.com");
    assert.equal(v.username, "maya_builds");
    assert.equal(v.displayName, "Maya Chen");
  });
  it("rejects weak password", () => {
    assert.throws(() => registerSchema.parse({ email: "a@b.co", password: "short", username: "abc123", displayName: "A" }));
  });
  it("rejects unknown fields (strict)", () => {
    assert.throws(() => registerSchema.parse({ email: "a@b.co", password: "Demo1234!", username: "abc123", displayName: "A", role: "admin" }));
  });
  it("rejects bad username", () => {
    assert.throws(() => registerSchema.parse({ email: "a@b.co", password: "Demo1234!", username: "ab", displayName: "A" }));
    assert.throws(() => registerSchema.parse({ email: "a@b.co", password: "Demo1234!", username: "has-dash", displayName: "A" }));
  });
});

describe("loginSchema", () => {
  it("accepts valid", () => {
    assert.equal(loginSchema.parse({ email: "a@b.co", password: "x" }).email, "a@b.co");
  });
  it("rejects unknown fields", () => {
    assert.throws(() => loginSchema.parse({ email: "a@b.co", password: "x", userId: "1" }));
  });
});

describe("createPostSchema", () => {
  it("accepts 280 chars, rejects 281", () => {
    assert.ok(createPostSchema.parse({ content: "a".repeat(280) }));
    assert.throws(() => createPostSchema.parse({ content: "a".repeat(281) }));
  });
  it("rejects empty/whitespace", () => {
    assert.throws(() => createPostSchema.parse({ content: "   " }));
  });
  it("rejects reply+quote together", () => {
    const id = "a".repeat(24);
    assert.throws(() => createPostSchema.parse({ content: "hi", replyToId: id, quotePostId: id }));
  });
  it("rejects invalid ids", () => {
    assert.throws(() => createPostSchema.parse({ content: "hi", replyToId: "nope" }));
  });
});

describe("updateProfileSchema (locked fields)", () => {
  it("accepts whitelisted patch", () => {
    assert.ok(updateProfileSchema.parse({ bio: "hello" }));
  });
  it("rejects identity/count fields", () => {
    for (const bad of [{ followerCount: 5 }, { username: "new" }, { email: "x@y.z" }, { _id: "a".repeat(24) }, { seedKey: "x" }, { postCount: 1 }]) {
      assert.throws(() => updateProfileSchema.parse(bad), JSON.stringify(bad));
    }
  });
  it("rejects empty patch", () => {
    assert.throws(() => updateProfileSchema.parse({}));
  });
  it("rejects invalid color/density enums", () => {
    assert.throws(() => updateProfileSchema.parse({ avatarColor: "#000000" }));
    assert.throws(() => updateProfileSchema.parse({ density: "huge" }));
  });
});

describe("createListSchema", () => {
  it("accepts valid, rejects >25 name", () => {
    assert.ok(createListSchema.parse({ name: "Design" }));
    assert.throws(() => createListSchema.parse({ name: "x".repeat(26) }));
  });
  it("accepts optional isPublic visibility (issue #11)", () => {
    assert.equal(createListSchema.parse({ name: "Design", isPublic: true }).isPublic, true);
    assert.equal(createListSchema.parse({ name: "Design" }).isPublic, undefined);
    assert.throws(() => createListSchema.parse({ name: "Design", isPublic: "yes" }));
    assert.throws(() => createListSchema.parse({ name: "Design", followerCount: 99 }));
  });
});

describe("updateListSchema visibility (issue #11)", () => {
  it("accepts visibility-only patch", () => {
    assert.equal(updateListSchema.parse({ isPublic: false }).isPublic, false);
    assert.equal(updateListSchema.parse({ isPublic: true }).isPublic, true);
  });
  it("rejects empty patch and locked counter fields", () => {
    assert.throws(() => updateListSchema.parse({}));
    assert.throws(() => updateListSchema.parse({ followerCount: 5 }));
    assert.throws(() => updateListSchema.parse({ memberCount: 5 }));
    assert.throws(() => updateListSchema.parse({ ownerId: "a".repeat(24) }));
  });
});

describe("search helpers", () => {
  it("escapeRegex neutralizes metachars", () => {
    assert.equal(escapeRegex(".*"), "\\.\\*");
    assert.equal(escapeRegex("a+b?"), "a\\+b\\?");
    assert.equal(escapeRegex("[test]"), "\\[test\\]");
  });
  it("sanitizeQuery trims and caps at 100", () => {
    assert.equal(sanitizeQuery("  hi  "), "hi");
    assert.equal(sanitizeQuery("x".repeat(150)).length, 100);
    assert.equal(sanitizeQuery(null), "");
  });
  it("extractHashtags lowercases", () => {
    assert.deepEqual(extractHashtags("Love #Design and #UX!"), ["#design", "#ux"]);
  });
  it("extractMentions dedupes and caps", () => {
    assert.deepEqual(extractMentions("@Maya hi @maya @devpatel"), ["maya", "devpatel"]);
  });
});

describe("pagination", () => {
  it("cursor round-trips", () => {
    const c = encodeCursor(new Date("2026-01-02T03:04:05.000Z"), "a".repeat(24));
    const d = decodeCursor(c);
    assert.equal(d?.i, "a".repeat(24));
    assert.equal(d?.c, "2026-01-02T03:04:05.000Z");
  });
  it("tampered cursor throws", () => {
    assert.throws(() => decodeCursor("!!!not-base64!!!"));
    assert.throws(() => decodeCursor(Buffer.from(JSON.stringify({ c: "x", i: "y" })).toString("base64url")));
  });
  it("clampLimit bounds 1..100", () => {
    assert.equal(clampLimit("500"), 100);
    assert.equal(clampLimit("0"), 1);
    assert.equal(clampLimit(null), 20);
    assert.equal(clampLimit("abc"), 20);
    assert.equal(clampLimit("7"), 7);
  });
});

describe("serialize helpers", () => {
  it("formatCount", () => {
    assert.equal(formatCount(0), "0");
    assert.equal(formatCount(999), "999");
    assert.equal(formatCount(1500), "1.5K");
    assert.equal(formatCount(2000), "2K");
    assert.equal(formatCount(1_500_000), "1.5M");
  });
  it("relativeTime", () => {
    const now = Date.parse("2026-06-01T12:00:00Z");
    assert.equal(relativeTime("2026-06-01T11:59:30Z", now), "30s");
    assert.equal(relativeTime("2026-06-01T11:00:00Z", now), "1h");
    assert.equal(relativeTime("2026-05-30T12:00:00Z", now), "2d");
  });
});
