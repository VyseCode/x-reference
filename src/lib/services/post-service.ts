import mongoose from "mongoose";
import { connectDB } from "../db";
import { Bookmark, Follow, Like, Notification, PollVote, Post, Repost, User } from "../models";
import { badRequest, notFound } from "../errors";
import { POLL_DURATIONS, type PollDurationKey } from "../schemas";
import { extractHashtags, extractMentions } from "../search";
import { publish } from "../events";
import { hydratePosts, POST_SELECT } from "./hydrate";
import { cursorFilterDesc, decodeCursor, encodeCursor, pageMeta, type CursorPayload } from "../pagination";
import type { PublicPost } from "../serialize";

async function notifyIfNeeded(opts: {
  recipientId: string;
  actorId: string;
  type: "like" | "repost" | "follow" | "reply" | "mention" | "quote";
  postId?: string | null;
  prefKey?: "notifyLikes" | "notifyReposts" | "notifyFollows" | "notifyReplies";
}): Promise<void> {
  if (opts.recipientId === opts.actorId) return;
  if (opts.prefKey) {
    const recipient = await User.findById(opts.recipientId).select(opts.prefKey).lean().exec();
    if (recipient && recipient[opts.prefKey] === false) return;
  }
  await Notification.create({
    recipientId: opts.recipientId,
    actorId: opts.actorId,
    type: opts.type,
    postId: opts.postId ?? null,
  });
}

export async function createPost(
  authorId: string,
  input: {
    content: string;
    replyToId?: string;
    quotePostId?: string;
    mediaKind?: string;
    mediaHue?: number;
    poll?: { options: string[]; duration: PollDurationKey };
  },
  clientMutationId?: string
): Promise<PublicPost> {
  await connectDB();
  let parentAuthorId: string | null = null;
  if (input.replyToId) {
    const parent = await Post.findById(input.replyToId).select("_id authorId").lean().exec();
    if (!parent) throw notFound("Post not found");
    parentAuthorId = String(parent.authorId);
  }
  let quoteAuthorId: string | null = null;
  if (input.quotePostId) {
    const quoted = await Post.findById(input.quotePostId).select("_id authorId").lean().exec();
    if (!quoted) throw notFound("Quoted post not found");
    quoteAuthorId = String(quoted.authorId);
  }

  const hashtags = extractHashtags(input.content);
  const mentions = extractMentions(input.content);
  const post = await Post.create({
    authorId,
    content: input.content,
    replyToId: input.replyToId ?? null,
    quotePostId: input.quotePostId ?? null,
    hashtags,
    mentions,
    mediaKind: (input.mediaKind ?? "none") as "none" | "gradient",
    mediaHue: input.mediaHue ?? 200,
    poll: input.poll
      ? { options: input.poll.options, endsAt: new Date(Date.now() + POLL_DURATIONS[input.poll.duration]) }
      : null,
  });

  await User.updateOne({ _id: authorId }, { $inc: { postCount: 1 } });
  if (input.replyToId) {
    await Post.updateOne({ _id: input.replyToId }, { $inc: { replyCount: 1 } });
    if (parentAuthorId) {
      await notifyIfNeeded({ recipientId: parentAuthorId, actorId: authorId, type: "reply", postId: String(post._id), prefKey: "notifyReplies" });
    }
  }
  if (input.quotePostId && quoteAuthorId) {
    await notifyIfNeeded({ recipientId: quoteAuthorId, actorId: authorId, type: "quote", postId: String(post._id) });
  }
  // Mentions (skip parent author already notified as reply; still fine to also mention-notify others)
  if (mentions.length > 0) {
    const mentioned = await User.find({ username: { $in: mentions } }).select("_id username").lean().exec();
    for (const m of mentioned) {
      const mid = String(m._id);
      if (mid === authorId) continue;
      if (input.replyToId && mid === parentAuthorId) continue;
      await notifyIfNeeded({ recipientId: mid, actorId: authorId, type: "mention", postId: String(post._id) });
    }
  }

  publish({
    type: input.replyToId ? "post.replied" : "post.created",
    entity: "post",
    entityId: String(post._id),
    actorId: authorId,
    occurredAt: new Date().toISOString(),
    clientMutationId,
  });

  const lean = await Post.findById(post._id).select(POST_SELECT).lean().exec();
  const [hydrated] = await hydratePosts([lean as never], authorId);
  return hydrated;
}

