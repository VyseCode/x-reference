# Chirp — X-inspired Reference Clone

**Chirp** is an independent, fictional microblogging reference implementation inspired by X (Twitter). It is built for learning and portfolio demonstration. **Not affiliated with or endorsed by X Corp.** All people, posts, trends, and data are fictional; no real logos, artwork, photos, or trademarks are used. The UI recreates the visual language of a modern microblogging timeline (left nav rail, center timeline column, right trends panel, dark theme) with an invented brand.

- **Port:** 4000 · **Database:** `x_ref` · **Stack:** Next.js 16.4.6 + React 19 + Tailwind CSS 4 + TypeScript strict + Mongoose 9 + Zod 4 + bcryptjs + jose JWT (httpOnly cookie)

## Features

**Auth & accounts**
- Register / log in / log out with bcrypt(12) password hashing and a 7-day httpOnly JWT cookie (`chirp_token`)
- Handles as `@username#discriminator` (e.g. `@maya_builds#4821`), display name, bio, location, website, avatar color, banner color
- `GET /api/auth/me` returns `{user:null}` with 200 when signed out (client boot check); tampered tokens resolve to null
- One-click demo logins on the auth screen

**Profiles & social graph**
- Profile pages with banner/avatar colors, bio, location, website, join date, follower/following/post counts
- Follow / unfollow (idempotent set semantics, self-follow rejected), follower counts maintained atomically
- Profile tabs: Posts, Replies, Media, Likes (Likes private to the owner)
- Edit profile modal + Settings page (locked identity fields: sending `username`, `followerCount`, `_id`, etc. → 400)

**Posts & timeline**
- Compose posts up to 280 characters with a live character ring (amber ≤20 remaining, red + disabled when over)
- Home timeline tabs **For you** / **Following** with opaque cursor pagination (limit clamped 1–100)
- Like/unlike, repost/unrepost, bookmark/unbookmark — all idempotent, counts via atomic `$inc`
- Replies and threaded views (ascending replies, reply composer, view counter increments on thread open)
- Quote posts with embedded original; delete own posts (non-owner delete returns 404 — ownership hiding)
- Mentions (`@user`) and hashtags (`#tag`) parsed, linked, and notified
- Simulated media: gradient placeholder cards (no external images, no uploads)

**Discovery**
- Explore page: trending hashtags computed from real post data, trending posts, who-to-follow suggestions
- Search across people and posts with escaped regex (min 2 chars, max 100, literal `.*` handling)
- Right rail: search box, "What's happening" trends card, "Who to follow" card — all live data

**Notifications, bookmarks, lists, settings**
- Notifications for like / repost / follow / reply / mention / quote with unread badge, per-item mark-read, mark-all-read
- Bookmarks page (newest-bookmarked first, cursor paginated)
- Lists: create, rename, delete, add/remove members by `@username`, member-only timeline feed (non-owner access → 404)
- Settings: profile fields, density preference (default/comfortable/compact, persisted), per-type notification toggles (respected server-side)

**Platform**
- Central error envelope `{ok:false,error:{code,message}}` mapped to 400/401/403/404/409/503; no stack/DB leakage
- Zod `.strict()` validation on every route (params, query, body); empty PATCHes rejected
- Batched hydration (≤5 queries/request, no `populate` on hot paths), lean projections, compound indexes
- Loading skeletons, empty states, toasts, keyboard focus rings, aria labels, responsive rails (icon rail <1024px, bottom bar <768px)

## Scalability notes

- **Stateless app tier:** sessions live in the JWT cookie; no server memory holds truth. Any instance can serve any request.
- **Cursor pagination** (`{createdAt,_id}` opaque base64) on every feed — no deep-offset collapse; server clamps `limit` to 1–100.
- **Indexes match queries:** `{createdAt:-1,_id:-1}` feeds, `{authorId,createdAt,_id}` profiles, `{replyToId,createdAt}` threads, unique `{userId,postId}` engagement edges, `{recipientId,createdAt,_id}` notifications, text indexes for search.
- **Atomic counters only** (`$inc` via `findOneAndUpdate`) for like/repost/reply/view/follower counts — no read-modify-write hot rows. Denormalized counters have a recompute/repair path in the seed and services.
- **Batched hydration:** collect foreign IDs → one `$in` query → `Map` lookup. No N+1, no `populate()` on hot paths.
- **Modular monolith:** thin routes → services (business logic + authorization) → repositories/models. `lib/events.ts#publish()` is the realtime seam: swap the no-op for SSE/WebSocket fan-out without touching services or routes.
- **Production deltas:** swap local Mongo for Atlas/sharding (change `lib/db.ts` only), add real rate limiting (429), object storage for media (store URLs/keys only), email/password-reset adapter, and CDN caching headers for public reads.

## Setup

Prerequisites: Node 20+ (developed on Node 24), a local MongoDB on `127.0.0.1:27017`.

```bash
npm install
cp .env.example .env.local   # adjust JWT_SECRET (≥32 chars) if desired
npm run seed                 # idempotent — safe to run twice
npm run dev                  # http://127.0.0.1:4000
# or: npm run build && npm start
```

## Environment

| Variable | Required | Example | Purpose |
|---|---|---|---|
| `MONGODB_URI` | Yes | `mongodb://127.0.0.1:27017/x_ref` | Mongo connection string (own DB per clone) |
| `JWT_SECRET` | Yes (≥32 chars) | `dev-only-secret-change-me-before-deploying-32chars` | Signs session JWTs |
| `PORT` | No (default 4000) | `4000` | Assigned port; dev/start scripts pin `--port 4000` |

`.env.example` is committed; `.env.local` is git-ignored and must never be committed.

## Demo accounts

Seeded password for all demo accounts: **`Demo1234!`** (bcrypt-hashed in DB).

