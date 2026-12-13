import { connectDB } from "../db";
import { Notification } from "../models";
import { notFound } from "../errors";
import { hydratePosts, hydrateUsers, POST_SELECT } from "./hydrate";
import { Post } from "../models";
import { cursorFilterDesc, decodeCursor, pageMeta } from "../pagination";

export interface PublicNotification {
  id: string;
  type: string;
  actor: { id: string; username: string; displayName: string; avatarColor: string; verified: boolean } | null;
  post: { id: string; content: string } | null;
  read: boolean;
  createdAt: string;
}

export async function listNotifications(
  userId: string,
  cursorRaw: string | undefined,
  limit: number
): Promise<{ notifications: PublicNotification[]; nextCursor: string | null; unreadCount: number }> {
  await connectDB();
  const cursor = decodeCursor(cursorRaw ?? null);
  const filter: Record<string, unknown> = { recipientId: userId, ...cursorFilterDesc(cursor) };
  const docs = await Notification.find(filter)
    .select("_id actorId type postId read createdAt")
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean()
    .exec();
  const { items, nextCursor } = pageMeta(docs as unknown as { _id: unknown; createdAt: Date; actorId: unknown; postId?: unknown; type: string; read: boolean }[], limit);
  const unreadCount = await Notification.countDocuments({ recipientId: userId, read: false });

  const actorMap = await hydrateUsers(items.map((n) => String(n.actorId)));
  const postIds = items.map((n) => (n.postId ? String(n.postId) : "")).filter(Boolean);
  let postMap = new Map<string, { id: string; content: string }>();
  if (postIds.length > 0) {
    const postDocs = await Post.find({ _id: { $in: postIds } }).select(POST_SELECT).lean().exec();
    const hydrated = await hydratePosts(postDocs as never[], userId);
    postMap = new Map(hydrated.map((p) => [p.id, { id: p.id, content: p.content }]));
  }

  const notifications: PublicNotification[] = items.map((n) => {
    const actor = actorMap.get(String(n.actorId));
    return {
      id: String(n._id),
      type: n.type,
      actor: actor
        ? { id: actor.id, username: actor.username, displayName: actor.displayName, avatarColor: actor.avatarColor, verified: actor.verified }
        : null,
      post: n.postId ? (postMap.get(String(n.postId)) ?? null) : null,
      read: n.read,
      createdAt: n.createdAt ? new Date(n.createdAt).toISOString() : new Date(0).toISOString(),
    };
  });
  return { notifications, nextCursor, unreadCount };
}

export async function markRead(userId: string, notificationId: string): Promise<void> {
  await connectDB();
  const updated = await Notification.findOneAndUpdate(
    { _id: notificationId, recipientId: userId },
    { $set: { read: true } },
    { new: true }
  ).lean().exec();
  if (!updated) throw notFound("Notification not found");
}

export async function markAllRead(userId: string): Promise<{ updated: number }> {
  await connectDB();
  const res = await Notification.updateMany({ recipientId: userId, read: false }, { $set: { read: true } });
  return { updated: res.modifiedCount };
}

export async function unreadCount(userId: string): Promise<number> {
  await connectDB();
  return Notification.countDocuments({ recipientId: userId, read: false });
}
