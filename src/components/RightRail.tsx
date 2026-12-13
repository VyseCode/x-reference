"use client";
import { useEffect, useState } from "react";
import { api } from "./api";
import type { ChirpUser } from "./types";
import { Avatar, Button, Skeleton } from "./ui";
import { ExploreIcon, VerifiedIcon } from "./icons";
import { formatCount } from "./PostCard";

interface ExploreData {
  trends: { tag: string; postCount: number }[];
  trendingPosts: unknown[];
  suggestedUsers: ChirpUser[];
}

export function RightRail({
  me,
  onUser,
  onTag,
  onSearch,
  onFollowToggle,
  refreshKey,
}: {
  me: ChirpUser;
  onUser: (u: string) => void;
  onTag: (t: string) => void;
  onSearch: (q: string) => void;
  onFollowToggle: (username: string) => Promise<void>;
  refreshKey: number;
}) {
  const [data, setData] = useState<ExploreData | null>(null);
  const [q, setQ] = useState("");
  const [followed, setFollowed] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    api.get<ExploreData>("/api/explore").then(({ data }) => { if (!cancelled) setData(data); }).catch(() => {});
    return () => { cancelled = true; };
  }, [refreshKey]);

  async function toggle(u: ChirpUser) {
    await onFollowToggle(u.username);
    setFollowed((prev) => {
      const next = new Set(prev);
      if (next.has(u.id)) next.delete(u.id); else next.add(u.id);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <form
        role="search"
        className="sticky top-0 z-10 bg-black py-2"
        onSubmit={(e) => { e.preventDefault(); if (q.trim().length >= 2) onSearch(q.trim()); }}
      >
        <label className="sr-only" htmlFor="rail-search">Search Chirp</label>
        <div className="flex items-center gap-3 rounded-full bg-bg-input px-4 py-2.5 focus-within:border focus-within:border-accent">
          <ExploreIcon size={18} />
          <input
            id="rail-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search"
            className="w-full bg-transparent text-[15px] text-text-primary placeholder:text-text-secondary focus:outline-none"
          />
        </div>
      </form>

      <section aria-label="What is happening" className="overflow-hidden rounded-2xl bg-bg-panel">
        <h2 className="px-4 pb-1 pt-3 text-xl font-extrabold">What is happening</h2>
        {!data ? (
          <div className="flex flex-col gap-3 px-4 py-4"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /></div>
        ) : data.trends.length === 0 ? (
          <p className="px-4 py-4 text-[15px] text-text-secondary">No trending topics yet. Post with a hashtag to start one.</p>
        ) : (
          <ul>
            {data.trends.slice(0, 6).map((t, i) => (
              <li key={t.tag}>
                <button className="w-full px-4 py-3 text-left transition-colors hover:bg-white/[0.03] cursor-pointer" onClick={() => onTag(t.tag)}>
                  <span className="block text-[13px] text-text-secondary">{i + 1} · Trending</span>
                  <span className="block text-[15px] font-bold text-text-primary">{t.tag}</span>
                  <span className="block text-[13px] text-text-secondary">{formatCount(t.postCount)} posts</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <button className="w-full px-4 py-3 text-left text-[15px] text-accent hover:bg-white/[0.03] cursor-pointer" onClick={() => onSearch("#chirp")}>
          Show more
        </button>
      </section>

      <section aria-label="Who to follow" className="overflow-hidden rounded-2xl bg-bg-panel">
        <h2 className="px-4 pb-1 pt-3 text-xl font-extrabold">Who to follow</h2>
        {!data ? (
          <div className="flex flex-col gap-3 px-4 py-4"><Skeleton className="h-10 w-full rounded-full" /><Skeleton className="h-10 w-full rounded-full" /></div>
        ) : data.suggestedUsers.length === 0 ? (
          <p className="px-4 py-4 text-[15px] text-text-secondary">You are following everyone we can suggest.</p>
        ) : (
          <ul>
            {data.suggestedUsers.map((u) => (
              <li key={u.id} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.03]">
                <button onClick={() => onUser(u.username)} aria-label={`View ${u.displayName}`} className="cursor-pointer">
                  <Avatar name={u.displayName} color={u.avatarColor} size={40} />
                </button>
                <button className="min-w-0 flex-1 text-left cursor-pointer" onClick={() => onUser(u.username)}>
                  <span className="flex items-center gap-1 truncate text-[15px] font-bold">
                    {u.displayName} {u.verified ? <VerifiedIcon size={16} /> : null}
                  </span>
                  <span className="block truncate text-[15px] text-text-secondary">@{u.username}</span>
                </button>
                <Button size="sm" variant={followed.has(u.id) ? "ghost" : "secondary"} onClick={() => toggle(u)} aria-pressed={followed.has(u.id)}>
                  {followed.has(u.id) ? "Following" : "Follow"}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer className="px-4 text-[13px] leading-relaxed text-text-secondary">
        <p>Terms · Privacy · Cookies · Accessibility · Ads info</p>
        <p>© 2026 Chirp (fictional reference clone)</p>
        <p className="mt-1">Signed in as @{me.username}</p>
      </footer>
    </div>
  );
}
