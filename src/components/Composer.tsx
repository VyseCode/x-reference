"use client";
import { useState } from "react";
import type { ChirpPost, ChirpUser } from "./types";
import { Avatar, Button, Spinner } from "./ui";
import { GifIcon, ImageIcon, LocationIcon, PollIcon, ScheduleIcon, SmileIcon } from "./icons";
import { relativeTime } from "./PostCard";

const MAX = 280;

export function Composer({
  me,
  placeholder = "What's happening?!",
  replyTo,
  quotePost,
  onSubmit,
  autoFocus,
}: {
  me: ChirpUser;
  placeholder?: string;
  replyTo?: ChirpPost | null;
  quotePost?: ChirpPost | null;
  onSubmit: (content: string, opts: { mediaKind?: string; mediaHue?: number }) => Promise<void>;
  autoFocus?: boolean;
}) {
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [withMedia, setWithMedia] = useState(false);
  const remaining = MAX - content.length;
  const over = remaining < 0;
  const empty = content.trim().length === 0;
  const showRing = content.length > 0;

  async function submit() {
    if (empty || over || busy) return;
    setBusy(true);
    try {
      await onSubmit(content.trim(), withMedia ? { mediaKind: "gradient", mediaHue: Math.floor(Math.random() * 360) } : {});
      setContent("");
      setWithMedia(false);
    } finally {
      setBusy(false);
    }
  }

  const ringColor = over ? "#f4212e" : remaining <= 20 ? "#ffd400" : "#1d9bf0";
  const circumference = 2 * Math.PI * 10;
  const progress = Math.min(1, content.length / MAX);

  return (
    <div className="border-b border-border-subtle px-4 pt-4">
      {replyTo ? (
        <p className="mb-2 text-sm text-text-secondary">
          Replying to <span className="text-accent">@{replyTo.author.username}</span>
        </p>
      ) : null}
      <div className="flex gap-3">
        <Avatar name={me.displayName} color={me.avatarColor} size={40} />
        <div className="min-w-0 flex-1">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            rows={replyTo ? 2 : 3}
            autoFocus={autoFocus}
            className="w-full resize-none bg-transparent text-xl text-text-primary placeholder:text-text-secondary focus:outline-none"
          />
          {withMedia ? (
            <div className="mb-3 flex h-36 items-end rounded-2xl border border-border-subtle bg-gradient-to-br from-sky-500 to-violet-600 p-3">
              <span className="rounded-full bg-black/50 px-2 py-0.5 text-xs text-white">Simulated media will be attached</span>
            </div>
          ) : null}
          {quotePost ? (
            <div className="mb-3 rounded-2xl border border-border-subtle p-3">
              <div className="flex items-center gap-2 text-[15px]">
                <Avatar name={quotePost.author.displayName} color={quotePost.author.avatarColor} size={20} />
                <span className="font-bold">{quotePost.author.displayName}</span>
                <span className="text-text-secondary">@{quotePost.author.username} · {relativeTime(quotePost.createdAt)}</span>
              </div>
              <p className="mt-1 text-[15px]">{quotePost.content}</p>
            </div>
          ) : null}
          <div className="flex items-center justify-between border-t border-border-subtle/60 py-2">
            <div className="flex items-center text-accent">
              <button type="button" aria-label="Add simulated media" title="Add simulated media" className="rounded-full p-2 hover:bg-accent/10 cursor-pointer" onClick={() => setWithMedia((v) => !v)}>
                <ImageIcon size={20} />
              </button>
              <button type="button" aria-label="GIF (simulated)" title="GIF (simulated)" className="rounded-full p-2 hover:bg-accent/10 cursor-pointer" onClick={() => setWithMedia(true)}>
                <GifIcon size={20} />
              </button>
              <button type="button" aria-label="Poll (simulated)" title="Poll (simulated)" className="rounded-full p-2 hover:bg-accent/10 cursor-pointer" onClick={() => setContent((c) => (c ? c + "\n" : c) + "Poll: Option A / Option B")}>
                <PollIcon size={20} />
              </button>
              <button type="button" aria-label="Emoji (simulated)" title="Emoji (simulated)" className="rounded-full p-2 hover:bg-accent/10 cursor-pointer" onClick={() => setContent((c) => c + " ✨")}>
                <SmileIcon size={20} />
              </button>
              <button type="button" aria-label="Schedule (simulated)" title="Schedule (simulated)" className="rounded-full p-2 hover:bg-accent/10 cursor-pointer" onClick={() => setContent((c) => (c ? c + " " : c) + "[scheduled]")}>
                <ScheduleIcon size={20} />
              </button>
              <button type="button" aria-label="Location (simulated)" title="Location (simulated)" className="rounded-full p-2 hover:bg-accent/10 cursor-pointer" onClick={() => setContent((c) => (c ? c + " " : c) + "📍")}>
                <LocationIcon size={20} />
              </button>
            </div>
            <div className="flex items-center gap-3">
              {showRing ? (
                <span className="flex items-center gap-2" aria-live="polite">
                  {remaining <= 20 ? <span className={`text-sm ${over ? "text-danger" : "text-[#ffd400]"}`}>{remaining}</span> : null}
                  <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
                    <circle cx="14" cy="14" r="10" fill="none" stroke="#2f3336" strokeWidth="2" />
                    <circle
                      cx="14" cy="14" r="10" fill="none" stroke={ringColor} strokeWidth="2"
                      strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress)}
                      transform="rotate(-90 14 14)" strokeLinecap="round"
                    />
                  </svg>
                </span>
              ) : null}
              <Button size="sm" disabled={empty || over || busy} onClick={submit} aria-label={replyTo ? "Reply" : "Post"}>
                {busy ? <Spinner size={16} /> : replyTo ? "Reply" : "Post"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
