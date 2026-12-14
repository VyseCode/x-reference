"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import type { ChirpList, ChirpNotification, ChirpPost, ChirpUser } from "./types";
import { Avatar, Button, EmptyState, Input, Modal, PostSkeleton, Skeleton, Spinner, Switch } from "./ui";
import { PostCard, formatCount, relativeTime } from "./PostCard";
import { Composer } from "./Composer";
import {
  BackIcon, BellIcon, BookmarkIcon, CalendarIcon, CheckIcon, HeartFilledIcon, LinkIcon, ListIcon, MapPinIcon, RepostIcon, VerifiedIcon,
} from "./icons";

export interface Handlers {
  me: ChirpUser;
  onUser: (u: string) => void;
  onTag: (t: string) => void;
  onThread: (id: string) => void;
  onLike: (p: ChirpPost) => void;
  onRepost: (p: ChirpPost) => void;
  onBookmark: (p: ChirpPost) => void;
  onDelete: (p: ChirpPost) => void;
  onQuote: (p: ChirpPost) => void;
  onReply: (p: ChirpPost) => void;
  toast: (msg: string) => void;
  refreshRail: () => void;
}

function usePaged<T>(loader: (cursor: string | undefined) => Promise<{ items: T[]; nextCursor: string | null }>) {
  const [items, setItems] = useState<T[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [nonce, setNonce] = useState(0);

  const load = useCallback(async (cur?: string) => {
    setLoading(true);
    try {
      const res = await loader(cur);
      setItems((prev) => (cur ? [...prev, ...res.items] : res.items));
      setCursor(res.nextCursor);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [loader]);

  useEffect(() => {
    let cancelled = false;
    const id = setTimeout(() => { if (!cancelled) void load(); }, 0);
    return () => { cancelled = true; clearTimeout(id); };
  }, [load, nonce]);
  const loadMore = useCallback(() => { if (cursor) void load(cursor); }, [cursor, load]);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { items, cursor, loading, error, loadMore, reload };
}

export function HomeView({ h }: { h: Handlers }) {
  const [tab, setTab] = useState<"foryou" | "following">("foryou");
  const { items, cursor, loading, error, loadMore, reload } = usePaged<ChirpPost>(async (cur) => {
    const qs = new URLSearchParams({ tab, limit: "20" });
    if (cur) qs.set("cursor", cur);
    const { data, meta } = await api.get<{ posts: ChirpPost[] }>(`/api/feed?${qs}`);
    return { items: data.posts, nextCursor: meta?.nextCursor ?? null };
  });

  // Reload when tab changes (items reset via loader with no cursor)
  const firstTab = useRef(tab);
  useEffect(() => {
    if (firstTab.current !== tab) {
      firstTab.current = tab;
      const id = setTimeout(() => reload(), 0);
      return () => clearTimeout(id);
    }
  }, [tab, reload]);

  return (
    <div>
      <div className="sticky top-0 z-20 flex border-b border-border-subtle bg-black/65 backdrop-blur-md" role="tablist" aria-label="Home timeline">
        {(["foryou", "following"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className="relative flex-1 py-4 text-[15px] transition-colors hover:bg-white/[0.03] cursor-pointer"
          >
            <span className={tab === t ? "font-bold text-text-primary" : "font-medium text-text-secondary"}>
              {t === "foryou" ? "For you" : "Following"}
              {tab === t ? <span className="absolute bottom-0 left-1/2 h-1 w-14 -translate-x-1/2 rounded-full bg-accent" /> : null}
            </span>
          </button>
        ))}
      </div>
      <Composer
        me={h.me}
        onSubmit={async (content, opts) => {
          await api.post("/api/posts", { content, ...opts, clientMutationId: crypto.randomUUID() });
          h.toast("Your post was sent.");
          reload();
        }}
      />
      {loading && items.length === 0 ? (
        <div>{[0, 1, 2].map((i) => <PostSkeleton key={i} />)}</div>
      ) : error ? (
        <div className="px-4 py-10 text-center">
          <p className="text-text-secondary">{error}</p>
          <Button className="mt-3" onClick={reload}>Retry</Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title={tab === "following" ? "Your timeline is empty" : "Nothing here yet"}
          body={tab === "following" ? "When you follow people, their posts will show up here. Find someone to follow in Explore." : "Posts from across Chirp will appear here."}
          action={<Button onClick={() => setTab("foryou")}>See For you</Button>}
        />
      ) : (
        <>
          {items.map((p) => <PostCard key={p.id} post={p} meId={h.me.id} onOpenThread={h.onThread} onUser={h.onUser} onTag={h.onTag} onLike={h.onLike} onRepost={h.onRepost} onBookmark={h.onBookmark} onDelete={h.onDelete} onQuote={h.onQuote} onReply={h.onReply} />)}
          {cursor ? (
            <div className="py-4 text-center">
              <Button variant="ghost" onClick={loadMore} disabled={loading}>{loading ? <Spinner size={16} /> : "Show more"}</Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

export function ThreadView({ h, postId, onBack }: { h: Handlers; postId: string; onBack: () => void }) {
  const [post, setPost] = useState<ChirpPost | null>(null);
  const [replies, setReplies] = useState<ChirpPost[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ post: ChirpPost; replies: ChirpPost[] }>(`/api/posts/${postId}?thread=1`);
      setPost(data.post);
      setReplies(data.replies);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load thread");
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    const id = setTimeout(() => { void load(); }, 0);
    api.post(`/api/posts/${postId}/view`).catch(() => {});
    return () => clearTimeout(id);
  }, [load, postId]);

  if (loading && !post) return <div>{[0, 1].map((i) => <PostSkeleton key={i} />)}</div>;
  if (error || !post) {
    return (
      <div>
        <HeaderBar title="Post" onBack={onBack} />
        <EmptyState title="This post doesn't exist" body={error || "It may have been deleted."} action={<Button onClick={onBack}>Go back</Button>} />
      </div>
    );
  }

  return (
    <div>
      <HeaderBar title="Post" onBack={onBack} />
      <PostCard post={post} meId={h.me.id} onOpenThread={h.onThread} onUser={h.onUser} onTag={h.onTag} onLike={h.onLike} onRepost={h.onRepost} onBookmark={h.onBookmark} onDelete={h.onDelete} onQuote={h.onQuote} onReply={h.onReply} />
      <div className="border-b border-border-subtle px-4 py-3 text-sm text-text-secondary">
        {formatCount(post.viewCount)} views · {new Date(post.createdAt).toLocaleString()}
      </div>
      <Composer
        me={h.me}
        placeholder="Post your reply"
        replyTo={post}
        autoFocus
        onSubmit={async (content, opts) => {
          await api.post("/api/posts", { content, replyToId: post.id, ...opts, clientMutationId: crypto.randomUUID() });
          h.toast("Your reply was sent.");
          void load();
        }}
      />
      {replies.length === 0 ? (
        <p className="px-4 py-8 text-center text-text-secondary">No replies yet. Be the first to reply.</p>
      ) : (
        replies.map((r) => <PostCard key={r.id} post={r} meId={h.me.id} onOpenThread={h.onThread} onUser={h.onUser} onTag={h.onTag} onLike={h.onLike} onRepost={h.onRepost} onBookmark={h.onBookmark} onDelete={h.onDelete} onQuote={h.onQuote} onReply={h.onReply} />)
      )}
    </div>
  );
}

export function HeaderBar({ title, onBack, subtitle }: { title: string; onBack?: () => void; subtitle?: string }) {
  return (
    <div className="sticky top-0 z-20 flex items-center gap-4 border-b border-border-subtle bg-black/65 px-4 py-3 backdrop-blur-md">
      {onBack ? (
        <button aria-label="Back" onClick={onBack} className="rounded-full p-2 hover:bg-bg-hover cursor-pointer">
          <BackIcon size={20} />
        </button>
      ) : null}
      <div>
        <h1 className="text-xl font-bold leading-tight">{title}</h1>
        {subtitle ? <p className="text-[13px] text-text-secondary">{subtitle}</p> : null}
      </div>
    </div>
  );
}

export function BookmarksView({ h }: { h: Handlers }) {
  const { items, cursor, loading, error, loadMore } = usePaged<ChirpPost>(async (cur) => {
    const qs = new URLSearchParams({ limit: "20" });
    if (cur) qs.set("cursor", cur);
    const { data, meta } = await api.get<{ posts: ChirpPost[] }>(`/api/bookmarks?${qs}`);
    return { items: data.posts, nextCursor: meta?.nextCursor ?? null };
  });
  return (
    <div>
      <HeaderBar title="Bookmarks" subtitle={`@${h.me.username}`} />
      {loading && items.length === 0 ? <div>{[0, 1].map((i) => <PostSkeleton key={i} />)}</div>
        : error ? <p className="px-4 py-8 text-center text-text-secondary">{error}</p>
        : items.length === 0 ? <EmptyState title="Save posts for later" body="Bookmark posts to easily find them again in the future. Tap the bookmark icon on any post." />
        : <>
            {items.map((p) => <PostCard key={p.id} post={p} meId={h.me.id} onOpenThread={h.onThread} onUser={h.onUser} onTag={h.onTag} onLike={h.onLike} onRepost={h.onRepost} onBookmark={h.onBookmark} onDelete={h.onDelete} onQuote={h.onQuote} onReply={h.onReply} />)}
            {cursor ? <div className="py-4 text-center"><Button variant="ghost" onClick={loadMore} disabled={loading}>Show more</Button></div> : null}
          </>}
    </div>
  );
}

export function ExploreView({ h }: { h: Handlers }) {
  const [trends, setTrends] = useState<{ tag: string; postCount: number }[]>([]);
  const [posts, setPosts] = useState<ChirpPost[]>([]);
  const [people, setPeople] = useState<ChirpUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [followedIds, setFollowedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => { if (!cancelled) setLoading(true); }, 0);
    api.get<{ trends: { tag: string; postCount: number }[]; trendingPosts: ChirpPost[]; suggestedUsers: ChirpUser[] }>("/api/explore")
      .then(({ data }) => {
        if (cancelled) return;
        setTrends(data.trends);
        setPosts(data.trendingPosts);
        setPeople(data.suggestedUsers);
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; clearTimeout(timer); };
  }, []);

  async function toggleFollow(u: ChirpUser) {
    const isFollowing = followedIds.has(u.id);
    try {
      if (isFollowing) await api.delete(`/api/users/${u.username}/follow`);
      else await api.post(`/api/users/${u.username}/follow`);
      setFollowedIds((prev) => {
        const next = new Set(prev);
        if (isFollowing) next.delete(u.id); else next.add(u.id);
        return next;
      });
      h.toast(isFollowing ? `Unfollowed @${u.username}` : `You followed @${u.username}`);
      h.refreshRail();
    } catch (e) {
      h.toast(e instanceof Error ? e.message : "Failed");
    }
  }

  return (
    <div>
      <HeaderBar title="Explore" />
      <section aria-label="Trending topics" className="border-b border-border-subtle">
        <h2 className="px-4 pb-2 pt-4 text-xl font-extrabold">Trends for you</h2>
        {loading ? <div className="flex flex-col gap-3 px-4 pb-4"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /></div>
          : trends.length === 0 ? <p className="px-4 pb-4 text-text-secondary">No trends yet.</p>
          : trends.map((t, i) => (
            <button key={t.tag} className="block w-full px-4 py-3 text-left hover:bg-white/[0.03] cursor-pointer" onClick={() => h.onTag(t.tag)}>
              <span className="block text-[13px] text-text-secondary">{i + 1} · Trending</span>
              <span className="block text-[15px] font-bold">{t.tag}</span>
              <span className="block text-[13px] text-text-secondary">{formatCount(t.postCount)} posts</span>
            </button>
          ))}
      </section>
      <section aria-label="Who to follow">
        <h2 className="px-4 pb-2 pt-4 text-xl font-extrabold">Who to follow</h2>
        {loading ? <div className="flex flex-col gap-3 px-4 pb-4"><Skeleton className="h-12 w-full rounded-full" /></div>
          : people.length === 0 ? <p className="px-4 pb-4 text-text-secondary">No suggestions right now.</p>
          : people.map((u) => (
            <div key={u.id} className="flex items-center gap-3 px-4 py-3 hover:bg-white/[0.03]">
              <button onClick={() => h.onUser(u.username)} className="cursor-pointer" aria-label={`View ${u.displayName}`}>
                <Avatar name={u.displayName} color={u.avatarColor} size={40} />
              </button>
              <button className="min-w-0 flex-1 text-left cursor-pointer" onClick={() => h.onUser(u.username)}>
                <span className="flex items-center gap-1 font-bold">{u.displayName} {u.verified ? <VerifiedIcon size={16} /> : null}</span>
                <span className="block truncate text-text-secondary">@{u.username} · {formatCount(u.followerCount)} followers</span>
              </button>
              <Button size="sm" variant={followedIds.has(u.id) ? "ghost" : "secondary"} onClick={() => toggleFollow(u)} aria-pressed={followedIds.has(u.id)}>
                {followedIds.has(u.id) ? "Following" : "Follow"}
              </Button>
            </div>
          ))}
      </section>
      <section aria-label="Trending posts">
        <h2 className="border-t border-border-subtle px-4 pb-2 pt-4 text-xl font-extrabold">Trending posts</h2>
        {loading ? <PostSkeleton /> : posts.map((p) => <PostCard key={p.id} post={p} meId={h.me.id} onOpenThread={h.onThread} onUser={h.onUser} onTag={h.onTag} onLike={h.onLike} onRepost={h.onRepost} onBookmark={h.onBookmark} onDelete={h.onDelete} onQuote={h.onQuote} onReply={h.onReply} />)}
      </section>
    </div>
  );
}

export function SearchView({ h, q }: { h: Handlers; q: string }) {
  const [type, setType] = useState<"all" | "people" | "posts">("all");
  const [people, setPeople] = useState<ChirpUser[]>([]);
  const [posts, setPosts] = useState<ChirpPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => { if (!cancelled) setLoading(true); }, 0);
    const qs = new URLSearchParams({ q, type, limit: "20" });
    api.get<{ people: ChirpUser[]; posts: ChirpPost[] }>(`/api/search?${qs}`)
      .then(({ data }) => { if (!cancelled) { setPeople(data.people); setPosts(data.posts); setError(""); } })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : "Search failed"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; clearTimeout(timer); };
  }, [q, type]);

  return (
    <div>
      <HeaderBar title={q} subtitle="Search results" />
      <div className="flex border-b border-border-subtle" role="tablist" aria-label="Search filters">
        {(["all", "people", "posts"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={type === t} onClick={() => setType(t)} className="relative flex-1 py-4 text-[15px] capitalize cursor-pointer hover:bg-white/[0.03]">
            <span className={type === t ? "font-bold" : "text-text-secondary"}>{t}{type === t ? <span className="absolute bottom-0 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-accent" /> : null}</span>
          </button>
        ))}
      </div>
      {loading ? <div>{[0, 1].map((i) => <PostSkeleton key={i} />)}</div>
        : error ? <p className="px-4 py-8 text-center text-text-secondary">{error}</p>
        : people.length === 0 && posts.length === 0 ? <EmptyState title="No results found" body={`Try searching for something else, or check your spelling. Nothing matched "${q}".`} />
        : <>
            {people.map((u) => (
              <button key={u.id} className="flex w-full items-center gap-3 border-b border-border-subtle px-4 py-3 text-left hover:bg-white/[0.03] cursor-pointer" onClick={() => h.onUser(u.username)}>
                <Avatar name={u.displayName} color={u.avatarColor} size={40} />
                <span className="min-w-0">
                  <span className="flex items-center gap-1 font-bold">{u.displayName} {u.verified ? <VerifiedIcon size={16} /> : null}</span>
                  <span className="block truncate text-text-secondary">@{u.username} · {u.bio}</span>
                </span>
              </button>
            ))}
            {posts.map((p) => <PostCard key={p.id} post={p} meId={h.me.id} onOpenThread={h.onThread} onUser={h.onUser} onTag={h.onTag} onLike={h.onLike} onRepost={h.onRepost} onBookmark={h.onBookmark} onDelete={h.onDelete} onQuote={h.onQuote} onReply={h.onReply} />)}
          </>}
    </div>
  );
}

export function NotificationsView({ h, onOpened }: { h: Handlers; onOpened: () => void }) {
  const { items, cursor, loading, error, loadMore, reload } = usePaged<ChirpNotification>(async (cur) => {
    const qs = new URLSearchParams({ limit: "20" });
    if (cur) qs.set("cursor", cur);
    const { data, meta } = await api.get<{ notifications: ChirpNotification[] }>(`/api/notifications?${qs}`);
    return { items: data.notifications, nextCursor: meta?.nextCursor ?? null };
  });

  useEffect(() => {
    api.post("/api/notifications/read-all").then(() => onOpened()).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function markOne(n: ChirpNotification) {
    try {
      await api.patch("/api/notifications", { notificationId: n.id });
      reload();
    } catch { /* ignore */ }
  }

  const label = (n: ChirpNotification) => {
    const who = n.actor ? `@${n.actor.username}` : "Someone";
    switch (n.type) {
      case "like": return `${who} liked your post`;
      case "repost": return `${who} reposted your post`;
      case "follow": return `${who} followed you`;
      case "reply": return `${who} replied to your post`;
      case "mention": return `${who} mentioned you`;
      case "quote": return `${who} quoted your post`;
      default: return who;
    }
  };

  return (
    <div>
      <HeaderBar title="Notifications" />
      {loading && items.length === 0 ? <div>{[0, 1, 2].map((i) => <PostSkeleton key={i} />)}</div>
        : error ? <p className="px-4 py-8 text-center text-text-secondary">{error}</p>
        : items.length === 0 ? <EmptyState title="Nothing to see here — yet" body="When someone likes, reposts, replies to, or follows you, you'll see it here." />
        : <>
            {items.map((n) => (
              <div key={n.id} className={`flex gap-3 border-b border-border-subtle px-4 py-3 ${n.read ? "" : "bg-accent/[0.06]"}`}>
                <span className="pt-1 text-accent" aria-hidden="true">
                  {n.type === "like" ? <HeartFilledIcon size={28} /> : n.type === "repost" ? <RepostIcon size={28} /> : n.type === "follow" ? <CheckIcon size={28} /> : <BellIcon size={28} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {n.actor ? <Avatar name={n.actor.displayName} color={n.actor.avatarColor} size={32} /> : null}
                    <span className="text-sm text-text-secondary">{relativeTime(n.createdAt)}</span>
                    {!n.read ? <button className="ml-auto text-sm text-accent hover:underline cursor-pointer" onClick={() => markOne(n)}>Mark read</button> : null}
                  </div>
                  <p className="mt-1 text-[15px] font-bold">{label(n)}</p>
                  {n.post ? <p className="mt-0.5 truncate text-[15px] text-text-secondary">{n.post.content}</p> : null}
                  {n.actor ? (
                    <button className="mt-1 text-sm text-accent hover:underline cursor-pointer" onClick={() => h.onUser(n.actor!.username)}>
                      View @{n.actor.username}
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
            {cursor ? <div className="py-4 text-center"><Button variant="ghost" onClick={loadMore} disabled={loading}>Show more</Button></div> : null}
          </>}
    </div>
  );
}

export function ProfileView({ h, username, onBack }: { h: Handlers; username: string; onBack: () => void }) {
  const [tab, setTab] = useState<"posts" | "replies" | "media" | "likes">("posts");
  const [user, setUser] = useState<ChirpUser | null>(null);
  const [following, setFollowing] = useState(false);
  const [posts, setPosts] = useState<ChirpPost[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editOpen, setEditOpen] = useState(false);

  const load = useCallback(async (cur?: string) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ tab, limit: "20" });
      if (cur) qs.set("cursor", cur);
      const { data, meta } = await api.get<{ user: ChirpUser; following: boolean; posts: ChirpPost[] }>(`/api/users/${encodeURIComponent(username)}?${qs}`);
      setUser(data.user);
      setFollowing(data.following);
      setPosts((prev) => (cur ? [...prev, ...data.posts] : data.posts));
      setCursor(meta?.nextCursor ?? null);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load profile");
    } finally {
      setLoading(false);
    }
  }, [username, tab]);

  useEffect(() => { const id = setTimeout(() => { void load(); }, 0); return () => clearTimeout(id); }, [load]);

  async function toggleFollow() {
    if (!user) return;
    try {
      if (following) await api.delete(`/api/users/${user.username}/follow`);
      else await api.post(`/api/users/${user.username}/follow`);
      h.toast(following ? `Unfollowed @${user.username}` : `You followed @${user.username}`);
      void load();
      h.refreshRail();
    } catch (e) {
      h.toast(e instanceof Error ? e.message : "Failed");
    }
  }

  if (error && !user) {
    return (
      <div>
        <HeaderBar title="Profile" onBack={onBack} />
        <EmptyState title="This account doesn't exist" body={error} action={<Button onClick={onBack}>Go back</Button>} />
      </div>
    );
  }

  const isMe = user?.id === h.me.id;
  const joined = user ? new Date(user.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" }) : "";

  return (
    <div>
      <HeaderBar title={user?.displayName ?? "Profile"} subtitle={user ? `${formatCount(user.postCount)} posts` : undefined} onBack={onBack} />
      {loading && !user ? <div className="flex flex-col gap-3 p-4"><Skeleton className="h-40 w-full rounded-none" /><Skeleton className="h-4 w-1/3" /><Skeleton className="h-4 w-1/2" /></div> : null}
      {user ? (
        <>
          <div className="h-40 w-full" style={{ background: `linear-gradient(120deg, ${user.bannerColor}, ${user.bannerColor}cc)` }} aria-label="Profile banner (simulated color)" />
          <div className="px-4">
            <div className="flex items-start justify-between">
              <div className="-mt-8 rounded-full border-4 border-black">
                <Avatar name={user.displayName} color={user.avatarColor} size={128} />
              </div>
              <div className="pt-3">
                {isMe ? (
                  <Button variant="ghost" size="sm" onClick={() => setEditOpen(true)}>Edit profile</Button>
                ) : (
                  <Button size="sm" variant={following ? "ghost" : "secondary"} onClick={toggleFollow} aria-pressed={following}>
                    {following ? "Following" : "Follow"}
                  </Button>
                )}
              </div>
            </div>
            <div className="mt-2 flex items-center gap-1 text-xl font-extrabold">
              {user.displayName} {user.verified ? <VerifiedIcon size={20} /> : null}
            </div>
            <p className="text-text-secondary">@{user.username}#{user.discriminator}</p>
            {user.bio ? <p className="mt-3 whitespace-pre-wrap text-[15px]">{user.bio}</p> : null}
            <div className="mt-3 flex flex-wrap gap-4 text-sm text-text-secondary">
              {user.location ? <span className="flex items-center gap-1"><MapPinIcon size={16} /> {user.location}</span> : null}
              {user.website ? (
                <a href={user.website.startsWith("http") ? user.website : `https://${user.website}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-accent hover:underline" onClick={(e) => e.stopPropagation()}>
                  <LinkIcon size={16} /> {user.website.replace(/^https?:\/\//, "")}
                </a>
              ) : null}
              <span className="flex items-center gap-1"><CalendarIcon size={16} /> Joined {joined}</span>
            </div>
            <div className="mt-3 flex gap-5 text-[15px]">
              <span><strong>{formatCount(user.followingCount)}</strong> <span className="text-text-secondary">Following</span></span>
              <span><strong>{formatCount(user.followerCount)}</strong> <span className="text-text-secondary">Followers</span></span>
            </div>
          </div>
          <div className="mt-4 flex border-b border-border-subtle" role="tablist" aria-label="Profile tabs">
            {(["posts", "replies", "media", "likes"] as const).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className="relative flex-1 py-4 text-[15px] capitalize cursor-pointer hover:bg-white/[0.03]">
                <span className={tab === t ? "font-bold" : "text-text-secondary"}>{t}{tab === t ? <span className="absolute bottom-0 left-1/2 h-1 w-12 -translate-x-1/2 rounded-full bg-accent" /> : null}</span>
              </button>
            ))}
          </div>
          {loading && posts.length === 0 ? <PostSkeleton />
            : posts.length === 0 ? (
              <EmptyState
                title={tab === "likes" && !isMe ? "Likes are private" : tab === "media" ? "No media yet" : "No posts yet"}
                body={tab === "likes" && !isMe ? "This user keeps their likes private." : tab === "media" ? "When this user posts simulated media, it will show up here." : "When they post, it will show up here."}
              />
            ) : (
              <>
                {posts.map((p) => <PostCard key={p.id} post={p} meId={h.me.id} onOpenThread={h.onThread} onUser={h.onUser} onTag={h.onTag} onLike={h.onLike} onRepost={h.onRepost} onBookmark={h.onBookmark} onDelete={h.onDelete} onQuote={h.onQuote} onReply={h.onReply} />)}
                {cursor ? <div className="py-4 text-center"><Button variant="ghost" onClick={() => void load(cursor)} disabled={loading}>Show more</Button></div> : null}
              </>
            )}
        </>
      ) : null}
      {editOpen && user ? (
        <EditProfileModal
          user={user}
          onClose={() => setEditOpen(false)}
          onSaved={(u) => { setUser(u); setEditOpen(false); h.toast("Profile saved."); }}
        />
      ) : null}
    </div>
  );
}

const COLOR_CHOICES = ["#1d9bf0", "#f91880", "#00ba7c", "#ffd400", "#7856ff", "#ff7a00", "#e0245e", "#17bf63"];

export function EditProfileModal({ user, onClose, onSaved }: { user: ChirpUser; onClose: () => void; onSaved: (u: ChirpUser) => void }) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [bio, setBio] = useState(user.bio);
  const [location, setLocation] = useState(user.location);
  const [website, setWebsite] = useState(user.website);
  const [avatarColor, setAvatarColor] = useState(user.avatarColor);
  const [bannerColor, setBannerColor] = useState(user.bannerColor);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.patch<{ user: ChirpUser }>("/api/users/me", { displayName, bio, location, website, avatarColor, bannerColor });
      onSaved(data.user);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Edit profile" onClose={onClose}>
      <div className="flex flex-col gap-4 px-4 pb-6">
        <div className="h-28 w-full rounded-lg" style={{ background: bannerColor }} aria-label="Banner preview" />
        <div className="-mt-10 px-2"><Avatar name={displayName || "?"} color={avatarColor} size={72} /></div>
        <Input label="Name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={50} />
        <div>
          <label htmlFor="bio" className="text-sm font-medium text-text-secondary">Bio</label>
          <textarea id="bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} rows={3} className="mt-1 w-full rounded-lg border border-border-subtle bg-transparent px-3 py-2.5 text-[15px] focus:border-accent focus:outline-none" />
          <p className="text-right text-sm text-text-secondary">{bio.length}/160</p>
        </div>
        <Input label="Location" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={30} />
        <Input label="Website" value={website} onChange={(e) => setWebsite(e.target.value)} maxLength={100} placeholder="example.test" />
        <fieldset>
          <legend className="text-sm font-medium text-text-secondary">Avatar color</legend>
          <div className="mt-2 flex gap-2">
            {COLOR_CHOICES.map((c) => (
              <button key={c} type="button" aria-label={`Avatar color ${c}`} aria-pressed={avatarColor === c} onClick={() => setAvatarColor(c)} className={`h-9 w-9 rounded-full cursor-pointer ${avatarColor === c ? "ring-2 ring-white ring-offset-2 ring-offset-black" : ""}`} style={{ background: c }} />
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-sm font-medium text-text-secondary">Banner color</legend>
          <div className="mt-2 flex gap-2">
            {COLOR_CHOICES.map((c) => (
              <button key={c} type="button" aria-label={`Banner color ${c}`} aria-pressed={bannerColor === c} onClick={() => setBannerColor(c)} className={`h-9 w-9 rounded-full cursor-pointer ${bannerColor === c ? "ring-2 ring-white ring-offset-2 ring-offset-black" : ""}`} style={{ background: c }} />
            ))}
          </div>
        </fieldset>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={busy || !displayName.trim()}>{busy ? <Spinner size={16} /> : "Save"}</Button>
        </div>
      </div>
    </Modal>
  );
}

function ListVisibilityBadge({ list }: { list: ChirpList }) {
  return (
    <span className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${list.isPublic ? "bg-accent/15 text-accent" : "bg-white/[0.08] text-text-secondary"}`}>
      {list.isPublic ? "Public" : "Private"}
    </span>
  );
}

export function ListsView({ h, onOpen }: { h: Handlers; onOpen: (id: string) => void }) {
  const [tab, setTab] = useState<"mine" | "discover">("mine");
  const [lists, setLists] = useState<ChirpList[]>([]);
  const [discover, setDiscover] = useState<ChirpList[]>([]);
  const [discoverCursor, setDiscoverCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ lists: ChirpList[] }>("/api/lists");
      setLists(data.lists);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load lists");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDiscover = useCallback(async (cursor?: string) => {
    try {
      const qs = new URLSearchParams({ limit: "20" });
      if (cursor) qs.set("cursor", cursor);
      const { data, meta } = await api.get<{ lists: ChirpList[] }>(`/api/lists/discover?${qs}`);
      setDiscover((prev) => (cursor ? [...prev, ...data.lists] : data.lists));
      setDiscoverCursor(meta?.nextCursor ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load discover");
    }
  }, []);

  useEffect(() => { const id = setTimeout(() => { void load(); }, 0); return () => clearTimeout(id); }, [load]);
  useEffect(() => { if (tab !== "discover") return; const id = setTimeout(() => { void loadDiscover(); }, 0); return () => clearTimeout(id); }, [tab, loadDiscover]);

  async function create() {
    try {
      await api.post("/api/lists", { name: name.trim(), description: description.trim() || undefined, isPublic });
      setCreateOpen(false);
      setName("");
      setDescription("");
      setIsPublic(false);
      h.toast("List created.");
      void load();
    } catch (e) {
      h.toast(e instanceof Error ? e.message : "Failed to create list");
    }
  }

  async function toggleFollowList(list: ChirpList) {
    try {
      if (list.followedByMe) {
        const { data } = await api.delete<{ list: ChirpList }>(`/api/lists/${list.id}/follow`);
        setDiscover((prev) => prev.map((l) => (l.id === list.id ? data.list : l)));
        h.toast(`Unfollowed "${list.name}".`);
      } else {
        const { data } = await api.post<{ list: ChirpList }>(`/api/lists/${list.id}/follow`);
        setDiscover((prev) => prev.map((l) => (l.id === list.id ? data.list : l)));
        h.toast(`Following "${list.name}".`);
      }
    } catch (e) {
      h.toast(e instanceof Error ? e.message : "Failed");
    }
  }

  return (
    <div>
      <HeaderBar title="Lists" subtitle={`@${h.me.username}`} />
      <div className="flex border-b border-border-subtle" role="tablist" aria-label="Lists">
        {(["mine", "discover"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className="relative flex-1 py-4 text-[15px] cursor-pointer hover:bg-white/[0.03]"
          >
            <span className={tab === t ? "font-bold text-text-primary" : "text-text-secondary"}>{t === "mine" ? "Your lists" : "Discover"}</span>
            {tab === t ? <span className="absolute bottom-0 left-1/2 h-1 w-12 -translate-x-1/2 rounded-full bg-accent" /> : null}
          </button>
        ))}
      </div>
      {tab === "mine" ? (
        <>
          <div className="border-b border-border-subtle px-4 py-3">
            <Button onClick={() => setCreateOpen(true)}>Create a new list</Button>
          </div>
          {loading ? <div className="flex flex-col gap-3 p-4"><Skeleton className="h-16 w-full rounded-2xl" /></div>
            : error ? <p className="px-4 py-8 text-center text-text-secondary">{error}</p>
            : lists.length === 0 ? <EmptyState title="You haven't created any Lists yet" body="Lists let you organize accounts into groups and see only their posts in one timeline." action={<Button onClick={() => setCreateOpen(true)}>Create your first List</Button>} />
            : lists.map((l) => (
              <button key={l.id} className="flex w-full items-center gap-3 border-b border-border-subtle px-4 py-3 text-left hover:bg-white/[0.03] cursor-pointer" onClick={() => onOpen(l.id)}>
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/20 text-accent"><ListIcon size={22} /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center truncate font-bold">{l.name}<ListVisibilityBadge list={l} /></span>
                  <span className="block truncate text-sm text-text-secondary">{l.description || `${l.memberCount} members`} · @{h.me.username}{l.isPublic ? ` · ${formatCount(l.followerCount)} followers` : ""}</span>
                </span>
              </button>
            ))}
        </>
      ) : (
        <>
          {error ? <p className="px-4 py-8 text-center text-text-secondary">{error}</p>
            : discover.length === 0 ? <EmptyState title="No public lists yet" body="When people make their lists public, they'll show up here to follow." />
            : discover.map((l) => (
              <div key={l.id} className="flex w-full items-center gap-3 border-b border-border-subtle px-4 py-3 hover:bg-white/[0.03]">
                <button className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer" onClick={() => onOpen(l.id)}>
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent/20 text-accent"><ListIcon size={22} /></span>
                  <span className="min-w-0">
                    <span className="flex items-center truncate font-bold">{l.name}<ListVisibilityBadge list={l} /></span>
                    <span className="block truncate text-sm text-text-secondary">{l.description || `${l.memberCount} members`} · @{l.owner?.username ?? "unknown"} · {formatCount(l.followerCount)} followers</span>
                  </span>
                </button>
                {!l.isMine ? (
                  <Button size="sm" variant={l.followedByMe ? "ghost" : "secondary"} onClick={() => void toggleFollowList(l)} aria-pressed={l.followedByMe}>
                    {l.followedByMe ? "Following" : "Follow"}
                  </Button>
                ) : null}
              </div>
            ))}
          {discoverCursor ? (
            <div className="py-4 text-center">
              <Button variant="ghost" onClick={() => void loadDiscover(discoverCursor)}>Show more</Button>
            </div>
          ) : null}
        </>
      )}
      {createOpen ? (
        <Modal title="Create a new List" onClose={() => setCreateOpen(false)}>
          <div className="flex flex-col gap-4 px-4 pb-6">
            <Input label="List name" value={name} onChange={(e) => setName(e.target.value)} maxLength={25} />
            <Input label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={100} />
            <label className="flex items-center justify-between text-[15px]">
              <span>Make this list public<span className="block text-sm text-text-secondary">Anyone signed in can discover, follow, and view it.</span></span>
              <Switch checked={isPublic} onChange={setIsPublic} label="Make this list public" />
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button onClick={create} disabled={!name.trim()}>Create</Button>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

export function ListDetailView({ h, listId, onBack }: { h: Handlers; listId: string; onBack: () => void }) {
  const [list, setList] = useState<ChirpList | null>(null);
  const [posts, setPosts] = useState<ChirpPost[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [memberInput, setMemberInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editIsPublic, setEditIsPublic] = useState(false);

  const load = useCallback(async (cur?: string) => {
    setLoading(true);
    try {
      const [listRes, postsRes] = await Promise.all([
        api.get<{ list: ChirpList }>(`/api/lists/${listId}`),
        api.get<{ posts: ChirpPost[] }>(`/api/lists/${listId}?posts=1&limit=20${cur ? `&cursor=${encodeURIComponent(cur)}` : ""}`),
      ]);
      setList(listRes.data.list);
      setPosts((prev) => (cur ? [...prev, ...postsRes.data.posts] : postsRes.data.posts));
      setCursor(postsRes.meta?.nextCursor ?? null);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load list");
    } finally {
      setLoading(false);
    }
  }, [listId]);

  useEffect(() => { const id = setTimeout(() => { void load(); }, 0); return () => clearTimeout(id); }, [load]);

  async function addMember() {
    const username = memberInput.trim().replace(/^@/, "").toLowerCase();
    if (!username) return;
    setBusy(true);
    try {
      const { data } = await api.get<{ user: ChirpUser }>(`/api/users/${encodeURIComponent(username)}`);
      await api.post(`/api/lists/${listId}/members`, { userId: data.user.id });
      setMemberInput("");
      h.toast(`Added @${username} to list.`);
      void load();
    } catch (e) {
      h.toast(e instanceof Error ? e.message : "Could not add member");
    } finally {
      setBusy(false);
    }
  }

  async function removeMember(userId: string, username: string) {
    try {
      await api.delete(`/api/lists/${listId}/members?userId=${userId}`);
      h.toast(`Removed @${username}.`);
      void load();
    } catch (e) {
      h.toast(e instanceof Error ? e.message : "Failed");
    }
  }

  async function deleteThisList() {
    try {
      await api.delete(`/api/lists/${listId}`);
      h.toast("List deleted.");
      onBack();
    } catch (e) {
      h.toast(e instanceof Error ? e.message : "Failed");
    }
  }

  async function toggleFollowThisList() {
    if (!list) return;
    try {
      const { data } = list.followedByMe
        ? await api.delete<{ list: ChirpList }>(`/api/lists/${listId}/follow`)
        : await api.post<{ list: ChirpList }>(`/api/lists/${listId}/follow`);
      setList(data.list);
      h.toast(list.followedByMe ? `Unfollowed "${list.name}".` : `Following "${list.name}".`);
    } catch (e) {
      h.toast(e instanceof Error ? e.message : "Failed");
    }
  }

  function openEdit() {
    if (!list) return;
    setEditName(list.name);
    setEditDescription(list.description);
    setEditIsPublic(list.isPublic);
    setEditOpen(true);
  }

  async function saveEdit() {
    try {
      const { data } = await api.patch<{ list: ChirpList }>(`/api/lists/${listId}`, {
        name: editName.trim(),
        description: editDescription.trim(),
        isPublic: editIsPublic,
      });
      setList(data.list);
      setEditOpen(false);
      h.toast("List updated.");
    } catch (e) {
      h.toast(e instanceof Error ? e.message : "Failed to update list");
    }
  }

  return (
    <div>
      <HeaderBar
        title={list?.name ?? "List"}
        subtitle={list ? `${list.memberCount} members · ${formatCount(list.followerCount)} followers${list.owner ? ` · @${list.owner.username}` : ""}` : undefined}
        onBack={onBack}
      />
      {loading && !list ? <PostSkeleton /> : error ? <EmptyState title="List not found" body={error} action={<Button onClick={onBack}>Go back</Button>} /> : list ? (
        <>
          <div className="border-b border-border-subtle px-4 py-4">
            <div className="flex items-center gap-2">
              <ListVisibilityBadge list={list} />
              {list.isMine ? (
                <Button size="sm" variant="ghost" onClick={openEdit}>Edit list</Button>
              ) : (
                <Button size="sm" variant={list.followedByMe ? "ghost" : "secondary"} onClick={() => void toggleFollowThisList()} aria-pressed={list.followedByMe}>
                  {list.followedByMe ? "Following" : "Follow"}
                </Button>
              )}
            </div>
            {list.description ? <p className="mt-2 text-[15px]">{list.description}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {list.members.map((m) => (
                <span key={m.id} className="flex items-center gap-2 rounded-full border border-border-subtle py-1 pl-1 pr-2 text-sm">
                  <Avatar name={m.displayName} color={m.avatarColor} size={24} />
                  @{m.username}
                  {list.isMine ? (
                    <button aria-label={`Remove @${m.username}`} className="text-text-secondary hover:text-danger cursor-pointer" onClick={() => removeMember(m.id, m.username)}>×</button>
                  ) : null}
                </span>
              ))}
              {list.members.length === 0 ? <span className="text-sm text-text-secondary">No members yet{list.isMine ? " — add people below" : ""}.</span> : null}
            </div>
            {list.isMine ? (
              <>
                <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); void addMember(); }}>
                  <label className="sr-only" htmlFor="list-member">Add member by username</label>
                  <input id="list-member" value={memberInput} onChange={(e) => setMemberInput(e.target.value)} placeholder="Add by @username" className="flex-1 rounded-full border border-border-subtle bg-transparent px-4 py-2 text-[15px] focus:border-accent focus:outline-none" />
                  <Button type="submit" size="sm" disabled={busy || !memberInput.trim()}>{busy ? <Spinner size={14} /> : "Add"}</Button>
                </form>
                <button className="mt-3 text-sm font-bold text-danger hover:underline cursor-pointer" onClick={deleteThisList}>Delete this List</button>
              </>
            ) : null}
          </div>
          {editOpen ? (
            <Modal title="Edit list" onClose={() => setEditOpen(false)}>
              <div className="flex flex-col gap-4 px-4 pb-6">
                <Input label="List name" value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={25} />
                <Input label="Description (optional)" value={editDescription} onChange={(e) => setEditDescription(e.target.value)} maxLength={100} />
                <label className="flex items-center justify-between text-[15px]">
                  <span>Make this list public<span className="block text-sm text-text-secondary">Anyone signed in can discover, follow, and view it.</span></span>
                  <Switch checked={editIsPublic} onChange={setEditIsPublic} label="Make this list public" />
                </label>
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
                  <Button onClick={saveEdit} disabled={!editName.trim()}>Save</Button>
                </div>
              </div>
            </Modal>
          ) : null}
          {posts.length === 0 ? <EmptyState title="No posts from this List yet" body="Posts by list members will appear here." /> : posts.map((p) => <PostCard key={p.id} post={p} meId={h.me.id} onOpenThread={h.onThread} onUser={h.onUser} onTag={h.onTag} onLike={h.onLike} onRepost={h.onRepost} onBookmark={h.onBookmark} onDelete={h.onDelete} onQuote={h.onQuote} onReply={h.onReply} />)}
          {cursor ? <div className="py-4 text-center"><Button variant="ghost" onClick={() => void load(cursor)} disabled={loading}>Show more</Button></div> : null}
        </>
      ) : null}
    </div>
  );
}

export function SettingsView({ h }: { h: Handlers }) {
  const [user, setUser] = useState<ChirpUser>(h.me);
  const [displayName, setDisplayName] = useState(h.me.displayName);
  const [bio, setBio] = useState(h.me.bio);
  const [location, setLocation] = useState(h.me.location);
  const [website, setWebsite] = useState(h.me.website);
  const [density, setDensity] = useState(h.me.density || "default");
  const [notifyLikes, setNotifyLikes] = useState(h.me.notifyLikes);
  const [notifyReposts, setNotifyReposts] = useState(h.me.notifyReposts);
  const [notifyFollows, setNotifyFollows] = useState(h.me.notifyFollows);
  const [notifyReplies, setNotifyReplies] = useState(h.me.notifyReplies);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function saveProfile() {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.patch<{ user: ChirpUser }>("/api/users/me", { displayName, bio, location, website });
      setUser(data.user);
      h.toast("Profile saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setBusy(false);
    }
  }

  async function savePrefs(patch: Record<string, unknown>) {
    try {
      const { data } = await api.patch<{ user: ChirpUser }>("/api/users/me", patch);
      setUser(data.user);
      h.toast("Preferences saved.");
    } catch (e) {
      h.toast(e instanceof Error ? e.message : "Failed to save");
    }
  }

  return (
    <div>
      <HeaderBar title="Settings" />
      <section className="border-b border-border-subtle px-4 py-4" aria-label="Profile settings">
        <h2 className="mb-3 text-xl font-bold">Your profile</h2>
        <div className="flex flex-col gap-4">
          <Input label="Display name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={50} />
          <div>
            <label htmlFor="settings-bio" className="text-sm font-medium text-text-secondary">Bio</label>
            <textarea id="settings-bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} rows={3} className="mt-1 w-full rounded-lg border border-border-subtle bg-transparent px-3 py-2.5 text-[15px] focus:border-accent focus:outline-none" />
          </div>
          <Input label="Location" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={30} />
          <Input label="Website" value={website} onChange={(e) => setWebsite(e.target.value)} maxLength={100} />
          {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
          <div><Button onClick={saveProfile} disabled={busy || !displayName.trim()}>{busy ? <Spinner size={16} /> : "Save profile"}</Button></div>
          <p className="text-sm text-text-secondary">Handle: @{user.username}#{user.discriminator} · Avatar and banner colors can be changed from Edit profile on your profile page.</p>
        </div>
      </section>
      <section className="border-b border-border-subtle px-4 py-4" aria-label="Display preferences">
        <h2 className="mb-3 text-xl font-bold">Display</h2>
        <label htmlFor="density" className="text-sm font-medium text-text-secondary">Density (simulated preference, saved to your account)</label>
        <select
          id="density"
          value={density}
          onChange={(e) => { setDensity(e.target.value); void savePrefs({ density: e.target.value }); }}
          className="mt-2 w-full rounded-lg border border-border-subtle bg-black px-3 py-2.5 text-[15px]"
        >
          <option value="default">Default</option>
          <option value="comfortable">Comfortable</option>
          <option value="compact">Compact</option>
        </select>
      </section>
      <section className="px-4 py-4" aria-label="Notification preferences">
        <h2 className="mb-3 text-xl font-bold">Notifications</h2>
        <div className="flex flex-col divide-y divide-border-subtle">
          {[
            { label: "Likes", value: notifyLikes, set: (v: boolean) => { setNotifyLikes(v); void savePrefs({ notifyLikes: v }); } },
            { label: "Reposts", value: notifyReposts, set: (v: boolean) => { setNotifyReposts(v); void savePrefs({ notifyReposts: v }); } },
            { label: "New followers", value: notifyFollows, set: (v: boolean) => { setNotifyFollows(v); void savePrefs({ notifyFollows: v }); } },
            { label: "Replies", value: notifyReplies, set: (v: boolean) => { setNotifyReplies(v); void savePrefs({ notifyReplies: v }); } },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between py-3">
              <span className="text-[15px]">{row.label}</span>
              <Switch checked={row.value} onChange={row.set} label={row.label} />
            </div>
          ))}
        </div>
        <p className="mt-4 flex items-center gap-2 text-sm text-text-secondary"><BookmarkIcon size={16} /> Bookmarks and Lists are private to you.</p>
      </section>
    </div>
  );
}
