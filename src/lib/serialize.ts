import type { Types } from "mongoose";

export interface PublicUser {
  id: string;
  username: string;
  discriminator: string;
  displayName: string;
  bio: string;
  location: string;
  website: string;
  avatarColor: string;
  bannerColor: string;
  verified: boolean;
  followerCount: number;
  followingCount: number;
  postCount: number;
  density: string;
  notifyLikes: boolean;
  notifyReposts: boolean;
  notifyFollows: boolean;
  notifyReplies: boolean;
  createdAt: string;
}

type LeanUser = {
  _id: Types.ObjectId | string;
  username: string;
  discriminator?: string;
  displayName: string;
  bio?: string;
  location?: string;
  website?: string;
  avatarColor?: string;
  bannerColor?: string;
  verified?: boolean;
  followerCount?: number;
  followingCount?: number;
  postCount?: number;
  density?: string;
  notifyLikes?: boolean;
  notifyReposts?: boolean;
  notifyFollows?: boolean;
  notifyReplies?: boolean;
  createdAt?: Date;
};

export function publicUser(u: LeanUser): PublicUser {
  return {
    id: String(u._id),
    username: u.username,
    discriminator: u.discriminator ?? "0001",
    displayName: u.displayName,
    bio: u.bio ?? "",
    location: u.location ?? "",
    website: u.website ?? "",
    avatarColor: u.avatarColor ?? "#1d9bf0",
    bannerColor: u.bannerColor ?? "#1d9bf0",
    verified: u.verified ?? false,
    followerCount: u.followerCount ?? 0,
    followingCount: u.followingCount ?? 0,
    postCount: u.postCount ?? 0,
    density: u.density ?? "default",
    notifyLikes: u.notifyLikes ?? true,
    notifyReposts: u.notifyReposts ?? true,
    notifyFollows: u.notifyFollows ?? true,
    notifyReplies: u.notifyReplies ?? true,
    createdAt: u.createdAt ? new Date(u.createdAt).toISOString() : new Date(0).toISOString(),
  };
}

export interface PublicPollOption {
  label: string;
  votes: number;
  /** Share of total votes, 0–100 rounded to an integer. 0 when there are no votes. */
  percent: number;
}

export interface PublicPoll {
  options: PublicPollOption[];
  endsAt: string;
  expired: boolean;
  totalVotes: number;
  /** The viewer's chosen option index, or null when they have not voted (or are anonymous). */
  myVote: number | null;
}

export interface PublicPost {
  id: string;
  content: string;
  author: PublicUser;
  replyToId: string | null;
  quotePost: PublicPost | null;
  hashtags: string[];
  mediaKind: string;
  mediaHue: number;
  replyCount: number;
  likeCount: number;
  repostCount: number;
  viewCount: number;
  likedByMe: boolean;
  repostedByMe: boolean;
  bookmarkedByMe: boolean;
  poll: PublicPoll | null;
  createdAt: string;
}

export function formatCount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 1_000_000) {
    const v = n / 1000;
    return `${v >= 100 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, "")}K`;
  }
  const v = n / 1_000_000;
  return `${v >= 100 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, "")}M`;
}

export function relativeTime(iso: string, now = Date.now()): string {
  const t = new Date(iso).getTime();
  const diff = Math.max(0, now - t);
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const days = Math.floor(hr / 24);
  if (days < 7) return `${days}d`;
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