export async function getPostById(id: string, viewerId: string | null): Promise<PublicPost> {
  await connectDB();
  const post = await Post.findById(id).select(POST_SELECT).lean().exec();
  if (!post) throw notFound("Post not found");
  const [hydrated] = await hydratePosts([post as never], viewerId);
  return hydrated;
}

export async function getThread(id: string, viewerId: string | null): Promise<{ post: PublicPost; replies: PublicPost[] }> {
  await connectDB();
  const post = await Post.findById(id).select(POST_SELECT).lean().exec();
  if (!post) throw notFound("Post not found");
  const replyDocs = await Post.find({ replyToId: id }).select(POST_SELECT).sort({ createdAt: 1, _id: 1 }).limit(100).lean().exec();
  const [hydratedPost] = await hydratePosts([post as never], viewerId);
  const replies = await hydratePosts(replyDocs as never[], viewerId);
  return { post: hydratedPost, replies };
}

export async function deletePost(postId: string, requesterId: string): Promise<void> {
  await connectDB();
  const post = await Post.findById(postId).select("_id authorId replyToId").lean().exec();
  // Ownership hiding: non-owner gets 404, never 403.
  if (!post || String(post.authorId) !== requesterId) throw notFound("Post not found");
  await Post.deleteOne({ _id: postId });
  await Promise.all([
    Like.deleteMany({ postId }),
    Repost.deleteMany({ postId }),
    Bookmark.deleteMany({ postId }),
    Notification.deleteMany({ postId }),
    PollVote.deleteMany({ postId }),
    Post.deleteMany({ replyToId: postId }),
  ]);
  await User.updateOne({ _id: requesterId }, { $inc: { postCount: -1 } });
  if (post.replyToId) {
    await Post.updateOne({ _id: post.replyToId }, { $inc: { replyCount: -1 } });
  }
  publish({ type: "post.deleted", entity: "post", entityId: postId, actorId: requesterId, occurredAt: new Date().toISOString() });
}

export async function toggleLike(postId: string, userId: string): Promise<{ liked: boolean; likeCount: number }> {
  await connectDB();
  const post = await Post.findById(postId).select("_id authorId likeCount").lean().exec();
  if (!post) throw notFound("Post not found");
  const existing = await Like.findOne({ userId, postId }).select("_id").lean().exec();
  if (existing) {
    await Like.deleteOne({ _id: existing._id });
    const updated = await Post.findOneAndUpdate({ _id: postId }, { $inc: { likeCount: -1 } }, { new: true }).select("likeCount").lean().exec();
    return { liked: false, likeCount: Math.max(0, updated?.likeCount ?? 0) };
  }
  try {
    await Like.create({ userId, postId });
  } catch (err) {
    if (err && typeof err === "object" && (err as { code?: number }).code === 11000) {
      const current = await Post.findById(postId).select("likeCount").lean().exec();
      return { liked: true, likeCount: current?.likeCount ?? 0 };
    }
    throw err;
  }
  const updated = await Post.findOneAndUpdate({ _id: postId }, { $inc: { likeCount: 1 } }, { new: true }).select("likeCount").lean().exec();
  await notifyIfNeeded({ recipientId: String(post.authorId), actorId: userId, type: "like", postId, prefKey: "notifyLikes" });
  publish({ type: "post.liked", entity: "post", entityId: postId, actorId: userId, occurredAt: new Date().toISOString() });
  return { liked: true, likeCount: updated?.likeCount ?? 0 };
}

