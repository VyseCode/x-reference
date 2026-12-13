"use client";
import { useState } from "react";
import type { ChirpPost } from "./types";
import { Avatar } from "./ui";
import {
  BookmarkFilledIcon, BookmarkIcon, HeartFilledIcon, HeartIcon, MoreHorizIcon, ReplyIcon, RepostIcon, TrashIcon, VerifiedIcon, ViewsIcon,
} from "./icons";

export function formatCount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 1_000_000) {
    const v = n / 1000;
    return `${v >= 100 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, "")}K`;
  }
  const v = n / 1_000_000;
  return `${v >= 100 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, "")}M`;
}

export function relativeTime(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const days = Math.floor(hr / 24);
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function renderContent(content: string, onUser: (u: string) => void, onTag: (t: string) => void) {
  const parts = content.split(/(\s+)/);
  return parts.map((part, i) => {
    if (/^@[\w]{3,20}$/.test(part)) {
      const name = part.slice(1);
      return (
        <button key={i} className="text-accent hover:underline cursor-pointer" onClick={(e) => { e.stopPropagation(); onUser(name); }}>
          {part}
        </button>
      );
    }
    if (/^#[\p{L}\p{N}_]+$/u.test(part)) {
      return (
        <button key={i} className="text-accent hover:underline cursor-pointer" onClick={(e) => { e.stopPropagation(); onTag(part); }}>
          {part}
        </button>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

interface Props {
  post: ChirpPost;
  meId: string;
  onOpenThread: (id: string) => void;
  onUser: (username: string) => void;
  onTag: (tag: string) => void;
  onLike: (post: ChirpPost) => void;
  onRepost: (post: ChirpPost) => void;
  onBookmark: (post: ChirpPost) => void;
  onDelete: (post: ChirpPost) => void;
  onQuote: (post: ChirpPost) => void;
  onReply: (post: ChirpPost) => void;
  compact?: boolean;
}

export function PostCard({ post, meId, onOpenThread, onUser, onTag, onLike, onRepost, onBookmark, onDelete, onQuote, onReply, compact }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const isMine = post.author.id === meId;
  const hue = post.mediaHue ?? 200;

  return (
    <article
      className="relative flex cursor-pointer gap-3 border-b border-border-subtle px-4 py-3 transition-colors hover:bg-white/[0.03]"
      onClick={() => onOpenThread(post.id)}
      aria-label={`Post by ${post.author.displayName}`}
    >
      <button
        className="shrink-0 cursor-pointer"
        onClick={(e) => { e.stopPropagation(); onUser(post.author.username); }}
        aria-label={`View ${post.author.displayName}'s profile`}
      >
        <Avatar name={post.author.displayName} color={post.author.avatarColor} size={40} />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1 text-[15px]">
          <button className="truncate font-bold text-text-primary hover:underline cursor-pointer" onClick={(e) => { e.stopPropagation(); onUser(post.author.username); }}>
            {post.author.displayName}
          </button>
          {post.author.verified ? <VerifiedIcon size={18} /> : null}
          <button className="truncate text-text-secondary hover:underline cursor-pointer" onClick={(e) => { e.stopPropagation(); onUser(post.author.username); }}>
            @{post.author.username}
          </button>
          <span className="text-text-secondary">·</span>
          <time className="shrink-0 text-text-secondary hover:underline" dateTime={post.createdAt}>{relativeTime(post.createdAt)}</time>
          <span className="relative ml-auto shrink-0">
            <button
              aria-label="Post options"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="rounded-full p-1 text-text-secondary transition-colors hover:bg-accent/10 hover:text-accent cursor-pointer"
              onClick={(e) => { e.stopPropagation(); setMenuOpen((v) => !v); }}
            >
              <MoreHorizIcon size={18} />
            </button>
            {menuOpen ? (
              <span className="animate-fade-in absolute right-0 top-8 z-20 block w-56 overflow-hidden rounded-2xl bg-black py-2 shadow-[0_0_15px_rgba(255,255,255,0.2)]" role="menu" onClick={(e) => e.stopPropagation()}>
                {isMine ? (
                  <button
                    role="menuitem"
                    className="flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] font-bold text-danger hover:bg-white/5 cursor-pointer"
                    onClick={() => { setMenuOpen(false); onDelete(post); }}
                  >
                    <TrashIcon size={18} /> Delete
                  </button>
                ) : null}
                <button
                  role="menuitem"
                  className="flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] hover:bg-white/5 cursor-pointer text-text-primary"
                  onClick={() => { setMenuOpen(false); onBookmark(post); }}
                >
                  {post.bookmarkedByMe ? <BookmarkFilledIcon size={18} /> : <BookmarkIcon size={18} />}
                  {post.bookmarkedByMe ? "Remove from Bookmarks" : "Bookmark"}
                </button>
                <button
                  role="menuitem"
                  className="flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] hover:bg-white/5 cursor-pointer text-text-primary"
                  onClick={() => { setMenuOpen(false); onQuote(post); }}
                >
                  <RepostIcon size={18} /> Quote post
                </button>
              </span>
            ) : null}
          </span>
        </div>

        <p className="whitespace-pre-wrap break-words text-[15px] leading-normal text-text-primary">
          {renderContent(post.content, onUser, onTag)}
        </p>

        {post.mediaKind === "gradient" ? (
          <div
            className="mt-3 flex h-44 items-end rounded-2xl border border-border-subtle p-4"
            style={{ background: `linear-gradient(135deg, hsl(${hue} 70% 45%), hsl(${(hue + 70) % 360} 75% 30%))` }}
            aria-label="Simulated media attachment"
          >
            <span className="rounded-full bg-black/50 px-2 py-0.5 text-xs font-medium text-white">Simulated media</span>
          </div>
        ) : null}

        {post.quotePost ? (
          <div className="mt-3 rounded-2xl border border-border-subtle p-3 transition-colors hover:bg-white/[0.02]">
            <div className="flex items-center gap-2 text-[15px]">
              <Avatar name={post.quotePost.author.displayName} color={post.quotePost.author.avatarColor} size={20} />
              <span className="font-bold text-text-primary">{post.quotePost.author.displayName}</span>
              {post.quotePost.author.verified ? <VerifiedIcon size={16} /> : null}
              <span className="text-text-secondary">@{post.quotePost.author.username} · {relativeTime(post.quotePost.createdAt)}</span>
            </div>
            <p className="mt-1 whitespace-pre-wrap break-words text-[15px] text-text-primary">{post.quotePost.content}</p>
          </div>
        ) : null}

        {!compact ? (
          <div className="mt-3 flex max-w-md items-center justify-between text-text-secondary" onClick={(e) => e.stopPropagation()}>
            <button
              aria-label={`Reply, ${formatCount(post.replyCount)} replies`}
              className="group flex items-center gap-1 text-[13px] transition-colors hover:text-accent cursor-pointer"
              onClick={() => onReply(post)}
            >
              <span className="rounded-full p-2 transition-colors group-hover:bg-accent/10"><ReplyIcon size={18} /></span>
              {post.replyCount > 0 ? formatCount(post.replyCount) : ""}
            </button>
            <button
              aria-label={`${post.repostedByMe ? "Undo repost" : "Repost"}, ${formatCount(post.repostCount)} reposts`}
              aria-pressed={post.repostedByMe}
              className={`group flex items-center gap-1 text-[13px] transition-colors cursor-pointer ${post.repostedByMe ? "text-repost" : "hover:text-repost"}`}
              onClick={() => onRepost(post)}
            >
              <span className="rounded-full p-2 transition-colors group-hover:bg-repost/10"><RepostIcon size={18} /></span>
              {post.repostCount > 0 ? formatCount(post.repostCount) : ""}
            </button>
            <button
              aria-label={`${post.likedByMe ? "Unlike" : "Like"}, ${formatCount(post.likeCount)} likes`}
              aria-pressed={post.likedByMe}
              className={`group flex items-center gap-1 text-[13px] transition-colors cursor-pointer ${post.likedByMe ? "text-like" : "hover:text-like"}`}
              onClick={() => onLike(post)}
            >
              <span className="rounded-full p-2 transition-colors group-hover:bg-like/10">
                {post.likedByMe ? <HeartFilledIcon size={18} /> : <HeartIcon size={18} />}
              </span>
              {post.likeCount > 0 ? formatCount(post.likeCount) : ""}
            </button>
            <button
              aria-label={`Views, ${formatCount(post.viewCount)}`}
              className="group flex items-center gap-1 text-[13px] transition-colors hover:text-accent cursor-pointer"
              onClick={() => onOpenThread(post.id)}
            >
              <span className="rounded-full p-2 transition-colors group-hover:bg-accent/10"><ViewsIcon size={18} /></span>
              {post.viewCount > 0 ? formatCount(post.viewCount) : ""}
            </button>
            <button
              aria-label={post.bookmarkedByMe ? "Remove bookmark" : "Bookmark"}
              aria-pressed={post.bookmarkedByMe}
              className={`rounded-full p-2 transition-colors cursor-pointer ${post.bookmarkedByMe ? "text-accent" : "hover:bg-accent/10 hover:text-accent"}`}
              onClick={() => onBookmark(post)}
            >
              {post.bookmarkedByMe ? <BookmarkFilledIcon size={18} /> : <BookmarkIcon size={18} />}
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}
