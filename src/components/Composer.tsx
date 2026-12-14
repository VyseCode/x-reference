"use client";
import { useState } from "react";
import type { ChirpPost, ChirpUser } from "./types";
import { Avatar, Button, Spinner } from "./ui";
import { GifIcon, ImageIcon, LocationIcon, PollIcon, ScheduleIcon, SmileIcon } from "./icons";
import { relativeTime } from "./PostCard";

const MAX = 280;

export interface ComposerPollInput {
  options: string[];
  duration: "5m" | "1h" | "6h" | "1d" | "1w";
}

const POLL_DURATION_LABELS: { value: ComposerPollInput["duration"]; label: string }[] = [
  { value: "5m", label: "5 minutes" },
  { value: "1h", label: "1 hour" },
  { value: "6h", label: "6 hours" },
  { value: "1d", label: "1 day" },
  { value: "1w", label: "1 week" },
];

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
  onSubmit: (content: string, opts: { mediaKind?: string; mediaHue?: number; poll?: ComposerPollInput }) => Promise<void>;
  autoFocus?: boolean;
}) {
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [withMedia, setWithMedia] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [pollDuration, setPollDuration] = useState<ComposerPollInput["duration"]>("1d");
  const remaining = MAX - content.length;
  const over = remaining < 0;
  const empty = content.trim().length === 0;
  const showRing = content.length > 0;
  const pollValid =
    !pollOpen ||
    (pollOptions.filter((o) => o.trim().length > 0).length >= 2 &&
      pollOptions.every((o) => o.trim().length <= 25) &&
      new Set(pollOptions.map((o) => o.trim().toLowerCase())).size === pollOptions.length);
  const canSubmit = !empty && !over && !busy && pollValid;

  async function submit() {
    if (!canSubmit) return;
    setBusy(true);
    try {
      const opts: { mediaKind?: string; mediaHue?: number; poll?: ComposerPollInput } = withMedia
        ? { mediaKind: "gradient", mediaHue: Math.floor(Math.random() * 360) }
        : {};
      if (pollOpen) {
        opts.poll = { options: pollOptions.map((o) => o.trim()), duration: pollDuration };
      }
      await onSubmit(content.trim(), opts);
      setContent("");
      setWithMedia(false);
      setPollOpen(false);
      setPollOptions(["", ""]);
      setPollDuration("1d");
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
          {pollOpen ? (
            <div className="mb-3 rounded-2xl border border-border-subtle p-3" aria-label="Poll options">
              <div className="flex flex-col gap-2">
                {pollOptions.map((opt, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      value={opt}
                      onChange={(e) => setPollOptions((prev) => prev.map((o, j) => (j === i ? e.target.value : o)))}
                      placeholder={`Choice ${i + 1}`}
                      aria-label={`Poll choice ${i + 1}`}
                      maxLength={25}
                      className="min-w-0 flex-1 rounded-lg border border-border-subtle bg-transparent px-3 py-2 text-[15px] text-text-primary placeholder:text-text-secondary focus:border-accent focus:outline-none"
                    />
                    {pollOptions.length > 2 ? (
                      <button
                        type="button"
                        aria-label={`Remove choice ${i + 1}`}
                        className="shrink-0 rounded-full p-1.5 text-text-secondary hover:bg-accent/10 hover:text-accent cursor-pointer"
                        onClick={() => setPollOptions((prev) => prev.filter((_, j) => j !== i))}
                      >
                        ×
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {pollOptions.length < 4 ? (
                  <button
                    type="button"
                    className="text-sm font-bold text-accent hover:underline cursor-pointer"
                    onClick={() => setPollOptions((prev) => [...prev, ""])}
                  >
                    Add a choice
                  </button>
                ) : null}
                <label className="flex items-center gap-2 text-sm text-text-secondary">
                  Poll length
                  <select
                    value={pollDuration}
                    onChange={(e) => setPollDuration(e.target.value as ComposerPollInput["duration"])}
                    aria-label="Poll length"
                    className="rounded-lg border border-border-subtle bg-black px-2 py-1.5 text-[15px] text-text-primary"
                  >
                    {POLL_DURATION_LABELS.map((d) => (
                      <option key={d.value} value={d.value}>{d.label}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="ml-auto text-sm font-bold text-danger hover:underline cursor-pointer"
                  onClick={() => { setPollOpen(false); setPollOptions(["", ""]); }}
                >
                  Remove poll
                </button>
              </div>
              {!pollValid ? <p className="mt-2 text-sm text-danger">Add 2–4 unique choices (max 25 chars each).</p> : null}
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
              <button
                type="button"
                aria-label={pollOpen ? "Remove poll" : "Add poll"}
                title={pollOpen ? "Remove poll" : "Add poll"}
                aria-pressed={pollOpen}
                className={`rounded-full p-2 hover:bg-accent/10 cursor-pointer ${pollOpen ? "bg-accent/15" : ""}`}
                disabled={Boolean(replyTo || quotePost)}
                onClick={() => setPollOpen((v) => !v)}
              >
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
              <Button size="sm" disabled={!canSubmit} onClick={submit} aria-label={replyTo ? "Reply" : "Post"}>
                {busy ? <Spinner size={16} /> : replyTo ? "Reply" : "Post"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