export async function toggleRepost(postId: string, userId: string): Promise<{ reposted: boolean; repostCount: number }> {
  await connectDB();
  const post = await Post.findById(postId).select("_id authorId").lean().exec();
  if (!post) throw notFound("Post not found");
  const existing = await Repost.findOne({ userId, postId }).select("_id").lean().exec();
  if (existing) {
    await Repost.deleteOne({ _id: existing._id });
    const updated = await Post.findOneAndUpdate({ _id: postId }, { $inc: { repostCount: -1 } }, { new: true }).select("repostCount").lean().exec();
    return { reposted: false, repostCount: Math.max(0, updated?.repostCount ?? 0) };
  }
  try {
    await Repost.create({ userId, postId });
  } catch (err) {
    if (err && typeof err === "object" && (err as { code?: number }).code === 11000) {
      const current = await Post.findById(postId).select("repostCount").lean().exec();
      return { reposted: true, repostCount: current?.repostCount ?? 0 };
    }
    throw err;
  }
  const updated = await Post.findOneAndUpdate({ _id: postId }, { $inc: { repostCount: 1 } }, { new: true }).select("repostCount").lean().exec();
  await notifyIfNeeded({ recipientId: String(post.authorId), actorId: userId, type: "repost", postId, prefKey: "notifyReposts" });
  publish({ type: "post.reposted", entity: "post", entityId: postId, actorId: userId, occurredAt: new Date().toISOString() });
  return { reposted: true, repostCount: updated?.repostCount ?? 0 };
}

export async function toggleBookmark(postId: string, userId: string): Promise<{ bookmarked: boolean }> {
  await connectDB();
  const post = await Post.findById(postId).select("_id").lean().exec();
  if (!post) throw notFound("Post not found");
  const existing = await Bookmark.findOne({ userId, postId }).select("_id").lean().exec();
  if (existing) {
    await Bookmark.deleteOne({ _id: existing._id });
    return { bookmarked: false };
  }
  try {
    await Bookmark.create({ userId, postId });
  } catch (err) {
    if (err && typeof err === "object" && (err as { code?: number }).code === 11000) return { bookmarked: true };
    throw err;
  }
  return { bookmarked: true };
}

export async function recordView(postId: string): Promise<{ viewCount: number }> {
  await connectDB();
  const updated = await Post.findOneAndUpdate({ _id: postId }, { $inc: { viewCount: 1 } }, { new: true }).select("viewCount").lean().exec();
  if (!updated) throw notFound("Post not found");
  return { viewCount: updated.viewCount };
}

export async function getFeed(
  viewerId: string,
  tab: "foryou" | "following",
  cursorRaw: string | undefined,
  limit: number
): Promise<{ posts: PublicPost[]; nextCursor: string | null }> {
  await connectDB();
  const cursor: CursorPayload | null = decodeCursor(cursorRaw ?? null);
  const base: Record<string, unknown> = { replyToId: null, ...cursorFilterDesc(cursor) };
  let filter: Record<string, unknown> = base;
  if (tab === "following") {
    const follows = await Follow.find({ followerId: viewerId }).select("followingId").lean().exec();
    const ids = [viewerId, ...follows.map((f) => String(f.followingId))];
    filter = { ...base, authorId: { $in: ids.map((id) => new mongoose.Types.ObjectId(id)) } };
  }
  const docs = await Post.find(filter).select(POST_SELECT).sort({ createdAt: -1, _id: -1 }).limit(limit + 1).lean().exec();
  const { items, nextCursor } = pageMeta(docs as unknown as { _id: unknown; createdAt: Date; postId?: unknown }[], limit);
  const posts = await hydratePosts(items as never[], viewerId);
  return { posts, nextCursor };
}

