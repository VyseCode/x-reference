import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const AVATAR_COLORS = ["#1d9bf0", "#f91880", "#00ba7c", "#ffd400", "#7856ff", "#ff7a00", "#e0245e", "#17bf63"];

const userSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    discriminator: { type: String, required: true, default: "0001" },
    displayName: { type: String, required: true, trim: true, maxlength: 50 },
    passwordHash: { type: String, required: true, select: false },
    bio: { type: String, default: "", trim: true, maxlength: 160 },
    location: { type: String, default: "", trim: true, maxlength: 30 },
    website: { type: String, default: "", trim: true, maxlength: 100 },
    avatarColor: { type: String, default: "#1d9bf0", enum: AVATAR_COLORS },
    bannerColor: { type: String, default: "#1d9bf0", enum: AVATAR_COLORS },
    verified: { type: Boolean, default: false },
    followerCount: { type: Number, default: 0, min: 0 },
    followingCount: { type: Number, default: 0, min: 0 },
    postCount: { type: Number, default: 0, min: 0 },
    density: { type: String, enum: ["default", "comfortable", "compact"], default: "default" },
    notifyLikes: { type: Boolean, default: true },
    notifyReposts: { type: Boolean, default: true },
    notifyFollows: { type: Boolean, default: true },
    notifyReplies: { type: Boolean, default: true },
  },
  { timestamps: true, strict: true }
);
userSchema.index({ displayName: "text", username: "text", bio: "text" });

const postSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    content: { type: String, required: true, trim: true, maxlength: 280 },
    replyToId: { type: Schema.Types.ObjectId, ref: "Post", default: null, index: true },
    quotePostId: { type: Schema.Types.ObjectId, ref: "Post", default: null },
    hashtags: { type: [String], default: [] },
    mentions: { type: [String], default: [] },
    mediaKind: { type: String, enum: ["none", "gradient"], default: "none" },
    mediaHue: { type: Number, default: 200, min: 0, max: 360 },
    replyCount: { type: Number, default: 0, min: 0 },
    likeCount: { type: Number, default: 0, min: 0 },
    repostCount: { type: Number, default: 0, min: 0 },
    viewCount: { type: Number, default: 0, min: 0 },
    // Polls (issue #1): top-level posts only. `options` are labels; vote
    // counts live in PollVote rows (auditable, one vote per user) and are
    // aggregated in hydratePosts — never denormalized onto the post.
    poll: {
      type: new Schema(
        {
          options: { type: [String], default: [] },
          endsAt: { type: Date, required: true },
        },
        { _id: false }
      ),
      default: null,
    },
  },
  { timestamps: true, strict: true }
);
postSchema.index({ createdAt: -1, _id: -1 });
postSchema.index({ authorId: 1, createdAt: -1, _id: -1 });
postSchema.index({ replyToId: 1, createdAt: 1, _id: 1 });
postSchema.index({ content: "text" });

const likeSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    postId: { type: Schema.Types.ObjectId, ref: "Post", required: true },
  },
  { timestamps: true, strict: true }
);
likeSchema.index({ userId: 1, postId: 1 }, { unique: true });
likeSchema.index({ postId: 1, createdAt: -1 });

const repostSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    postId: { type: Schema.Types.ObjectId, ref: "Post", required: true },
  },
  { timestamps: true, strict: true }
);
repostSchema.index({ userId: 1, postId: 1 }, { unique: true });
repostSchema.index({ userId: 1, createdAt: -1, _id: -1 });

const bookmarkSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    postId: { type: Schema.Types.ObjectId, ref: "Post", required: true },
  },
  { timestamps: true, strict: true }
);
bookmarkSchema.index({ userId: 1, postId: 1 }, { unique: true });
bookmarkSchema.index({ userId: 1, createdAt: -1, _id: -1 });

const followSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    followerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    followingId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, strict: true }
);
followSchema.index({ followerId: 1, followingId: 1 }, { unique: true });
followSchema.index({ followingId: 1, createdAt: -1 });
followSchema.index({ followerId: 1, createdAt: -1 });

const notificationSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    recipientId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: ["like", "repost", "follow", "reply", "mention", "quote"], required: true },
    postId: { type: Schema.Types.ObjectId, ref: "Post", default: null },
    read: { type: Boolean, default: false },
  },
  { timestamps: true, strict: true }
);
notificationSchema.index({ recipientId: 1, createdAt: -1, _id: -1 });
notificationSchema.index({ recipientId: 1, read: 1 });

const listSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true, maxlength: 25 },
    description: { type: String, default: "", trim: true, maxlength: 100 },
    memberIds: { type: [{ type: Schema.Types.ObjectId, ref: "User" }], default: [] },
    memberCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, strict: true }
);
listSchema.index({ ownerId: 1, createdAt: -1 });

const pollVoteSchema = new Schema(
  {
    seedKey: { type: String, unique: true, sparse: true },
    postId: { type: Schema.Types.ObjectId, ref: "Post", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    optionIndex: { type: Number, required: true, min: 0, max: 3 },
  },
  { timestamps: true, strict: true }
);
pollVoteSchema.index({ postId: 1, userId: 1 }, { unique: true });
pollVoteSchema.index({ postId: 1, optionIndex: 1 });

export type UserDoc = InferSchemaType<typeof userSchema>;
export type PostDoc = InferSchemaType<typeof postSchema>;
export type LikeDoc = InferSchemaType<typeof likeSchema>;
export type RepostDoc = InferSchemaType<typeof repostSchema>;
export type BookmarkDoc = InferSchemaType<typeof bookmarkSchema>;
export type FollowDoc = InferSchemaType<typeof followSchema>;
export type NotificationDoc = InferSchemaType<typeof notificationSchema>;
export type ListDoc = InferSchemaType<typeof listSchema>;
export type PollVoteDoc = InferSchemaType<typeof pollVoteSchema>;

export const User: Model<UserDoc> = (mongoose.models.User as Model<UserDoc>) ?? mongoose.model<UserDoc>("User", userSchema);
export const Post: Model<PostDoc> = (mongoose.models.Post as Model<PostDoc>) ?? mongoose.model<PostDoc>("Post", postSchema);
export const Like: Model<LikeDoc> = (mongoose.models.Like as Model<LikeDoc>) ?? mongoose.model<LikeDoc>("Like", likeSchema);
export const Repost: Model<RepostDoc> = (mongoose.models.Repost as Model<RepostDoc>) ?? mongoose.model<RepostDoc>("Repost", repostSchema);
export const Bookmark: Model<BookmarkDoc> = (mongoose.models.Bookmark as Model<BookmarkDoc>) ?? mongoose.model<BookmarkDoc>("Bookmark", bookmarkSchema);
export const Follow: Model<FollowDoc> = (mongoose.models.Follow as Model<FollowDoc>) ?? mongoose.model<FollowDoc>("Follow", followSchema);
export const Notification: Model<NotificationDoc> =
  (mongoose.models.Notification as Model<NotificationDoc>) ?? mongoose.model<NotificationDoc>("Notification", notificationSchema);
export const ChirpList: Model<ListDoc> = (mongoose.models.ChirpList as Model<ListDoc>) ?? mongoose.model<ListDoc>("ChirpList", listSchema);
export const PollVote: Model<PollVoteDoc> = (mongoose.models.PollVote as Model<PollVoteDoc>) ?? mongoose.model<PollVoteDoc>("PollVote", pollVoteSchema);

export { AVATAR_COLORS };
