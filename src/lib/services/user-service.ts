import { connectDB } from "../db";
import { Follow, Notification, User } from "../models";
import { badRequest, notFound } from "../errors";
import { publicUser, type PublicUser } from "../serialize";
import { publish } from "../events";
import { hydrateUsers } from "./hydrate";

export async function updateProfile(userId: string, patch: Record<string, unknown>): Promise<PublicUser> {
  await connectDB();
  const updated = await User.findOneAndUpdate({ _id: userId }, { $set: patch }, { new: true }).lean().exec();
  if (!updated) throw notFound("User not found");
  return publicUser(updated as never);
}

export async function toggleFollow(targetUsername: string, followerId: string): Promise<{ following: boolean; followerCount: number; followingCount: number }> {
  await connectDB();
  const target = await User.findOne({ username: targetUsername.toLowerCase() }).select("_id followerCount").lean().exec();
  if (!target) throw notFound("User not found");
  const targetId = String(target._id);
  if (targetId === followerId) throw badRequest("You cannot follow yourself");

  const existing = await Follow.findOne({ followerId, followingId: targetId }).select("_id").lean().exec();
  if (existing) {
    await Follow.deleteOne({ _id: existing._id });
    await Promise.all([
      User.updateOne({ _id: targetId }, { $inc: { followerCount: -1 } }),
      User.updateOne({ _id: followerId }, { $inc: { followingCount: -1 } }),
    ]);
    const [t, me] = await Promise.all([
      User.findById(targetId).select("followerCount").lean().exec(),
      User.findById(followerId).select("followingCount").lean().exec(),
    ]);
    return { following: false, followerCount: Math.max(0, t?.followerCount ?? 0), followingCount: Math.max(0, me?.followingCount ?? 0) };
  }

  try {
    await Follow.create({ followerId, followingId: targetId });
  } catch (err) {
    if (err && typeof err === "object" && (err as { code?: number }).code === 11000) {
      const t = await User.findById(targetId).select("followerCount").lean().exec();
      const me = await User.findById(followerId).select("followingCount").lean().exec();
      return { following: true, followerCount: t?.followerCount ?? 0, followingCount: me?.followingCount ?? 0 };
    }
    throw err;
  }
  await Promise.all([
    User.updateOne({ _id: targetId }, { $inc: { followerCount: 1 } }),
    User.updateOne({ _id: followerId }, { $inc: { followingCount: 1 } }),
  ]);
  const recipient = await User.findById(targetId).select("notifyFollows").lean().exec();
  if (recipient?.notifyFollows !== false) {
    await Notification.create({ recipientId: targetId, actorId: followerId, type: "follow", postId: null });
  }
  publish({ type: "user.followed", entity: "user", entityId: targetId, actorId: followerId, occurredAt: new Date().toISOString() });
  const [t, me] = await Promise.all([
    User.findById(targetId).select("followerCount").lean().exec(),
    User.findById(followerId).select("followingCount").lean().exec(),
  ]);
  return { following: true, followerCount: t?.followerCount ?? 0, followingCount: me?.followingCount ?? 0 };
}

export async function setFollowing(targetUsername: string, followerId: string, want: boolean): Promise<{ following: boolean; followerCount: number; followingCount: number }> {
  await connectDB();
  const target = await User.findOne({ username: targetUsername.toLowerCase() }).select("_id").lean().exec();
  if (!target) throw notFound("User not found");
  const targetId = String(target._id);
  if (targetId === followerId) throw badRequest("You cannot follow yourself");
  const existing = await Follow.findOne({ followerId, followingId: targetId }).select("_id").lean().exec();
  if (want && !existing) {
    try {
      await Follow.create({ followerId, followingId: targetId });
      await Promise.all([
        User.updateOne({ _id: targetId }, { $inc: { followerCount: 1 } }),
        User.updateOne({ _id: followerId }, { $inc: { followingCount: 1 } }),
      ]);
      const recipient = await User.findById(targetId).select("notifyFollows").lean().exec();
      if (recipient?.notifyFollows !== false) {
        await Notification.create({ recipientId: targetId, actorId: followerId, type: "follow", postId: null });
      }
    } catch (err) {
      if (!(err && typeof err === "object" && (err as { code?: number }).code === 11000)) throw err;
    }
  } else if (!want && existing) {
    await Follow.deleteOne({ _id: existing._id });
    await Promise.all([
      User.updateOne({ _id: targetId }, { $inc: { followerCount: -1 } }),
      User.updateOne({ _id: followerId }, { $inc: { followingCount: -1 } }),
    ]);
  }
  const [t, me] = await Promise.all([
    User.findById(targetId).select("followerCount").lean().exec(),
    User.findById(followerId).select("followingCount").lean().exec(),
  ]);
  return { following: want, followerCount: Math.max(0, t?.followerCount ?? 0), followingCount: Math.max(0, me?.followingCount ?? 0) };
}

export async function isFollowing(followerId: string | null, targetId: string): Promise<boolean> {
  if (!followerId) return false;
  await connectDB();
  const doc = await Follow.findOne({ followerId, followingId: targetId }).select("_id").lean().exec();
  return Boolean(doc);
}

export async function getSuggestedUsers(viewerId: string, limit = 5): Promise<PublicUser[]> {
  await connectDB();
  const follows = await Follow.find({ followerId: viewerId }).select("followingId").lean().exec();
  const followedIds = new Set(follows.map((f) => String(f.followingId)));
  followedIds.add(viewerId);
  const docs = await User.find({ _id: { $nin: [...followedIds] } })
    .select("_id username discriminator displayName bio location website avatarColor bannerColor verified followerCount followingCount postCount density notifyLikes notifyReposts notifyFollows notifyReplies createdAt")
    .sort({ followerCount: -1, createdAt: 1 })
    .limit(limit)
    .lean()
    .exec();
  return docs.map((d) => publicUser(d as never));
}

export async function getFollowers(username: string, limit = 50): Promise<PublicUser[]> {
  await connectDB();
  const owner = await User.findOne({ username: username.toLowerCase() }).select("_id").lean().exec();
  if (!owner) throw notFound("User not found");
  const docs = await Follow.find({ followingId: owner._id }).select("followerId").sort({ createdAt: -1 }).limit(limit).lean().exec();
  const map = await hydrateUsers(docs.map((d) => String(d.followerId)));
  return docs.map((d) => map.get(String(d.followerId))).filter(Boolean) as PublicUser[];
}

export async function getFollowing(username: string, limit = 50): Promise<PublicUser[]> {
  await connectDB();
  const owner = await User.findOne({ username: username.toLowerCase() }).select("_id").lean().exec();
  if (!owner) throw notFound("User not found");
  const docs = await Follow.find({ followerId: owner._id }).select("followingId").sort({ createdAt: -1 }).limit(limit).lean().exec();
  const map = await hydrateUsers(docs.map((d) => String(d.followingId)));
  return docs.map((d) => map.get(String(d.followingId))).filter(Boolean) as PublicUser[];
}