export async function getBookmarks(
  userId: string,
  cursorRaw: string | undefined,
  limit: number
): Promise<{ posts: PublicPost[]; nextCursor: string | null }> {
  await connectDB();
  const cursor = decodeCursor(cursorRaw ?? null);
  const filter: Record<string, unknown> = { userId, ...cursorFilterDesc(cursor) };
  const docs = await Bookmark.find(filter).select("postId createdAt _id").sort({ createdAt: -1, _id: -1 }).limit(limit + 1).lean().exec();
  const { items, nextCursor } = pageMeta(docs as unknown as { _id: unknown; createdAt: Date; postId?: unknown }[], limit);
  const postIds = items.map((b) => String(b.postId));
  if (postIds.length === 0) return { posts: [], nextCursor };
  const postDocs = await Post.find({ _id: { $in: postIds } }).select(POST_SELECT).lean().exec();
  const byId = new Map(postDocs.map((p) => [String(p._id), p]));
  const ordered = postIds.map((id) => byId.get(id)).filter(Boolean) as never[];
  const posts = await hydratePosts(ordered, userId);
  return { posts, nextCursor };
}

export async function getUserPosts(
  username: string,
  tab: "posts" | "replies" | "media" | "likes",
  viewerId: string | null,
  cursorRaw: string | undefined,
  limit: number
): Promise<{ posts: PublicPost[]; nextCursor: string | null; ownerId: string }> {
  await connectDB();
  const owner = await User.findOne({ username: username.toLowerCase() }).select("_id").lean().exec();
  if (!owner) throw notFound("User not found");
  const ownerId = String(owner._id);
  const cursor = decodeCursor(cursorRaw ?? null);

  if (tab === "likes") {
    if (viewerId !== ownerId) return { posts: [], nextCursor: null, ownerId };
    const filter: Record<string, unknown> = { userId: ownerId, ...cursorFilterDesc(cursor) };
    const docs = await Like.find(filter).select("postId createdAt _id").sort({ createdAt: -1, _id: -1 }).limit(limit + 1).lean().exec();
    const { items, nextCursor } = pageMeta(docs as unknown as { _id: unknown; createdAt: Date; postId?: unknown }[], limit);
    const postIds = items.map((l) => String(l.postId));
    if (postIds.length === 0) return { posts: [], nextCursor, ownerId };
    const postDocs = await Post.find({ _id: { $in: postIds } }).select(POST_SELECT).lean().exec();
    const byId = new Map(postDocs.map((p) => [String(p._id), p]));
    const ordered = postIds.map((id) => byId.get(id)).filter(Boolean) as never[];
    const posts = await hydratePosts(ordered, viewerId);
    return { posts, nextCursor, ownerId };
  }

  const filter: Record<string, unknown> = { authorId: ownerId, ...cursorFilterDesc(cursor) };
  if (tab === "posts") filter.replyToId = null;
  if (tab === "replies") filter.replyToId = { $ne: null };
  if (tab === "media") {
    filter.replyToId = null;
    filter.mediaKind = "gradient";
  }
  const docs = await Post.find(filter).select(POST_SELECT).sort({ createdAt: -1, _id: -1 }).limit(limit + 1).lean().exec();
  const { items, nextCursor } = pageMeta(docs as unknown as { _id: unknown; createdAt: Date; postId?: unknown }[], limit);
  const posts = await hydratePosts(items as never[], viewerId);
  return { posts, nextCursor, ownerId };
}

