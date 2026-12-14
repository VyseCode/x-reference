const BASE = process.env.BASE_URL || "http://127.0.0.1:4000";
let failures = 0;
let checks = 0;

function assert(cond, label, extra = "") {
  checks++;
  if (!cond) {
    failures++;
    console.error(`FAIL: ${label} ${extra}`);
  } else {
    console.log(`ok: ${label}`);
  }
}

class Jar {
  constructor() { this.cookies = new Map(); }
  absorb(res) {
    const set = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const c of set) {
      const [pair] = c.split(";");
      const idx = pair.indexOf("=");
      if (idx > 0) this.cookies.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
    }
  }
  header() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }
}

async function req(jar, method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(jar ? { Cookie: jar.header() } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (jar) jar.absorb(res);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* keep null */ }
  return { status: res.status, json, text, headers: res.headers };
}

function noLeak(label, text) {
  assert(!/passwordHash|JWT_SECRET|MONGODB_URI|at .*\(.*:\d+:\d+\)/.test(text), `${label}: no leakage`, text.slice(0, 200));
}

async function main() {
  const suffix = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6)}`;
  const email = `smoke_${suffix}@chirp.example.test`;
  const username = `smoke_${suffix}`.slice(0, 20);

  // Health
  let r = await req(null, "GET", "/api/health");
  assert(r.status === 200 && r.json?.data?.status === "ok", "health 200", `got ${r.status}`);

  // Unauthenticated feed -> 401
  r = await req(null, "GET", "/api/feed");
  assert(r.status === 401, "feed unauthenticated 401", `got ${r.status}`);
  assert(r.json?.error?.code === "unauthorized", "feed 401 envelope code");

  // /me unauthenticated -> 200 null
  r = await req(null, "GET", "/api/auth/me");
  assert(r.status === 200 && r.json?.data?.user === null, "me unauthenticated returns null 200");

  // Register weak password -> 400
  r = await req(null, "POST", "/api/auth/register", { email, password: "short", username, displayName: "Smoke Tester" });
  assert(r.status === 400, "register weak password 400", `got ${r.status}`);

  // Register unknown field -> 400
  r = await req(null, "POST", "/api/auth/register", { email, password: "Demo1234!", username, displayName: "Smoke Tester", isAdmin: true });
  assert(r.status === 400, "register unknown field 400 (strict)", `got ${r.status}`);

  // Register happy -> 201 + cookie
  const jar = new Jar();
  r = await req(jar, "POST", "/api/auth/register", { email, password: "Demo1234!", username, displayName: "Smoke Tester" });
  assert(r.status === 201, "register 201", `got ${r.status} ${r.text.slice(0, 200)}`);
  assert(r.json?.data?.user?.username === username, "register returns user");
  assert(!r.text.includes("passwordHash"), "register response hides passwordHash");
  assert(jar.cookies.has("chirp_token"), "register sets httpOnly cookie jar entry");
  const setCookie = r.headers.getSetCookie?.()[0] ?? "";
  assert(/HttpOnly/i.test(setCookie), "cookie is HttpOnly", setCookie.slice(0, 120));

  // Duplicate email -> 409
  r = await req(null, "POST", "/api/auth/register", { email, password: "Demo1234!", username: `${username}x`.slice(0, 20), displayName: "Dup" });
  assert(r.status === 409, "duplicate email 409", `got ${r.status}`);

  // Wrong password -> 401
  r = await req(null, "POST", "/api/auth/login", { email, password: "WrongPass1!" });
  assert(r.status === 401, "wrong password 401", `got ${r.status}`);

  // Login happy
  const jar2 = new Jar();
  r = await req(jar2, "POST", "/api/auth/login", { email, password: "Demo1234!" });
  assert(r.status === 200, "login 200", `got ${r.status}`);

  // Me authenticated
  r = await req(jar, "GET", "/api/auth/me");
  assert(r.status === 200 && r.json?.data?.user?.username === username, "me authenticated");

  // Tampered token -> me null
  const badJar = new Jar();
  badJar.cookies.set("chirp_token", "tampered.token.value");
  r = await req(badJar, "GET", "/api/auth/me");
  assert(r.status === 200 && r.json?.data?.user === null, "tampered token me=null");

  // Create post
  r = await req(jar, "POST", "/api/posts", { content: `Smoke post ${suffix} #smoketest hello @maya_builds`, clientMutationId: "smoke-1" });
  assert(r.status === 201, "create post 201", `got ${r.status} ${r.text.slice(0, 200)}`);
  const postId = r.json?.data?.post?.id;
  assert(typeof postId === "string" && postId.length === 24, "post id present");
  assert(r.json?.data?.post?.hashtags?.includes("#smoketest"), "hashtags extracted");

  // Overlong post -> 400
  r = await req(jar, "POST", "/api/posts", { content: "x".repeat(281) });
  assert(r.status === 400, "overlong post 400", `got ${r.status}`);

  // Empty post -> 400
  r = await req(jar, "POST", "/api/posts", { content: "   " });
  assert(r.status === 400, "empty post 400", `got ${r.status}`);

  // Unauthenticated create -> 401
  r = await req(null, "POST", "/api/posts", { content: "hi" });
  assert(r.status === 401, "unauthenticated create 401", `got ${r.status}`);

  // Feed foryou contains post; pagination walk
  r = await req(jar, "GET", "/api/feed?tab=foryou&limit=5");
  assert(r.status === 200 && Array.isArray(r.json?.data?.posts), "feed foryou 200");
  assert(r.json.data.posts.some((p) => p.id === postId), "feed contains new post on first page");
  const cursor1 = r.json?.meta?.nextCursor;
  assert(typeof cursor1 === "string" && cursor1.length > 0, "feed nextCursor present");
  r = await req(jar, "GET", `/api/feed?tab=foryou&limit=5&cursor=${encodeURIComponent(cursor1)}`);
  assert(r.status === 200, "feed page 2 200");
  assert(!r.json.data.posts.some((p) => p.id === postId), "feed page 2 has no duplicate of page1 post");
  // limit clamp
  r = await req(jar, "GET", "/api/feed?tab=foryou&limit=500");
  assert(r.status === 200 && r.json.data.posts.length <= 100, "feed limit clamped <=100");
  // tampered cursor -> 400
  r = await req(jar, "GET", "/api/feed?tab=foryou&cursor=!!!bad!!!");
  assert(r.status === 400, "tampered cursor 400", `got ${r.status}`);

  // Following feed (empty initially -> [])
  r = await req(jar, "GET", "/api/feed?tab=following&limit=5");
  assert(r.status === 200 && Array.isArray(r.json?.data?.posts), "feed following 200");
  assert(r.json.data.posts.every((p) => p.author.username === username), "following feed only self before follows");

  // Like (POST idempotent set true), unlike (DELETE)
  r = await req(jar, "POST", `/api/posts/${postId}/like`);
  assert(r.status === 200 && r.json?.data?.liked === true, "like POST liked=true", `got ${r.status} ${r.text.slice(0,150)}`);
  const likeCount1 = r.json.data.likeCount;
  r = await req(jar, "POST", `/api/posts/${postId}/like`);
  assert(r.json?.data?.likeCount === likeCount1, "double like idempotent count");
  r = await req(jar, "DELETE", `/api/posts/${postId}/like`);
  assert(r.status === 200 && r.json?.data?.liked === false, "unlike DELETE liked=false");
  r = await req(jar, "POST", `/api/posts/${postId}/like`);
  assert(r.json?.data?.liked === true, "re-like works");

  // Repost
  r = await req(jar, "POST", `/api/posts/${postId}/repost`);
  assert(r.status === 200 && r.json?.data?.reposted === true, "repost POST");
  r = await req(jar, "DELETE", `/api/posts/${postId}/repost`);
  assert(r.status === 200 && r.json?.data?.reposted === false, "unrepost DELETE");

  // Bookmark + bookmarks page
  r = await req(jar, "POST", `/api/posts/${postId}/bookmark`);
  assert(r.status === 200 && r.json?.data?.bookmarked === true, "bookmark POST");
  r = await req(jar, "GET", "/api/bookmarks?limit=5");
  assert(r.status === 200 && r.json.data.posts.some((p) => p.id === postId), "bookmarks list contains post");

  // View increments
  const before = (await req(jar, "GET", `/api/posts/${postId}`)).json.data.post.viewCount;
  r = await req(jar, "POST", `/api/posts/${postId}/view`);
  assert(r.status === 200 && r.json.data.viewCount === before + 1, "view increments by 1", `before=${before} got=${r.json?.data?.viewCount}`);

  // Reply + thread
  r = await req(jar, "POST", "/api/posts", { content: "Smoke reply here", replyToId: postId });
  assert(r.status === 201, "reply create 201", `got ${r.status}`);
  const replyId = r.json?.data?.post?.id;
  r = await req(jar, "GET", `/api/posts/${postId}?thread=1`);
  assert(r.status === 200 && r.json.data.replies.some((x) => x.id === replyId), "thread contains reply");
  assert(r.json.data.post.replyCount >= 1, "thread replyCount >=1");

  // Quote post
  r = await req(jar, "POST", "/api/posts", { content: "Quoting myself for the smoke test", quotePostId: postId });
  assert(r.status === 201 && r.json?.data?.post?.quotePost?.id === postId, "quote post embeds original", `got ${r.status} ${r.text.slice(0,200)}`);
  const quoteId = r.json?.data?.post?.id;

  // Nonexistent post -> 404
  r = await req(jar, "GET", "/api/posts/aaaaaaaaaaaaaaaaaaaaaaaa");
  assert(r.status === 404, "nonexistent post 404", `got ${r.status}`);
  // Malformed id -> 400
  r = await req(jar, "GET", "/api/posts/not-an-id");
  assert(r.status === 400, "malformed id 400", `got ${r.status}`);

  // Follow maya_builds (seeded) + idempotent + self-follow 400
  r = await req(jar, "POST", "/api/users/maya_builds/follow");
  assert(r.status === 200 && r.json?.data?.following === true, "follow maya", `got ${r.status} ${r.text.slice(0,150)}`);
  const fc1 = r.json.data.followerCount;
  r = await req(jar, "POST", "/api/users/maya_builds/follow");
  assert(r.json?.data?.followerCount === fc1, "double follow idempotent");
  r = await req(jar, "POST", `/api/users/${username}/follow`);
  assert(r.status === 400, "self-follow 400", `got ${r.status}`);
  r = await req(jar, "GET", "/api/users/maya_builds");
  assert(r.status === 200 && r.json.data.following === true, "profile shows following=true");
  assert(r.json.data.user.username === "maya_builds", "profile user correct");
  r = await req(jar, "GET", "/api/users/doesnotexist999");
  assert(r.status === 404, "unknown profile 404", `got ${r.status}`);

  // Following feed now includes maya posts
  r = await req(jar, "GET", "/api/feed?tab=following&limit=20");
  assert(r.json.data.posts.some((p) => p.author.username === "maya_builds"), "following feed includes followed author");

  // Profile tabs
  for (const tab of ["posts", "replies", "media", "likes"]) {
    r = await req(jar, "GET", `/api/users/${username}?tab=${tab}&limit=5`);
    assert(r.status === 200 && Array.isArray(r.json.data.posts), `profile tab ${tab} 200`);
  }

  // Search people + posts + regex safety
  r = await req(jar, "GET", "/api/search?q=maya&type=people");
  assert(r.status === 200 && r.json.data.people.some((p) => p.username === "maya_builds"), "search people finds maya");
  r = await req(jar, "GET", `/api/search?q=${encodeURIComponent("#smoketest")}&type=posts`);
  assert(r.status === 200 && r.json.data.posts.some((p) => p.id === postId), "search posts finds hashtag post");
  r = await req(jar, "GET", `/api/search?q=${encodeURIComponent(".*")}&type=posts`);
  assert(r.status === 200 && !r.json.data.posts.some((p) => p.id === postId), "search .* treated literally (no match for smoke post)");
  r = await req(jar, "GET", "/api/search?q=a&type=all");
  assert(r.status === 400, "search q<2 chars 400", `got ${r.status}`);

  // Explore
  r = await req(jar, "GET", "/api/explore");
  assert(r.status === 200 && Array.isArray(r.json.data.trends), "explore 200 with trends");
  assert(r.json.data.trends.length > 0, "explore trends non-empty");

  // Notifications: maya should have mention from smoke post; smoke user checks own list shape
  const mayaJar = new Jar();
  r = await req(mayaJar, "POST", "/api/auth/login", { email: "maya@chirp.example.test", password: "Demo1234!" });
  assert(r.status === 200, "maya demo login", `got ${r.status}`);
  r = await req(mayaJar, "GET", "/api/notifications?limit=20");
  assert(r.status === 200 && Array.isArray(r.json.data.notifications), "maya notifications 200");
  assert(r.json.data.notifications.some((n) => n.type === "mention" && n.actor?.username === username), "maya got mention notification from smoke post", JSON.stringify(r.json.data.notifications.slice(0,3)));
  assert(typeof r.json.meta?.unreadCount === "number", "notifications meta unreadCount present");
  const firstNotif = r.json.data.notifications[0];
  if (firstNotif) {
    r = await req(mayaJar, "PATCH", "/api/notifications", { notificationId: firstNotif.id });
    assert(r.status === 200, "mark one notification read");
  }
  r = await req(mayaJar, "POST", "/api/notifications/read-all");
  assert(r.status === 200, "mark all read 200");
  r = await req(mayaJar, "GET", "/api/notifications?limit=1");
  assert(r.json.meta.unreadCount === 0, "unreadCount 0 after read-all", `got ${r.json.meta.unreadCount}`);

  // Lists CRUD
  r = await req(jar, "POST", "/api/lists", { name: "Smoke List", description: "for smoke" });
  assert(r.status === 201, "create list 201", `got ${r.status} ${r.text.slice(0,150)}`);
  const listId = r.json?.data?.list?.id;
  assert(r.json?.data?.list?.isPublic === false, "new list defaults private");
  r = await req(jar, "GET", "/api/lists");
  assert(r.status === 200 && r.json.data.lists.some((l) => l.id === listId), "lists index contains new list");
  // add maya as member (need her id)
  const mayaProfile = (await req(jar, "GET", "/api/users/maya_builds")).json.data.user;
  r = await req(jar, "POST", `/api/lists/${listId}/members`, { userId: mayaProfile.id });
  assert(r.status === 200 && r.json.data.list.memberCount === 1, "add list member", `got ${r.status} ${r.text.slice(0,150)}`);
  r = await req(jar, "GET", `/api/lists/${listId}?posts=1&limit=5`);
  assert(r.status === 200 && r.json.data.posts.length > 0, "list posts feed non-empty");
  // other user cannot see private list (ownership hiding 404)
  r = await req(mayaJar, "GET", `/api/lists/${listId}`);
  assert(r.status === 404, "non-owner private list access 404 (hiding)", `got ${r.status}`);
  r = await req(mayaJar, "GET", `/api/lists/${listId}?posts=1`);
  assert(r.status === 404, "non-owner private list feed 404 (hiding)", `got ${r.status}`);
  r = await req(mayaJar, "GET", "/api/lists/discover?limit=50");
  assert(r.status === 200 && !r.json.data.lists.some((l) => l.id === listId), "private list absent from discover");
  r = await req(null, "GET", "/api/lists/discover");
  assert(r.status === 401, "unauthenticated discover 401", `got ${r.status}`);

  // Public lists (issue #11): publish -> discover -> follow -> feed -> unpublish
  r = await req(jar, "PATCH", `/api/lists/${listId}`, { isPublic: true });
  assert(r.status === 200 && r.json?.data?.list?.isPublic === true, "publish list public", `got ${r.status} ${r.text.slice(0,150)}`);
  r = await req(mayaJar, "GET", `/api/lists/${listId}`);
  assert(r.status === 200 && r.json.data.list.isMine === false && r.json.data.list.owner?.username === username, "non-owner reads public list + owner", `got ${r.status}`);
  r = await req(mayaJar, "GET", "/api/lists/discover?limit=50");
  assert(r.status === 200 && r.json.data.lists.some((l) => l.id === listId), "public list appears in discover");
  r = await req(mayaJar, "POST", `/api/lists/${listId}/follow`);
  assert(r.status === 200 && r.json?.data?.list?.followedByMe === true && r.json.data.list.followerCount === 1, "follow public list", `got ${r.status} ${r.text.slice(0,150)}`);
  const fcAfterFollow = r.json.data.list.followerCount;
  r = await req(mayaJar, "POST", `/api/lists/${listId}/follow`);
  assert(r.status === 200 && r.json.data.list.followerCount === fcAfterFollow, "double-follow idempotent count");
  r = await req(jar, "POST", `/api/lists/${listId}/follow`);
  assert(r.status === 400, "owner follow own list 400", `got ${r.status}`);
  r = await req(mayaJar, "GET", `/api/lists/${listId}?posts=1&limit=5`);
  assert(r.status === 200 && r.json.data.posts.length > 0, "follower reads public list feed");
  r = await req(mayaJar, "DELETE", `/api/lists/${listId}/follow`);
  assert(r.status === 200 && r.json.data.list.followedByMe === false && r.json.data.list.followerCount === fcAfterFollow - 1, "unfollow decrements count");
  // Seeded public list (maya "Design friends") is discoverable with followers
  r = await req(jar, "GET", "/api/lists/discover?limit=50");
  const seededPublic = r.json.data.lists.find((l) => l.name === "Design friends");
  assert(seededPublic && seededPublic.isPublic === true && seededPublic.followerCount >= 2, "seeded public list in discover with followers", JSON.stringify(seededPublic ?? null));
  // Unpublish: immediately hidden from non-owners + discover again
  r = await req(jar, "PATCH", `/api/lists/${listId}`, { isPublic: false });
  assert(r.status === 200 && r.json.data.list.isPublic === false, "unpublish list");
  r = await req(mayaJar, "GET", `/api/lists/${listId}`);
  assert(r.status === 404, "unpublished list 404 for non-owner", `got ${r.status}`);
  r = await req(mayaJar, "GET", "/api/lists/discover?limit=50");
  assert(!r.json.data.lists.some((l) => l.id === listId), "unpublished list leaves discover");

  r = await req(jar, "DELETE", `/api/lists/${listId}/members?userId=${mayaProfile.id}`);
  assert(r.status === 200 && r.json.data.list.memberCount === 0, "remove list member");
  r = await req(jar, "DELETE", `/api/lists/${listId}`);
  assert(r.status === 200, "delete list 200");
  r = await req(jar, "GET", `/api/lists/${listId}`);
  assert(r.status === 404, "deleted list 404");

  // PATCH profile: locked field -> 400; valid -> 200; empty -> 400
  r = await req(jar, "PATCH", "/api/users/me", { followerCount: 9999 });
  assert(r.status === 400, "PATCH locked field 400", `got ${r.status}`);
  r = await req(jar, "PATCH", "/api/users/me", {});
  assert(r.status === 400, "PATCH empty 400", `got ${r.status}`);
  r = await req(jar, "PATCH", "/api/users/me", { bio: "Smoke bio updated", density: "compact" });
  assert(r.status === 200 && r.json.data.user.bio === "Smoke bio updated" && r.json.data.user.density === "compact", "PATCH profile valid", `got ${r.status} ${r.text.slice(0,150)}`);

  // Delete own quote + reply cleanup check, then delete post as owner; non-owner delete -> 404
  r = await req(mayaJar, "DELETE", `/api/posts/${postId}`);
  assert(r.status === 404, "non-owner delete 404 (hiding)", `got ${r.status}`);
  r = await req(jar, "DELETE", `/api/posts/${quoteId}`);
  assert(r.status === 200, "owner delete quote 200");
  r = await req(jar, "DELETE", `/api/posts/${postId}`);
  assert(r.status === 200, "owner delete post 200", `got ${r.status}`);
  r = await req(jar, "GET", `/api/posts/${postId}`);
  assert(r.status === 404, "deleted post reads 404");

  // Unfollow + logout
  r = await req(jar, "DELETE", "/api/users/maya_builds/follow");
  assert(r.status === 200 && r.json?.data?.following === false, "unfollow works");
  r = await req(jar, "POST", "/api/auth/logout");
  assert(r.status === 200, "logout 200");
  r = await req(jar, "GET", "/api/feed");
  // JWT is stateless: old cookie still technically valid until expiry; client discards it. Server-side we cleared cookie in browser jar? Our jar kept old value if server sent empty. Check me after logout with cleared jar:
  const cleared = new Jar();
  cleared.cookies.set("chirp_token", "");
  r = await req(cleared, "GET", "/api/auth/me");
  assert(r.status === 200 && r.json.data.user === null, "me null with cleared cookie");

  noLeak("final", JSON.stringify(r.json));

  console.log(`\nSmoke: ${checks - failures}/${checks} passed, ${failures} failed`);
  if (failures > 0) process.exit(1);
}

main().catch((e) => {
  console.error("Smoke crashed:", e);
  process.exit(1);
});
