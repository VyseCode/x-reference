import { connectDB } from "../db";
import { Post, User } from "../models";
import { escapeRegex, sanitizeQuery } from "../search";
import { hydratePosts, POST_SELECT } from "./hydrate";
import { publicUser, type PublicPost, type PublicUser } from "../serialize";

export async function searchAll(
  qRaw: string,
  type: "all" | "people" | "posts",
  viewerId: string | null,
  limit: number
): Promise<{ people: PublicUser[]; posts: PublicPost[] }> {
  await connectDB();
  const q = sanitizeQuery(qRaw);
  const pattern = new RegExp(escapeRegex(q), "i");

  let people: PublicUser[] = [];
  let posts: PublicPost[] = [];

  if (type === "all" || type === "people") {
    const userDocs = await User.find({
      $or: [{ username: pattern }, { displayName: pattern }, { bio: pattern }],
    })
      .select("_id username discriminator displayName bio location website avatarColor bannerColor verified followerCount followingCount postCount density notifyLikes notifyReposts notifyFollows notifyReplies createdAt")
      .limit(limit)
      .lean()
      .exec();
    people = userDocs.map((d) => publicUser(d as never));
  }

  if (type === "all" || type === "posts") {
    const postDocs = await Post.find({ content: pattern, replyToId: null })
      .select(POST_SELECT)
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit)
      .lean()
      .exec();
    posts = await hydratePosts(postDocs as never[], viewerId);
  }

  return { people, posts };
}

export interface Trend {
  tag: string;
  postCount: number;
}

export async function getTrends(limit = 10): Promise<Trend[]> {
  await connectDB();
  const rows = await Post.aggregate<{ _id: string; count: number }>([
    { $match: { hashtags: { $exists: true, $ne: [] } } },
    { $unwind: "$hashtags" },
    { $group: { _id: "$hashtags", count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
    { $limit: limit },
  ]);
  return rows.map((r) => ({ tag: r._id, postCount: r.count }));
}

export async function getTrendingPosts(viewerId: string | null, limit = 10): Promise<PublicPost[]> {
  await connectDB();
  const docs = await Post.find({ replyToId: null })
    .select(POST_SELECT)
    .sort({ likeCount: -1, repostCount: -1, createdAt: -1 })
    .limit(limit)
    .lean()
    .exec();
  return hydratePosts(docs as never[], viewerId);
}