export async function setLiked(postId: string, userId: string, want: boolean): Promise<{ liked: boolean; likeCount: number }> {
  await connectDB();
  const post = await Post.findById(postId).select("_id authorId").lean().exec();
  if (!post) throw notFound("Post not found");
  const existing = await Like.findOne({ userId, postId }).select("_id").lean().exec();
  if (want && !existing) {
    try {
      await Like.create({ userId, postId });
      await Post.updateOne({ _id: postId }, { $inc: { likeCount: 1 } });
      await notifyIfNeeded({ recipientId: String(post.authorId), actorId: userId, type: "like", postId, prefKey: "notifyLikes" });
    } catch (err) {
      if (!(err && typeof err === "object" && (err as { code?: number }).code === 11000)) throw err;
    }
  } else if (!want && existing) {
    await Like.deleteOne({ _id: existing._id });
    await Post.updateOne({ _id: postId }, { $inc: { likeCount: -1 } });
  }
  const current = await Post.findById(postId).select("likeCount").lean().exec();
  return { liked: want, likeCount: Math.max(0, current?.likeCount ?? 0) };
}

export async function setReposted(postId: string, userId: string, want: boolean): Promise<{ reposted: boolean; repostCount: number }> {
  await connectDB();
  const post = await Post.findById(postId).select("_id authorId").lean().exec();
  if (!post) throw notFound("Post not found");
  const existing = await Repost.findOne({ userId, postId }).select("_id").lean().exec();
  if (want && !existing) {
    try {
      await Repost.create({ userId, postId });
      await Post.updateOne({ _id: postId }, { $inc: { repostCount: 1 } });
      await notifyIfNeeded({ recipientId: String(post.authorId), actorId: userId, type: "repost", postId, prefKey: "notifyReposts" });
    } catch (err) {
      if (!(err && typeof err === "object" && (err as { code?: number }).code === 11000)) throw err;
    }
  } else if (!want && existing) {
    await Repost.deleteOne({ _id: existing._id });
    await Post.updateOne({ _id: postId }, { $inc: { repostCount: -1 } });
  }
  const current = await Post.findById(postId).select("repostCount").lean().exec();
  return { reposted: want, repostCount: Math.max(0, current?.repostCount ?? 0) };
}

export async function setBookmarked(postId: string, userId: string, want: boolean): Promise<{ bookmarked: boolean }> {
  await connectDB();
  const post = await Post.findById(postId).select("_id").lean().exec();
  if (!post) throw notFound("Post not found");
  const existing = await Bookmark.findOne({ userId, postId }).select("_id").lean().exec();
  if (want && !existing) {
    try {
      await Bookmark.create({ userId, postId });
    } catch (err) {
      if (!(err && typeof err === "object" && (err as { code?: number }).code === 11000)) throw err;
    }
  } else if (!want && existing) {
    await Bookmark.deleteOne({ _id: existing._id });
  }
  return { bookmarked: want };
}

/**
 * Cast (or re-read) the viewer's single vote on a poll post.
 * Idempotent: the unique {postId,userId} index means a second vote returns
 * the existing choice unchanged. Voting on your own poll is allowed (X-like).
 * Throws 404 when the post is missing or has no poll, 400 when the poll has
 * expired or the option index is out of range.
 */
export async function votePoll(
  postId: string,
  userId: string,
  optionIndex: number
): Promise<{ poll: NonNullable<PublicPost["poll"]> }> {
  await connectDB();
  const post = await Post.findById(postId).select(POST_SELECT).lean().exec();
  if (!post?.poll?.options?.length) throw notFound("Poll not found");
  const options: string[] = post.poll.options;
  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= options.length) {
    throw badRequest("Invalid poll option");
  }
  if (new Date(post.poll.endsAt).getTime() <= Date.now()) {
    throw badRequest("This poll has ended");
  }
  try {
    await PollVote.create({ postId, userId, optionIndex });
  } catch (err) {
    if (!(err && typeof err === "object" && (err as { code?: number }).code === 11000)) throw err;
    // Already voted — fall through and return the existing vote unchanged.
  }
  const [hydrated] = await hydratePosts([post as never], userId);
  return { poll: hydrated.poll as NonNullable<PublicPost["poll"]> };
}

export function encodeNextCursor(lastCreatedAt: Date, lastId: string): string {
  return encodeCursor(lastCreatedAt, lastId);
}

export { badRequest };
