import mongoose from "mongoose";
import { Bookmark, Like, PollVote, Post, Repost, User } from "../models";
import { publicUser, type PublicPoll, type PublicPost, type PublicUser } from "../serialize";

type LeanPost = {
  _id: mongoose.Types.ObjectId | string;
  authorId: mongoose.Types.ObjectId | string;
  content: string;
  replyToId?: mongoose.Types.ObjectId | string | null;
  quotePostId?: mongoose.Types.ObjectId | string | null;
  hashtags?: string[];
  mediaKind?: string;
  mediaHue?: number;
  replyCount?: number;
  likeCount?: number;
  repostCount?: number;
  viewCount?: number;
  poll?: { options?: string[]; endsAt?: Date } | null;
  createdAt?: Date;
};

const POST_SELECT = "_id authorId content replyToId quotePostId hashtags mediaKind mediaHue replyCount likeCount repostCount viewCount poll createdAt";
const USER_SELECT =
  "_id username discriminator displayName bio location website avatarColor bannerColor verified followerCount followingCount postCount density notifyLikes notifyReposts notifyFollows notifyReplies createdAt";

export async function hydrateUsers(ids: string[]): Promise<Map<string, PublicUser>> {
  const unique = [...new Set(ids.filter(Boolean))];
  const map = new Map<string, PublicUser>();
  if (unique.length === 0) return map;
  const docs = await User.find({ _id: { $in: unique } }).select(USER_SELECT).lean().exec();
  for (const d of docs) map.set(String(d._id), publicUser(d as never));
  return map;
}

export async function hydratePosts(posts: LeanPost[], viewerId: string | null): Promise<PublicPost[]> {
  if (posts.length === 0) return [];
  const authorIds = posts.map((p) => String(p.authorId));
  const quoteIds = posts.map((p) => (p.quotePostId ? String(p.quotePostId) : "")).filter(Boolean);
  const userMap = await hydrateUsers(authorIds);

  let quoteMap = new Map<string, LeanPost>();
  if (quoteIds.length > 0) {
    const qdocs = await Post.find({ _id: { $in: quoteIds } }).select(POST_SELECT).lean().exec();
    quoteMap = new Map(qdocs.map((d) => [String(d._id), d as unknown as LeanPost]));
    const qAuthors = [...new Set(qdocs.map((d) => String(d.authorId)))];
    const extra = await hydrateUsers(qAuthors);
    for (const [k, v] of extra) if (!userMap.has(k)) userMap.set(k, v);
  }

  const postIds = posts.map((p) => String(p._id));
  let liked = new Set<string>();
  let reposted = new Set<string>();
  let bookmarked = new Set<string>();
  if (viewerId) {
    const [likes, reposts, bookmarks] = await Promise.all([
      Like.find({ userId: viewerId, postId: { $in: postIds } }).select("postId").lean().exec(),
      Repost.find({ userId: viewerId, postId: { $in: postIds } }).select("postId").lean().exec(),
      Bookmark.find({ userId: viewerId, postId: { $in: postIds } }).select("postId").lean().exec(),
    ]);
    liked = new Set(likes.map((l) => String(l.postId)));
    reposted = new Set(reposts.map((r) => String(r.postId)));
    bookmarked = new Set(bookmarks.map((b) => String(b.postId)));
  }

  // Polls (issue #1): one batched aggregation for every poll post in the
  // page (top-level + quoted), plus the viewer's own votes — no N+1.
  const pollPostIds = [...new Set([...posts, ...quoteMap.values()].filter((p) => p.poll?.options?.length).map((p) => String(p._id)))];
  const pollCounts = new Map<string, number[]>();
  const myPollVotes = new Map<string, number>();
  if (pollPostIds.length > 0) {
    const agg = await PollVote.aggregate<{ _id: { postId: mongoose.Types.ObjectId; optionIndex: number }; count: number }>([
      { $match: { postId: { $in: pollPostIds.map((id) => new mongoose.Types.ObjectId(id)) } } },
      { $group: { _id: { postId: "$postId", optionIndex: "$optionIndex" }, count: { $sum: 1 } } },
    ]);
    for (const row of agg) {
      const pid = String(row._id.postId);
      const arr = pollCounts.get(pid) ?? [];
      arr[row._id.optionIndex] = row.count;
      pollCounts.set(pid, arr);
    }
    if (viewerId) {
      const mine = await PollVote.find({ userId: viewerId, postId: { $in: pollPostIds } }).select("postId optionIndex").lean().exec();
      for (const v of mine) myPollVotes.set(String(v.postId), v.optionIndex);
    }
  }

  const toPoll = (p: LeanPost): PublicPoll | null => {
    if (!p.poll?.options?.length || !p.poll.endsAt) return null;
    const counts = pollCounts.get(String(p._id)) ?? [];
    const totalVotes = counts.reduce((a, b) => a + (b ?? 0), 0);
    const endsAt = new Date(p.poll.endsAt);
    return {
      options: p.poll.options.map((label, i) => {
        const votes = counts[i] ?? 0;
        return { label, votes, percent: totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0 };
      }),
      endsAt: endsAt.toISOString(),
      expired: endsAt.getTime() <= Date.now(),
      totalVotes,
      myVote: myPollVotes.get(String(p._id)) ?? null,
    };
  };

  const fallbackAuthor = (id: string): PublicUser => ({
    id,
    username: "unknown",
    discriminator: "0000",
    displayName: "Unknown",
    bio: "",
    location: "",
    website: "",
    avatarColor: "#71767b",
    bannerColor: "#71767b",
    verified: false,
    followerCount: 0,
    followingCount: 0,
    postCount: 0,
    density: "default",
    notifyLikes: true,
    notifyReposts: true,
    notifyFollows: true,
    notifyReplies: true,
    createdAt: new Date(0).toISOString(),
  });

  const toPublic = (p: LeanPost, depth: number): PublicPost => {
    const q = p.quotePostId ? quoteMap.get(String(p.quotePostId)) : undefined;
    return {
      id: String(p._id),
      content: p.content,
      author: userMap.get(String(p.authorId)) ?? fallbackAuthor(String(p.authorId)),
      replyToId: p.replyToId ? String(p.replyToId) : null,
      quotePost: q && depth === 0 ? toPublic(q, 1) : null,
      hashtags: p.hashtags ?? [],
      mediaKind: p.mediaKind ?? "none",
      mediaHue: p.mediaHue ?? 200,
      replyCount: p.replyCount ?? 0,
      likeCount: p.likeCount ?? 0,
      repostCount: p.repostCount ?? 0,
      viewCount: p.viewCount ?? 0,
      likedByMe: liked.has(String(p._id)),
      repostedByMe: reposted.has(String(p._id)),
      bookmarkedByMe: bookmarked.has(String(p._id)),
      poll: toPoll(p),
      createdAt: p.createdAt ? new Date(p.createdAt).toISOString() : new Date(0).toISOString(),
    };
  };

  return posts.map((p) => toPublic(p, 0));
}

export { POST_SELECT, USER_SELECT };
