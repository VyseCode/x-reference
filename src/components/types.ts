export interface ChirpUser {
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

export interface ChirpPollOption {
  label: string;
  votes: number;
  percent: number;
}

export interface ChirpPoll {
  options: ChirpPollOption[];
  endsAt: string;
  expired: boolean;
  totalVotes: number;
  myVote: number | null;
}

export interface ChirpPost {
  id: string;
  content: string;
  author: ChirpUser;
  replyToId: string | null;
  quotePost: ChirpPost | null;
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
  poll: ChirpPoll | null;
  createdAt: string;
}

export interface ChirpNotification {
  id: string;
  type: string;
  actor: { id: string; username: string; displayName: string; avatarColor: string; verified: boolean } | null;
  post: { id: string; content: string } | null;
  read: boolean;
  createdAt: string;
}

export interface ChirpList {
  id: string;
  name: string;
  description: string;
  memberCount: number;
  members: ChirpUser[];
  createdAt: string;
}

export type View =
  | { kind: "home" }
  | { kind: "explore" }
  | { kind: "notifications" }
  | { kind: "bookmarks" }
  | { kind: "lists" }
  | { kind: "listDetail"; listId: string }
  | { kind: "profile"; username: string }
  | { kind: "thread"; postId: string }
  | { kind: "search"; q: string }
  | { kind: "settings" };