| Email | Username | Role / highlights | Try first |
|---|---|---|---|
| `maya@chirp.example.test` | `@maya_builds` | Designer, verified; owns the "Design friends" list; has notifications | Open Notifications, then Lists → Design friends |
| `dev@chirp.example.test` | `@devpatel` | Backend engineer | Home → Following tab; open a thread and reply |
| `sofia@chirp.example.test` | `@sofia_reyes` | Illustrator, verified | Explore → trending posts; bookmark a post |

All other seeded users (`@priya_data`, `@zoe_astro`, …) share the same demo password.

**Seeded world:** 16 users · 61 posts (31 top-level incl. 1 quote post + 30 replies) · 227 likes · 65 reposts · 12 bookmarks · 37 follows · 8 notifications · 1 list. Running `npm run seed` twice produces identical counts (verified).

## Checks

```bash
npm run lint        # ESLint (Next core-web-vitals + TS)
npm run typecheck   # tsc --noEmit (strict)
npm test            # node:test unit tests (schemas, search, pagination, serialization)
npm run build       # production build
npm run seed        # seed (record counts)
npm run seed        # again — counts must be identical (idempotence proof)
npm start           # production server on 127.0.0.1:4000
BASE_URL=http://127.0.0.1:4000 npm run smoke   # 89-assertion HTTP matrix
```

## API

All responses use `{ok:true,data,meta?}` / `{ok:false,error:{code,message,details?}}`. Auth = httpOnly `chirp_token` cookie.

| Method | Path | Auth | Summary |
|---|---|---|---|
| GET | `/api/health` | – | Mongo ping → `{status:"ok"}` |
| POST | `/api/auth/register` | – | Create account (201 + cookie); dup email/username → 409 |
| POST | `/api/auth/login` | – | Log in (200 + cookie); bad credentials → 401 |
| POST | `/api/auth/logout` | – | Clear cookie |
| GET | `/api/auth/me` | – | Current user or `null` (always 200) |
| GET | `/api/feed?tab=foryou\|following&cursor=&limit=` | ✓ | Cursor-paginated timeline |
| POST | `/api/posts` | ✓ | Create post / reply (`replyToId`) / quote (`quotePostId`) |
| GET | `/api/posts/:id` | optional | Single post |
| GET | `/api/posts/:id?thread=1` / `/replies` | optional | Post + ascending replies |
| DELETE | `/api/posts/:id` | ✓ owner | Delete (non-owner → 404) |
| POST/DELETE | `/api/posts/:id/like` | ✓ | Like / unlike (idempotent) |
| POST/DELETE | `/api/posts/:id/repost` | ✓ | Repost / unrepost |
| POST/DELETE | `/api/posts/:id/bookmark` | ✓ | Bookmark / remove |
| POST | `/api/posts/:id/view` | ✓ | Increment view count |
| GET | `/api/users/:username?tab=posts\|replies\|media\|likes` | optional | Profile + tabbed posts |
| POST/DELETE | `/api/users/:username/follow` | ✓ | Follow / unfollow |
| PATCH | `/api/users/me` | ✓ | Edit profile/prefs (strict, locked fields) |
| GET | `/api/search?q=&type=all\|people\|posts` | ✓ | Escaped-regex search |
| GET | `/api/explore` | ✓ | Trends, trending posts, suggestions |
| GET | `/api/notifications?cursor=&limit=` | ✓ | Notifications + `meta.unreadCount` |
| PATCH | `/api/notifications` | ✓ | Mark one read `{notificationId}` |
| POST | `/api/notifications/read-all` | ✓ | Mark all read |
| GET | `/api/bookmarks?cursor=&limit=` | ✓ | Own bookmarks |
| GET/POST | `/api/lists` | ✓ | List index / create |
| GET/PATCH/DELETE | `/api/lists/:id` | ✓ owner (PATCH/DELETE); owner or any user if public (GET) | List CRUD; `?posts=1` member feed |
| POST/DELETE | `/api/lists/:id/members` | ✓ owner | Add `{userId}` / remove `?userId=` |
| GET | `/api/lists/discover?cursor=&limit=` | ✓ | Public lists, most-followed first (issue #11) |
| POST/DELETE | `/api/lists/:id/follow` | ✓ | Follow/unfollow a public list (idempotent) |

## Simulation boundary

- **Real:** authentication (bcrypt + JWT), authorization (service-layer ownership checks, ownership-hiding 404s), posts/replies/likes/reposts/bookmarks/follows/notifications/lists CRUD, cursor pagination, counters, search, trends computation.
- **Simulated:** media attachments are CSS gradient cards labeled "Simulated media" (no uploads, no external images); composer extras (GIF/poll/emoji/schedule/location buttons) insert placeholder text or toggle the simulated-media preview — they never claim a real upload occurred; density is a persisted preference with no layout change; there is no email delivery, password reset, realtime push (poll-on-refresh via remount), or ads.
- **Seam:** `lib/events.ts#publish()` and the service layer are where real push/email/storage adapters would attach without route changes.

## Known limitations

- No realtime updates: timelines refresh on navigation/actions (a `chirp:refresh` remount), not via push. The event seam is ready for SSE/WebSocket.
- No media upload or image hosting; media is simulated gradients only.
- No password reset / email verification flow (demo accounts only).
- JWT logout clears the cookie client-side; previously issued tokens remain valid until expiry (stateless JWT tradeoff — a denylist would be needed for instant revocation).
- Search is regex/substring over indexed fields, not full-text ranking; trends are raw hashtag counts, not velocity-weighted.
- Lists default to private; a list made public can be discovered and followed by any signed-in user, and unpublishing hides it immediately (existing followers lose access).
- Density preference is stored but does not yet alter layout density.
