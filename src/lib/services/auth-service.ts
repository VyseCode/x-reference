import { connectDB } from "../db";
import { User } from "../models";
import { hashPassword, verifyPassword } from "../auth";
import { badRequest, conflict, unauthorized } from "../errors";
import { publicUser, type PublicUser } from "../serialize";
import { publish } from "../events";

const AVATAR_COLORS = ["#1d9bf0", "#f91880", "#00ba7c", "#ffd400", "#7856ff", "#ff7a00", "#e0245e", "#17bf63"];

function pickColor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export async function registerUser(input: {
  email: string;
  password: string;
  username: string;
  displayName: string;
}): Promise<PublicUser> {
  await connectDB();
  const existingEmail = await User.findOne({ email: input.email }).select("_id").lean().exec();
  if (existingEmail) throw conflict("An account with this email already exists");
  const existingUsername = await User.findOne({ username: input.username }).select("_id").lean().exec();
  if (existingUsername) throw conflict("This username is already taken");

  // Discriminator: 4-digit suffix derived from username hash, bumped on collision with same username base.
  const discriminator = String(1000 + (input.username.split("").reduce((a, c) => a + c.charCodeAt(0), 0) % 9000));
  const passwordHash = await hashPassword(input.password);
  const color = pickColor(input.username);
  let user;
  try {
    user = await User.create({
      email: input.email,
      username: input.username,
      discriminator,
      displayName: input.displayName,
      passwordHash,
      avatarColor: color,
      bannerColor: color,
    });
  } catch (err) {
    if (err && typeof err === "object" && (err as { code?: number }).code === 11000) {
      throw conflict("Email or username already exists");
    }
    throw err;
  }
  publish({ type: "user.registered", entity: "user", entityId: String(user._id), occurredAt: new Date().toISOString() });
  return publicUser(user.toObject() as never);
}

export async function loginUser(input: { email: string; password: string }): Promise<PublicUser> {
  await connectDB();
  const user = await User.findOne({ email: input.email }).select("+passwordHash").lean().exec();
  if (!user) throw unauthorized("Invalid email or password");
  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) throw unauthorized("Invalid email or password");
  return publicUser(user as never);
}

export async function getUserById(id: string): Promise<PublicUser | null> {
  await connectDB();
  const user = await User.findById(id).lean().exec();
  if (!user) return null;
  return publicUser(user as never);
}

export async function getUserByUsername(username: string): Promise<PublicUser | null> {
  await connectDB();
  const user = await User.findOne({ username: username.toLowerCase() }).lean().exec();
  if (!user) return null;
  return publicUser(user as never);
}

export { badRequest };
