# Chirp — Feature Matrix

Fictional X-inspired microblogging clone. Every row is a contract verified end-to-end (model → Zod → service → API → UI → seed → test/smoke).

| # | Feature | Actor | Workflow steps | Data / API | UI surface | Edge cases | Tier |
|---|---------|-------|----------------|------------|------------|------------|------|
| 1 | Register | Guest | Fill name/email/username/password → 201 + httpOnly cookie → lands on Home | `POST /api/auth/register`, bcrypt(12), discriminator assigned | Auth screen register tab | Duplicate email/username 409; weak password 400; unknown fields 400 (strict) | 0 |
| 2 | Login | Guest | Email + password → JWT cookie | `POST /api/auth/login` | Auth screen login tab | Wrong password 401 generic; missing fields 400 | 0 |
| 3 | Logout | User | Menu → logout → cookie cleared, back to auth | `POST /api/auth/logout` | Profile chip menu | Reusing old cookie after logout still valid JWT-wise but client discards; `/me` returns null | 0 |
| 4 | Session boot (`/me`) | Any | App loads → `GET /me` → user or null (200 either way) | `GET /api/auth/me` | App shell gate | Tampered token → null, no crash | 0 |
| 5 | Compose post | User | Type ≤280 chars → Post → appears at top of Home | `POST /api/posts` | Composer (home + thread reply) | Empty 400; >280 400; unauthenticated 401 | 0 |
| 6 | Home timeline "For you" | User | Open Home → cursor-paginated top-level posts newest first | `GET /api/feed?tab=foryou&cursor=&limit=` | Center column | Cursor walk no dupes/gaps; limit clamped 1–100 | 0 |
| 7 | Home timeline "Following" | User | Switch tab → only self + followed authors | `GET /api/feed?tab=following` | Center column tabs | Empty following → empty state with CTA | 0 |
| 8 | Like / unlike | User | Heart toggles pink, count ±1, author notified | `POST/DELETE /api/posts/:id/like` | PostCard action bar | Double-like idempotent; own post like allowed, no self-notification | 0 |
| 9 | Repost / unrepost | User | Repost icon toggles green, count ±1, author notified | `POST/DELETE /api/posts/:id/repost` | PostCard action bar | Idempotent; replies can be reposted | 0 |
| 10 | Reply / thread | User | Reply icon → thread view → reply composer → reply appended, counts update | `POST /api/posts` (replyToId), `GET /api/posts/:id` | Thread view | Reply to deleted post 404; parent replyCount atomic $inc | 0 |
| 11 | View thread | User | Click post → detail + replies ascending | `GET /api/posts/:id` | Thread view | Nonexistent id 404 | 0 |
| 12 | Delete own post | Author | Post menu → Delete → removed everywhere | `DELETE /api/posts/:id` | PostCard menu | Non-owner delete → 404 (ownership hiding); cascades likes/reposts/bookmarks/notifications | 0 |
| 13 | Bookmark / unbookmark | User | Bookmark icon toggles; saved to Bookmarks page | `POST/DELETE /api/posts/:id/bookmark`, `GET /api/bookmarks` | PostCard + Bookmarks nav | Idempotent; bookmarking deleted post 404 | 1 |
| 14 | Bookmarks page | User | Nav → own bookmarked posts newest-bookmarked first, cursor paginated | `GET /api/bookmarks?cursor=` | Bookmarks view | Empty state | 1 |
| 15 | View profile | Any user | Click avatar/name → banner, bio, counts, tabs | `GET /api/users/:username?tab=` | Profile view | Unknown username 404 | 0 |
| 16 | Follow / unfollow | User | Follow button toggles; counts update both sides; target notified | `POST/DELETE /api/users/:username/follow` | Profile + Who-to-follow | Self-follow 400; double-follow idempotent | 0 |
| 17 | Edit own profile | Owner | Edit profile → name/bio/location/website/avatar+banner color → save | `PATCH /api/users/me` (strict, locked identity fields) | Profile edit modal + Settings | Sending `followerCount` etc. 400; empty PATCH 400 | 1 |
| 18 | Profile tabs | Any user | Posts / Replies / Media / Likes tabs filter content | `GET /api/users/:username?tab=` | Profile view | Likes tab private to owner (others see empty+note) | 1 |
| 19 | Views count | User | Opening a thread increments views atomically | `POST /api/posts/:id/view` | PostCard views action | Unauthenticated 401; repeat views count (X-like) | 1 |
| 20 | Quote post | User | Quote button → composer with embedded original → posts quote | `POST /api/posts` (quotePostId) | Composer modal + PostCard embed | Quote of deleted post 404; quoted author notified (mention) | 1 |
| 21 | Mentions | User | `@username` in content → mentioned user notified | create post service | Notifications | Unknown usernames ignored; self-mention no notification; cap 5 | 2 |
| 22 | Notifications list | User | Bell → like/repost/follow/reply/mention events newest first | `GET /api/notifications?cursor=` | Notifications view + unread badge | Cursor pagination; empty state | 1 |
| 23 | Mark notifications read | User | Open bell clears badge; per-item mark read | `PATCH /api/notifications`, `POST /api/notifications/read-all` | Notifications view | Marking others' notification → 404/no-op scoped by recipient | 1 |
| 24 | Explore / trends | User | Nav → trending hashtags (computed from posts), trending posts, suggested people | `GET /api/explore` | Explore view + right rail | No hashtags → empty trends note | 1 |
| 25 | Search people + posts | User | Search box → tabs People/Posts, escaped regex, min 2 chars | `GET /api/search?q=&type=` | Search view + right rail box | `q=".*"` treated literally; >100 chars clamped/400 | 1 |
| 26 | Who to follow | User | Right rail suggestions with working Follow buttons | `GET /api/explore` suggestedUsers | Right panel | Excludes self; followed users drop out after follow | 2 |
| 27 | Lists CRUD | User | Create list → add/remove members → view member posts feed | `GET/POST /api/lists`, `GET/DELETE /api/lists/:id`, `POST/DELETE /api/lists/:id/members`, `GET /api/lists/:id/posts` | Lists view | Non-owner list access 404; duplicate member idempotent | 2 |
| 46 | Public lists + followers | User | Toggle a list public → appears in Discover (most-followed first) → others follow it and read its member feed; unpublishing hides it immediately | `isPublic`/`followerCount` on ChirpList, `ListFollower` unique `{listId,userId}`, `GET /api/lists/discover`, `POST/DELETE /api/lists/:id/follow` | Lists view (Your lists / Discover tabs, Public/Private badge) + list detail Follow button | Private lists 404 for non-owners everywhere incl. discover; owner follow own list 400; double-follow idempotent; followerCount atomic with rows; unauthenticated discover 401 | 2 |
| 28 | Settings profile | Owner | Settings → edit display name/bio/location/website/colors | `PATCH /api/users/me` | Settings view | Same locked-field rules as #17 | 1 |
| 29 | Settings preferences | Owner | Density (default/comfortable/compact) + notification toggles persist | `PATCH /api/users/me` prefs fields | Settings view | Invalid enum 400 | 2 |
| 30 | Simulated media | User | Posts may carry gradient media card (hue-seeded, no external images) | `mediaKind/mediaHue` on Post | PostCard media block | Labeled simulated in README; no upload endpoint | 2 |
| 31 | Cursor pagination | User | Infinite scroll fetches next page via opaque cursor | `lib/pagination.ts` | Home/Bookmarks/Notifications "Show more" | Tampered cursor 400; limit clamp 1–100 | 0 |
| 32 | Error envelope | Any | All failures `{ok:false,error:{code,message}}` with 400/401/403/404/409 | `lib/errors.ts` | Toasts + inline errors | No stack/DB leakage; Mongoose 11000→409, CastError→400 | 0 |
| 33 | Authz on mutations | User | Every mutation requires JWT; ownership checked in service | `requireUser()` + service checks | — | Unauthenticated 401; non-owner delete 404 | 0 |
| 34 | Seed world | System | `npm run seed` twice = identical counts, no dupes | `scripts/seed.ts` seedKey upserts | All screens populated | DB-name guard refuses non-`x_ref` DBs | 0 |
| 35 | Health check | System | `GET /api/health` pings Mongo | `GET /api/health` | — | DB down → 503 envelope | 0 |
| 36 | Loading skeletons | User | Timeline/profile show geometry-matched skeletons | — | All views | — | 3 |
| 37 | Empty states | User | Following/bookmarks/notifications/search-miss show icon+CTA | — | All views | — | 3 |
| 38 | Toasts | User | Like/bookmark/follow/delete confirmations | — | App shell | `role=status` aria-live | 3 |
| 39 | Keyboard/a11y | User | Focus-visible rings, aria-labels on icon buttons, Escape closes menus/modals | — | All interactive elements | — | 3 |
| 40 | Responsive | User | ≥1024 full rails; 768–1023 icon rail; <768 single column + bottom bar | — | App shell | No horizontal scroll | 2 |
| 41 | Relative timestamps | User | "2h", "Mar 4" formatting on posts/notifications | — | PostCard | Future dates clamp to "now" | 3 |
| 42 | Verified-style badge | System | Seeded notable accounts show check badge (fictional) | `verified` on User | PostCard/Profile | — | 3 |
| 43 | Character counter | User | 280 ring turns amber/red near limit, Post disabled when empty/over | — | Composer | — | 3 |
| 44 | Unread badge | User | Bell shows unread count, clears on visit | `GET /api/notifications` meta.unreadCount | Left nav | — | 2 |
| 45 | Demo quick-login | Guest | One-click demo account buttons on auth screen | login API | Auth screen | — | 3 |

Tier 0/1 complete = shippable. Tier 2/3 rows above are implemented unless marked deferred in README limitations.
