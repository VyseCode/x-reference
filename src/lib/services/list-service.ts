import mongoose from "mongoose";
import { connectDB } from "../db";
import { ChirpList, ListFollower, Post, User } from "../models";
import { badRequest, notFound } from "../errors";
import { hydratePosts, hydrateUsers, POST_SELECT } from "./hydrate";
import { cursorFilterDesc, decodeCursor, encodeCursor, pageMeta } from "../pagination";
import type { PublicUser } from "../serialize";

export interface PublicList {
  id: string;
  name: string;
  description: string;
  memberCount: number;
  members: PublicUser[];
  isPublic: boolean;
  followerCount: number;
  /** True when the requesting viewer follows this list (always false for the owner). */
  followedByMe: boolean;
  /** True when the requesting viewer owns this list. */
  isMine: boolean;
  owner: PublicUser | null;
  createdAt: string;
}

type LeanList = {
  _id: unknown;
  ownerId?: unknown;
  name: string;
  description?: string;
  memberIds?: unknown[];
  memberCount?: number;
  isPublic?: boolean;
  followerCount?: number;
  createdAt?: Date;
};

const LIST_SELECT = "_id ownerId name description memberIds memberCount isPublic followerCount createdAt";

async function toPublic(doc: LeanList, viewerId?: string | null): Promise<PublicList> {
  const memberIds = (doc.memberIds ?? []).map((m) => String(m));
  const ownerId = doc.ownerId ? String(doc.ownerId) : "";
  const [map, followed] = await Promise.all([
    hydrateUsers([...memberIds, ...(ownerId ? [ownerId] : [])]),
    viewerId && ownerId !== viewerId
      ? ListFollower.findOne({ listId: String(doc._id), userId: viewerId }).select("_id").lean().exec()
      : Promise.resolve(null),
  ]);
  const members = memberIds.map((id) => map.get(id)).filter(Boolean) as PublicUser[];
  return {
    id: String(doc._id),
    name: doc.name,
    description: doc.description ?? "",
    memberCount: doc.memberCount ?? members.length,
    members,
    isPublic: doc.isPublic ?? false,
    followerCount: doc.followerCount ?? 0,
    followedByMe: Boolean(followed),
    isMine: Boolean(viewerId) && ownerId === viewerId,
    owner: ownerId ? map.get(ownerId) ?? null : null,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date(0).toISOString(),
  };
}

export async function createList(
  ownerId: string,
  input: { name: string; description?: string; isPublic?: boolean }
): Promise<PublicList> {
  await connectDB();
  const doc = await ChirpList.create({
    ownerId,
    name: input.name,
    description: input.description ?? "",
    isPublic: input.isPublic ?? false,
  });
  return toPublic(doc.toObject() as never, ownerId);
}

export async function getMyLists(ownerId: string): Promise<PublicList[]> {
  await connectDB();
  const docs = await ChirpList.find({ ownerId }).select(LIST_SELECT).sort({ createdAt: -1 }).limit(100).lean().exec();
  const out: PublicList[] = [];
  for (const d of docs) out.push(await toPublic(d as never, ownerId));
  return out;
}

async function getOwnedList(listId: string, ownerId: string) {
  const doc = await ChirpList.findOne({ _id: listId, ownerId }).lean().exec();
  if (!doc) throw notFound("List not found");
  return doc;
}

/**
 * Read access (issue #11): the owner always; any authenticated user when the
 * list is public. Private lists stay owner-only — non-owners get the same
 * 404 as a missing list (ownership hiding).
 */
async function getReadableList(listId: string, viewerId: string) {
  const doc = await ChirpList.findById(listId).lean().exec();
  if (!doc || (String(doc.ownerId) !== viewerId && !doc.isPublic)) throw notFound("List not found");
  return doc;
}

export async function getList(listId: string, viewerId: string): Promise<PublicList> {
  await connectDB();
  const doc = await getReadableList(listId, viewerId);
  return toPublic(doc as never, viewerId);
}

export async function updateList(
  listId: string,
  ownerId: string,
  patch: { name?: string; description?: string; isPublic?: boolean }
): Promise<PublicList> {
  await connectDB();
  await getOwnedList(listId, ownerId);
  const updated = await ChirpList.findOneAndUpdate({ _id: listId, ownerId }, { $set: patch }, { new: true }).lean().exec();
  return toPublic(updated as never, ownerId);
}

export async function deleteList(listId: string, ownerId: string): Promise<void> {
  await connectDB();
  const doc = await ChirpList.findOneAndDelete({ _id: listId, ownerId }).lean().exec();
  if (!doc) throw notFound("List not found");
  await ListFollower.deleteMany({ listId });
}

export async function addMember(listId: string, ownerId: string, userId: string): Promise<PublicList> {
  await connectDB();
  const list = await getOwnedList(listId, ownerId);
  const target = await User.findById(userId).select("_id").lean().exec();
  if (!target) throw notFound("User not found");
  const already = (list.memberIds ?? []).some((m) => String(m) === userId);
  if (!already) {
    await ChirpList.updateOne({ _id: listId }, { $addToSet: { memberIds: new mongoose.Types.ObjectId(userId) }, $inc: { memberCount: 1 } });
  }
  const updated = await ChirpList.findById(listId).lean().exec();
  return toPublic(updated as never, ownerId);
}

