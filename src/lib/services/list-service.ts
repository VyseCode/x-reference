import mongoose from "mongoose";
import { connectDB } from "../db";
import { ChirpList, Post, User } from "../models";
import { notFound } from "../errors";
import { hydratePosts, hydrateUsers, POST_SELECT } from "./hydrate";
import { cursorFilterDesc, decodeCursor, pageMeta } from "../pagination";
import type { PublicUser } from "../serialize";

export interface PublicList {
  id: string;
  name: string;
  description: string;
  memberCount: number;
  members: PublicUser[];
  createdAt: string;
}

async function toPublic(doc: { _id: unknown; name: string; description?: string; memberIds?: unknown[]; memberCount?: number; createdAt?: Date }): Promise<PublicList> {
  const memberIds = (doc.memberIds ?? []).map((m) => String(m));
  const map = await hydrateUsers(memberIds);
  const members = memberIds.map((id) => map.get(id)).filter(Boolean) as PublicUser[];
  return {
    id: String(doc._id),
    name: doc.name,
    description: doc.description ?? "",
    memberCount: doc.memberCount ?? members.length,
    members,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date(0).toISOString(),
  };
}

export async function createList(ownerId: string, input: { name: string; description?: string }): Promise<PublicList> {
  await connectDB();
  const doc = await ChirpList.create({ ownerId, name: input.name, description: input.description ?? "" });
  return toPublic(doc.toObject() as never);
}

export async function getMyLists(ownerId: string): Promise<PublicList[]> {
  await connectDB();
  const docs = await ChirpList.find({ ownerId }).select("_id name description memberIds memberCount createdAt").sort({ createdAt: -1 }).limit(100).lean().exec();
  const out: PublicList[] = [];
  for (const d of docs) out.push(await toPublic(d as never));
  return out;
}

async function getOwnedList(listId: string, ownerId: string) {
  const doc = await ChirpList.findOne({ _id: listId, ownerId }).lean().exec();
  if (!doc) throw notFound("List not found");
  return doc;
}

export async function getList(listId: string, ownerId: string): Promise<PublicList> {
  await connectDB();
  const doc = await getOwnedList(listId, ownerId);
  return toPublic(doc as never);
}

export async function updateList(listId: string, ownerId: string, patch: { name?: string; description?: string }): Promise<PublicList> {
  await connectDB();
  await getOwnedList(listId, ownerId);
  const updated = await ChirpList.findOneAndUpdate({ _id: listId, ownerId }, { $set: patch }, { new: true }).lean().exec();
  return toPublic(updated as never);
}

export async function deleteList(listId: string, ownerId: string): Promise<void> {
  await connectDB();
  const doc = await ChirpList.findOneAndDelete({ _id: listId, ownerId }).lean().exec();
  if (!doc) throw notFound("List not found");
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
  return toPublic(updated as never);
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
  return toPublic(updated as never);
}

export async function getListPosts(
  listId: string,
  ownerId: string,
  viewerId: string,
  cursorRaw: string | undefined,
  limit: number
): Promise<{ posts: Awaited<ReturnType<typeof hydratePosts>>; nextCursor: string | null }> {
  await connectDB();
  const list = await getOwnedList(listId, ownerId);
  const memberIds = (list.memberIds ?? []).map((m) => new mongoose.Types.ObjectId(String(m)));
  if (memberIds.length === 0) return { posts: [], nextCursor: null };
  const cursor = decodeCursor(cursorRaw ?? null);
  const filter: Record<string, unknown> = { authorId: { $in: memberIds }, replyToId: null, ...cursorFilterDesc(cursor) };
  const docs = await Post.find(filter).select(POST_SELECT).sort({ createdAt: -1, _id: -1 }).limit(limit + 1).lean().exec();
  const { items, nextCursor } = pageMeta(docs as never[], limit);
  const posts = await hydratePosts(items as never[], viewerId);
  return { posts, nextCursor };
}
