import { z } from "zod";
import { AVATAR_COLORS } from "./models";

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const registerSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(8).max(72),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9_]{3,20}$/, "Username must be 3-20 chars: letters, numbers, underscore"),
    displayName: z.string().trim().min(1).max(50),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(1).max(72),
  })
  .strict();

export const POLL_DURATIONS = {
  "5m": 5 * 60_000,
  "1h": 60 * 60_000,
  "6h": 6 * 60 * 60_000,
  "1d": 24 * 60 * 60_000,
  "1w": 7 * 24 * 60 * 60_000,
} as const;
export type PollDurationKey = keyof typeof POLL_DURATIONS;

export const pollInputSchema = z
  .object({
    options: z
      .array(z.string().trim().min(1).max(25))
      .min(2, "A poll needs at least 2 options")
      .max(4, "A poll allows at most 4 options"),
    duration: z.enum(["5m", "1h", "6h", "1d", "1w"]),
  })
  .strict()
  .refine((v) => new Set(v.options.map((o) => o.toLowerCase())).size === v.options.length, {
    message: "Poll options must be unique",
    path: ["options"],
  });

export const createPostSchema = z
  .object({
    content: z.string().trim().min(1).max(280),
    replyToId: objectId.optional(),
    quotePostId: objectId.optional(),
    mediaKind: z.enum(["none", "gradient"]).optional(),
    mediaHue: z.number().int().min(0).max(360).optional(),
    poll: pollInputSchema.optional(),
    clientMutationId: z.string().max(64).optional(),
  })
  .strict()
  .refine((v) => !(v.replyToId && v.quotePostId), { message: "A post cannot be both a reply and a quote" })
  .refine((v) => !(v.poll && (v.replyToId || v.quotePostId)), { message: "Polls are only allowed on top-level posts" });

export const pollVoteSchema = z.object({ optionIndex: z.number().int().min(0).max(3) }).strict();

export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(1).max(50).optional(),
    bio: z.string().trim().max(160).optional(),
    location: z.string().trim().max(30).optional(),
    website: z.string().trim().max(100).optional(),
    avatarColor: z.enum(AVATAR_COLORS as unknown as [string, ...string[]]).optional(),
    bannerColor: z.enum(AVATAR_COLORS as unknown as [string, ...string[]]).optional(),
    density: z.enum(["default", "comfortable", "compact"]).optional(),
    notifyLikes: z.boolean().optional(),
    notifyReposts: z.boolean().optional(),
    notifyFollows: z.boolean().optional(),
    notifyReplies: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

export const feedQuerySchema = z.object({
  tab: z.enum(["foryou", "following"]).default("foryou"),
  cursor: z.string().max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const searchQuerySchema = z.object({
  q: z.string().trim().min(2).max(100),
  type: z.enum(["all", "people", "posts"]).default("all"),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const listQuerySchema = z.object({
  cursor: z.string().max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const createListSchema = z
  .object({
    name: z.string().trim().min(1).max(25),
    description: z.string().trim().max(100).optional(),
  })
  .strict();

export const updateListSchema = z
  .object({
    name: z.string().trim().min(1).max(25).optional(),
    description: z.string().trim().max(100).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "At least one field is required" });

export const addMemberSchema = z.object({ userId: objectId }).strict();

export const markReadSchema = z.object({ notificationId: objectId }).strict();

export const profileTabSchema = z.enum(["posts", "replies", "media", "likes"]).default("posts");