export async function removeMember(listId: string, ownerId: string, userId: string): Promise<PublicList> {
  await connectDB();
  const list = await getOwnedList(listId, ownerId);
  const had = (list.memberIds ?? []).some((m) => String(m) === userId);
  if (had) {
    await ChirpList.updateOne(
      { _id: listId },
      { $pull: { memberIds: new mongoose.Types.ObjectId(userId) }, $inc: { memberCount: -1 } }
    );
  }
  const updated = await ChirpList.findById(listId).lean().exec();
  return toPublic(updated as never, ownerId);
}

/**
 * Follow a public list (issue #11). Idempotent via the unique
 * {listId,userId} index; followerCount moves atomically with the row.
 * The owner cannot follow their own list (400); private lists 404 for
 * non-owners (ownership hiding).
 */
export async function followList(listId: string, userId: string): Promise<PublicList> {
  await connectDB();
  const list = await getReadableList(listId, userId);
  if (String(list.ownerId) === userId) throw badRequest("You cannot follow your own list");
  try {
    await ListFollower.create({ listId, userId });
    await ChirpList.updateOne({ _id: listId }, { $inc: { followerCount: 1 } });
  } catch (err) {
    if (!(err && typeof err === "object" && (err as { code?: number }).code === 11000)) throw err;
  }
  const updated = await ChirpList.findById(listId).lean().exec();
  return toPublic(updated as never, userId);
}

export async function unfollowList(listId: string, userId: string): Promise<PublicList> {
  await connectDB();
  await getReadableList(listId, userId);
  const removed = await ListFollower.findOneAndDelete({ listId, userId }).lean().exec();
  if (removed) {
    await ChirpList.updateOne({ _id: listId }, { $inc: { followerCount: -1 } });
  }
  const updated = await ChirpList.findById(listId).lean().exec();
  return toPublic(updated as never, userId);
}

/**
 * Discover public lists (issue #11), most-followed first. Cursor is over
 * (followerCount, createdAt, _id) descending — encoded as the shared
 * {c,i} payload plus the followerCount at the page boundary.
 */
export async function getDiscoverLists(
  viewerId: string,
  cursorRaw: string | undefined,
  limit: number
): Promise<{ lists: PublicList[]; nextCursor: string | null }> {
  await connectDB();
  let filter: Record<string, unknown> = { isPublic: true };
  if (cursorRaw) {
    const decoded = decodeCursor(cursorRaw);
    // The shared cursor payload carries {c: createdAt, i: _id}; followerCount
    // rides along in a `f` field appended by encodeDiscoverCursor below.
    const raw = JSON.parse(Buffer.from(cursorRaw, "base64url").toString("utf8")) as { f?: number };
    const fc = typeof raw.f === "number" ? raw.f : 0;
    filter = {
      isPublic: true,
      $or: [
        { followerCount: { $lt: fc } },
        { followerCount: fc, createdAt: { $lt: new Date(decoded!.c) } },
        { followerCount: fc, createdAt: new Date(decoded!.c), _id: { $lt: decoded!.i } },
      ],
    };
  }
  const docs = await ChirpList.find(filter)
    .select(LIST_SELECT)
    .sort({ followerCount: -1, createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean()
    .exec();
  let nextCursor: string | null = null;
  let page = docs;
  if (docs.length > limit) {
    page = docs.slice(0, limit);
    const last = page[page.length - 1];
    nextCursor = encodeDiscoverCursor(last);
  }
  const lists: PublicList[] = [];
  for (const d of page) lists.push(await toPublic(d as never, viewerId));
  return { lists, nextCursor };
}

function encodeDiscoverCursor(doc: { followerCount?: number; createdAt?: Date; _id: unknown }): string {
  const base = JSON.parse(Buffer.from(encodeCursor(doc.createdAt ?? new Date(0), String(doc._id)), "base64url").toString("utf8")) as Record<string, unknown>;
  base.f = doc.followerCount ?? 0;
  return Buffer.from(JSON.stringify(base), "utf8").toString("base64url");
}

export async function getListPosts(
  listId: string,
  viewerId: string,
  cursorRaw: string | undefined,
  limit: number
): Promise<{ posts: Awaited<ReturnType<typeof hydratePosts>>; nextCursor: string | null }> {
  await connectDB();
  const list = await getReadableList(listId, viewerId);
  const memberIds = (list.memberIds ?? []).map((m) => new mongoose.Types.ObjectId(String(m)));
  if (memberIds.length === 0) return { posts: [], nextCursor: null };
  const cursor = decodeCursor(cursorRaw ?? null);
  const filter: Record<string, unknown> = { authorId: { $in: memberIds }, replyToId: null, ...cursorFilterDesc(cursor) };
  const docs = await Post.find(filter).select(POST_SELECT).sort({ createdAt: -1, _id: -1 }).limit(limit + 1).lean().exec();
  const { items, nextCursor } = pageMeta(docs as never[], limit);
  const posts = await hydratePosts(items as never[], viewerId);
  return { posts, nextCursor };
}
