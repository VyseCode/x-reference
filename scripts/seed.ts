import { loadEnvLocal } from "../src/lib/load-env";
loadEnvLocal();
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { connectDB, dbName } from "../src/lib/db";
import { Bookmark, ChirpList, Follow, Like, Notification, PollVote, Post, Repost, User } from "../src/lib/models";
import { extractHashtags, extractMentions } from "../src/lib/search";

// Deterministic PRNG (mulberry32, seed 42)
function mulberry32(seed: number) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(42);

const DEMO_PASSWORD = "Demo1234!";

interface SeedUser {
  seedKey: string;
  username: string;
  displayName: string;
  bio: string;
  location: string;
  website: string;
  avatarColor: string;
  bannerColor: string;
  verified: boolean;
}

const USERS: SeedUser[] = [
  { seedKey: "user-maya", username: "maya_builds", displayName: "Maya Chen", bio: "Product designer @Northwind. Coffee first, pixels second. Building calm software.", location: "Portland, OR", website: "mayachen.design", avatarColor: "#1d9bf0", bannerColor: "#7856ff", verified: true },
  { seedKey: "user-dev", username: "devpatel", displayName: "Dev Patel", bio: "Backend engineer. Distributed systems, queues, and strong coffee. Opinions are my own.", location: "Austin, TX", website: "devpatel.dev", avatarColor: "#00ba7c", bannerColor: "#1d9bf0", verified: false },
  { seedKey: "user-sofia", username: "sofia_reyes", displayName: "Sofia Reyes", bio: "Illustrator & muralist. Drawing cities that don't exist yet. Commissions open.", location: "Lisbon, PT", website: "sofiareyes.art", avatarColor: "#f91880", bannerColor: "#f91880", verified: true },
  { seedKey: "user-marcus", username: "marcuswrites", displayName: "Marcus Webb", bio: "Tech journalist covering startups and the open web. Tips welcome.", location: "Chicago, IL", website: "marcuswebb.news", avatarColor: "#ff7a00", bannerColor: "#ff7a00", verified: true },
  { seedKey: "user-priya", username: "priya_data", displayName: "Priya Nair", bio: "Data scientist. Charts, causal inference, and honest uncertainty.", location: "Toronto, CA", website: "priyanair.ca", avatarColor: "#7856ff", bannerColor: "#7856ff", verified: false },
  { seedKey: "user-tom", username: "tom_hikes", displayName: "Tom Alvarez", bio: "Trail runner. 14ers, ultramarathons, and terrible puns.", location: "Denver, CO", website: "", avatarColor: "#17bf63", bannerColor: "#17bf63", verified: false },
  { seedKey: "user-aisha", username: "aisha_codes", displayName: "Aisha Bello", bio: "Frontend dev & accessibility advocate. Ship inclusive products.", location: "London, UK", website: "aishabello.dev", avatarColor: "#e0245e", bannerColor: "#e0245e", verified: false },
  { seedKey: "user-kenji", username: "kenji_eats", displayName: "Kenji Tanaka", bio: "Home cook. Ramen obsessive. Posting one bowl at a time.", location: "Kyoto, JP", website: "", avatarColor: "#ffd400", bannerColor: "#ffd400", verified: false },
  { seedKey: "user-lena", username: "lena_photos", displayName: "Lena Fischer", bio: "Landscape photographer. Chasing golden hour on every continent.", location: "Innsbruck, AT", website: "lenafischer.photo", avatarColor: "#1d9bf0", bannerColor: "#00ba7c", verified: true },
  { seedKey: "user-omar", username: "omar_films", displayName: "Omar Haddad", bio: "Documentary filmmaker. Stories from the margins, shot on 16mm.", location: "Amman, JO", website: "omarhaddad.film", avatarColor: "#ff7a00", bannerColor: "#7856ff", verified: false },
  { seedKey: "user-grace", username: "grace_learns", displayName: "Grace Liu", bio: "Teacher & lifelong learner. Math puzzles every Friday.", location: "Singapore, SG", website: "", avatarColor: "#00ba7c", bannerColor: "#f91880", verified: false },
  { seedKey: "user-diego", username: "diego_synth", displayName: "Diego Fuentes", bio: "Synthwave producer. Analog gear, digital dreams.", location: "Mexico City, MX", website: "diegofuentes.music", avatarColor: "#7856ff", bannerColor: "#1d9bf0", verified: false },
  { seedKey: "user-zoe", username: "zoe_astro", displayName: "Zoe Laurent", bio: "Astrophysicist. Exoplanets and public lectures. She/her.", location: "Paris, FR", website: "zoelaurent.space", avatarColor: "#f91880", bannerColor: "#ffd400", verified: true },
  { seedKey: "user-sam", username: "sam_builds", displayName: "Sam Okafor", bio: "Indie hacker. Building in public, one changelog at a time.", location: "Lagos, NG", website: "samokafor.build", avatarColor: "#17bf63", bannerColor: "#17bf63", verified: false },
  { seedKey: "user-ivy", username: "ivy_gardens", displayName: "Ivy Nakamura", bio: "Urban gardener. 200sqft balcony, 40 tomato varieties.", location: "Seattle, WA", website: "", avatarColor: "#00ba7c", bannerColor: "#00ba7c", verified: false },
  { seedKey: "user-noah", username: "noah_reads", displayName: "Noah Bergström", bio: "Book reviewer. Sci-fi, history, and the occasional poem.", location: "Stockholm, SE", website: "noahreads.blog", avatarColor: "#1d9bf0", bannerColor: "#1d9bf0", verified: false },
];

const TOP_LEVEL_POSTS: { author: string; content: string; hoursAgo: number; media?: boolean }[] = [
  { author: "maya_builds", content: "Hot take: the best design systems are boring on purpose. Consistency is a feature, not a lack of imagination. #design #ux", hoursAgo: 2 },
  { author: "devpatel", content: "We cut our p95 latency from 800ms to 90ms by deleting a cache. Sometimes the fastest code is the code you remove. Thread below. #engineering", hoursAgo: 4 },
  { author: "sofia_reyes", content: "Finished this mural after 3 weeks of dawn shifts. Lisbon, you have my whole heart. Full timelapse soon. #art #lisbon", hoursAgo: 6, media: true },
  { author: "marcuswrites", content: "BREAKING: Northwind announces free tier for open-source projects. This is the move every devtools company should copy. #startups", hoursAgo: 8 },
  { author: "priya_data", content: "Unpopular opinion: most A/B tests are underpowered and everyone knows it. Power analysis before launch, not after. #datascience", hoursAgo: 10 },
  { author: "tom_hikes", content: "Summit sunrise at 14,202ft. Worth every step of the 3am alarm. Who's joining next weekend? #hiking #colorado", hoursAgo: 12, media: true },
  { author: "aisha_codes", content: "Accessibility checklist that actually ships: keyboard paths, focus rings, contrast, reduced motion. Everything else is decoration. #a11y #webdev", hoursAgo: 14 },
  { author: "kenji_eats", content: "18-hour tonkotsu. The broth finally emulsified properly. Recipe in replies for everyone who asked. #ramen #homecooking", hoursAgo: 18, media: true },
  { author: "lena_photos", content: "Waited 4 hours in -12°C for this light over the Dolomites. Some frames cost you. #photography #dolomites", hoursAgo: 22, media: true },
  { author: "omar_films", content: "Day 1 of principal photography. 16mm, real people, no script. This story deserves patience. #film #documentary", hoursAgo: 26 },
  { author: "grace_learns", content: "Friday puzzle: A farmer has 17 sheep. All but 9 run away. How many are left? Wrong answers only in the replies. #mathpuzzle", hoursAgo: 30 },
  { author: "diego_synth", content: "New track built entirely from a broken Juno-106 and field recordings from CDMX metro. Out Friday. #synthwave #music", hoursAgo: 34, media: true },
  { author: "zoe_astro", content: "We just confirmed a rocky exoplanet in the habitable zone of a nearby red dwarf. Paper lands tomorrow. Science is so back. #astronomy #space", hoursAgo: 38 },
  { author: "sam_builds", content: "Changelog v2.4: offline mode, keyboard shortcuts everywhere, and a 40% smaller bundle. Building in public continues. #buildinpublic", hoursAgo: 44 },
  { author: "ivy_gardens", content: "Balcony harvest update: 40 tomato varieties, 3 survived the heatwave. The survivors are legends now. #gardening #urbanfarming", hoursAgo: 50, media: true },
  { author: "noah_reads", content: "Just finished 'The Left Hand of Darkness' for the third time. Still the most humane sci-fi ever written. #books #scifi", hoursAgo: 56 },
  { author: "maya_builds", content: "Design review tip: project the prototype on a real phone in bad lighting. If it fails there, it fails everywhere. #design", hoursAgo: 62 },
  { author: "devpatel", content: "Postgres tip: partial indexes are criminally underused. Index only the rows your queries actually touch. #postgres #engineering", hoursAgo: 70 },
  { author: "sofia_reyes", content: "Sketchbook dump from the tram line. Strangers are the best models. #art #sketchbook", hoursAgo: 78, media: true },
  { author: "marcuswrites", content: "Interviewed 12 founders this week. The ones winning all share one trait: they answer support tickets themselves. #startups", hoursAgo: 86 },
  { author: "priya_data", content: "Your dashboard is lying to you if it doesn't show uncertainty. Confidence intervals or it didn't happen. #datascience #dataviz", hoursAgo: 94 },
  { author: "aisha_codes", content: "Shipped a fully keyboard-navigable data table today. Arrow keys, type-ahead, the works. Users noticed immediately. #a11y", hoursAgo: 102 },
  { author: "kenji_eats", content: "Knife skills practice: 2kg of onions, zero tears (onion goggles count as cheating?). #homecooking", hoursAgo: 110 },
  { author: "lena_photos", content: "Golden hour in the Faroe Islands hits different. No filter needed when the sky does this. #photography", hoursAgo: 120, media: true },
  { author: "zoe_astro", content: "Public lecture this Thursday: 'Are we alone?' Bring questions, leave with more questions. #astronomy", hoursAgo: 130 },
  { author: "sam_builds", content: "Day 100 of building in public. Revenue graph in replies. Transparency compounds. #buildinpublic #startups", hoursAgo: 140 },
  { author: "grace_learns", content: "My students built a bridge from spaghetti that held 8kg. Engineering is just applied stubbornness. #education", hoursAgo: 150 },
  { author: "diego_synth", content: "Studio tour: the wall of synths is finally cable-managed. Before/after in replies. #synthwave", hoursAgo: 160, media: true },
  { author: "tom_hikes", content: "Trail conditions report: snow above 12,500ft on the east face. Microspikes recommended. #hiking", hoursAgo: 170 },
  { author: "ivy_gardens", content: "Compost update: the worm bin survived winter and is thriving. Nature is patient. #gardening", hoursAgo: 180 },
];

const REPLY_TEMPLATES = [
  "This is exactly right. Saving this one.",
  "Hard agree. We learned this the expensive way last quarter.",
  "Counterpoint: it depends on scale, but mostly yes.",
  "Tried this last week and it worked beautifully. Thank you!",
  "The replies to this are going to be wild.",
  "Bookmarked. This deserves more reach.",
  "As someone who does this professionally: spot on.",
  "Would love a follow-up thread on this.",
  "Sharing this with my whole team.",
  "The data backs this up completely.",
];

const DEMO_EMAILS: Record<string, string> = {
  maya_builds: "maya@chirp.example.test",
  devpatel: "dev@chirp.example.test",
  sofia_reyes: "sofia@chirp.example.test",
};

async function upsertUser(u: SeedUser, passwordHash: string) {
  const discriminator = String(1000 + (u.username.split("").reduce((a, c) => a + c.charCodeAt(0), 0) % 9000));
  await User.updateOne(
    { seedKey: u.seedKey },
    {
      $set: { email: DEMO_EMAILS[u.username] ?? `${u.username}@chirp.example.test` },
      $setOnInsert: {
        seedKey: u.seedKey,
        username: u.username,
        discriminator,
        displayName: u.displayName,
        passwordHash,
        bio: u.bio,
        location: u.location,
        website: u.website,
        avatarColor: u.avatarColor,
        bannerColor: u.bannerColor,
        verified: u.verified,
      },
    },
    { upsert: true }
  );
}

async function main() {
  await connectDB();
  const name = dbName();
  if (!name.endsWith("_ref") || process.env.NODE_ENV === "production") {
    throw new Error(`Refusing to seed unexpected database: ${name}`);
  }
  console.log(`Seeding database: ${name}`);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  for (const u of USERS) await upsertUser(u, passwordHash);

  const users = await User.find({ seedKey: { $exists: true } }).select("_id username").lean().exec();
  const byUsername = new Map(users.map((u) => [u.username, String(u._id)]));
  const allIds = users.map((u) => String(u._id));

  // Follows: deterministic ring + extra edges (idempotent via seedKey)
  let followCount = 0;
  const followPairs: [string, string][] = [];
  for (let i = 0; i < USERS.length; i++) {
    const a = USERS[i].username;
    const b = USERS[(i + 1) % USERS.length].username;
    const c = USERS[(i + 3) % USERS.length].username;
    followPairs.push([a, b], [a, c]);
  }
  // Maya follows several notable accounts; demo accounts follow each other
  followPairs.push(["maya_builds", "sofia_reyes"], ["maya_builds", "lena_photos"], ["maya_builds", "zoe_astro"], ["devpatel", "maya_builds"], ["sofia_reyes", "maya_builds"]);
  const seenFollow = new Set<string>();
  for (const [from, to] of followPairs) {
    const key = `follow-${from}-${to}`;
    if (seenFollow.has(key)) continue;
    seenFollow.add(key);
    const followerId = byUsername.get(from);
    const followingId = byUsername.get(to);
    if (!followerId || !followingId || followerId === followingId) continue;
    const res = await Follow.updateOne(
      { seedKey: key },
      { $setOnInsert: { seedKey: key, followerId, followingId } },
      { upsert: true }
    );
    if (res.upsertedCount) followCount++;
  }
  // Recompute follow counts from actual edges (repair path)
  for (const u of users) {
    const uid = String(u._id);
    const [fc, gc] = await Promise.all([
      Follow.countDocuments({ followingId: uid }),
      Follow.countDocuments({ followerId: uid }),
    ]);
    await User.updateOne({ _id: uid }, { $set: { followerCount: fc, followingCount: gc } });
  }

  // Posts
  const now = Date.now();
  const postIdBySeed = new Map<string, string>();
  let createdPosts = 0;
  for (let i = 0; i < TOP_LEVEL_POSTS.length; i++) {
    const spec = TOP_LEVEL_POSTS[i];
    const seedKey = `post-${i}`;
    const authorId = byUsername.get(spec.author);
    if (!authorId) continue;
    const createdAt = new Date(now - spec.hoursAgo * 3600_000);
    const res = await Post.updateOne(
      { seedKey },
      {
        $setOnInsert: {
          seedKey,
          authorId,
          content: spec.content,
          replyToId: null,
          quotePostId: null,
          hashtags: extractHashtags(spec.content),
          mentions: extractMentions(spec.content),
          mediaKind: spec.media ? "gradient" : "none",
          mediaHue: Math.floor(rand() * 360),
          createdAt,
        },
      },
      { upsert: true }
    );
    if (res.upsertedCount) createdPosts++;
    const doc = await Post.findOne({ seedKey }).select("_id").lean().exec();
    if (doc) postIdBySeed.set(seedKey, String(doc._id));
  }

  // Replies: 2 per top-level post for the first 15 posts
  let createdReplies = 0;
  for (let i = 0; i < Math.min(15, TOP_LEVEL_POSTS.length); i++) {
    const parentId = postIdBySeed.get(`post-${i}`);
    if (!parentId) continue;
    for (let r = 0; r < 2; r++) {
      const seedKey = `reply-${i}-${r}`;
      const replier = USERS[Math.floor(rand() * USERS.length)].username;
      const authorId = byUsername.get(replier);
      if (!authorId) continue;
      const parent = await Post.findById(parentId).select("createdAt").lean().exec();
      const base = parent?.createdAt ? new Date(parent.createdAt).getTime() : now;
      const createdAt = new Date(base + (r + 1) * 1800_000 + Math.floor(rand() * 600_000));
      const content = REPLY_TEMPLATES[Math.floor(rand() * REPLY_TEMPLATES.length)];
      const res = await Post.updateOne(
        { seedKey },
        {
          $setOnInsert: {
            seedKey,
            authorId,
            content,
            replyToId: parentId,
            quotePostId: null,
            hashtags: extractHashtags(content),
            mentions: extractMentions(content),
            mediaKind: "none",
            mediaHue: 200,
            createdAt,
          },
        },
        { upsert: true }
      );
      if (res.upsertedCount) createdReplies++;
    }
  }

  // Quote post example
  {
    const seedKey = "post-quote-maya";
    const authorId = byUsername.get("maya_builds");
    const quotedId = postIdBySeed.get("post-1");
    if (authorId && quotedId && !(await Post.findOne({ seedKey }).select("_id").lean().exec())) {
      const createdAt = new Date(now - 3 * 3600_000);
      await Post.updateOne(
        { seedKey },
        {
          $setOnInsert: {
            seedKey,
            authorId,
            content: "This. Deleting the cache was the performance fix. Quote-posting because every team needs to hear it. #engineering",
            replyToId: null,
            quotePostId: quotedId,
            hashtags: ["#engineering"],
            mentions: [],
            mediaKind: "none",
            mediaHue: 200,
            createdAt,
          },
        },
        { upsert: true }
      );
      createdPosts++;
    }
  }

  // Likes / reposts / bookmarks (deterministic subsets)
  const allPosts = await Post.find({ seedKey: { $exists: true } }).select("_id authorId").lean().exec();
  let likeCount = 0, repostCount = 0, bookmarkCount = 0;
  for (const p of allPosts) {
    const postId = String(p._id);
    const likers = [...allIds].sort(() => rand() - 0.5).slice(0, 2 + Math.floor(rand() * 5));
    for (const uid of likers) {
      const key = `like-${uid}-${postId}`;
      const res = await Like.updateOne({ seedKey: key }, { $setOnInsert: { seedKey: key, userId: uid, postId } }, { upsert: true });
      if (res.upsertedCount) likeCount++;
    }
    const reposters = [...allIds].sort(() => rand() - 0.5).slice(0, Math.floor(rand() * 3));
    for (const uid of reposters) {
      const key = `repost-${uid}-${postId}`;
      const res = await Repost.updateOne({ seedKey: key }, { $setOnInsert: { seedKey: key, userId: uid, postId } }, { upsert: true });
      if (res.upsertedCount) repostCount++;
    }
  }
  // Bookmarks for demo users
  const demoIds = ["maya_builds", "devpatel", "sofia_reyes"].map((u) => byUsername.get(u)).filter(Boolean) as string[];
  for (const uid of demoIds) {
    const picks = [...allPosts].sort(() => rand() - 0.5).slice(0, 4);
    for (const p of picks) {
      const postId = String(p._id);
      const key = `bookmark-${uid}-${postId}`;
      const res = await Bookmark.updateOne({ seedKey: key }, { $setOnInsert: { seedKey: key, userId: uid, postId } }, { upsert: true });
      if (res.upsertedCount) bookmarkCount++;
    }
  }

  // Recompute denormalized counters (repair path — keeps seed idempotent & truthful)
  for (const p of allPosts) {
    const postId = String(p._id);
    const [lc, rc, rpc] = await Promise.all([
      Like.countDocuments({ postId }),
      Repost.countDocuments({ postId }),
      Post.countDocuments({ replyToId: postId }),
    ]);
    await Post.updateOne({ _id: postId }, { $set: { likeCount: lc, repostCount: rc, replyCount: rpc } });
  }
  for (const u of users) {
    const uid = String(u._id);
    const pc = await Post.countDocuments({ authorId: uid });
    await User.updateOne({ _id: uid }, { $set: { postCount: pc } });
  }

  // Notifications for demo accounts (like/repost/follow/reply on their posts)
  let notifCount = 0;
  const mayaId = byUsername.get("maya_builds");
  const devId = byUsername.get("devpatel");
  const sofiaId = byUsername.get("sofia_reyes");
  const notifSpecs: { recipient?: string; actor: string; type: string; postSeed?: string }[] = [
    { recipient: mayaId, actor: "sofia_reyes", type: "like", postSeed: "post-0" },
    { recipient: mayaId, actor: "devpatel", type: "repost", postSeed: "post-0" },
    { recipient: mayaId, actor: "zoe_astro", type: "follow" },
    { recipient: mayaId, actor: "aisha_codes", type: "reply", postSeed: "post-0" },
    { recipient: devId, actor: "maya_builds", type: "like", postSeed: "post-1" },
    { recipient: devId, actor: "sam_builds", type: "follow" },
    { recipient: sofiaId, actor: "lena_photos", type: "like", postSeed: "post-2" },
    { recipient: sofiaId, actor: "marcuswrites", type: "mention", postSeed: "post-2" },
  ];
  for (let i = 0; i < notifSpecs.length; i++) {
    const s = notifSpecs[i];
    if (!s.recipient) continue;
    const actorId = byUsername.get(s.actor);
    if (!actorId) continue;
    const key = `notif-${i}`;
    const postId = s.postSeed ? postIdBySeed.get(s.postSeed) ?? null : null;
    const res = await Notification.updateOne(
      { seedKey: key },
      { $setOnInsert: { seedKey: key, recipientId: s.recipient, actorId, type: s.type, postId, read: false } },
      { upsert: true }
    );
    if (res.upsertedCount) notifCount++;
  }

  // Polls (issue #1): one live poll + one expired poll, with seeded votes.
  // Idempotent via seedKey upserts; vote counts are recomputed below.
  let pollCreated = 0;
  const pollSpecs: { seedKey: string; author: string; content: string; options: string[]; endsInHours: number; hoursAgo: number; votes: [string, number][] }[] = [
    {
      seedKey: "post-poll-grace",
      author: "grace_learns",
      content: "Friday puzzle poll: which shortcut actually saves you the most time each week? #productivity",
      options: ["Keyboard shortcuts", "Templates", "Automation", "Saying no"],
      endsInHours: 20,
      hoursAgo: 4,
      votes: [["maya_builds", 0], ["devpatel", 0], ["sofia_reyes", 1], ["sam_builds", 3], ["priya_data", 0], ["aisha_codes", 2]],
    },
    {
      seedKey: "post-poll-sam",
      author: "sam_builds",
      content: "Settled a debate with my co-founder: what's the best day to ship? Polling the timeline. #buildinpublic",
      options: ["Monday", "Wednesday", "Friday"],
      endsInHours: -26,
      hoursAgo: 50,
      votes: [["maya_builds", 1], ["devpatel", 1], ["grace_learns", 2], ["zoe_astro", 1], ["marcuswrites", 0]],
    },
  ];
  for (const spec of pollSpecs) {
    const authorId = byUsername.get(spec.author);
    if (!authorId) continue;
    const createdAt = new Date(now - spec.hoursAgo * 3600_000);
    const endsAt = new Date(createdAt.getTime() + (spec.hoursAgo + spec.endsInHours) * 3600_000);
    const res = await Post.updateOne(
      { seedKey: spec.seedKey },
      {
        $setOnInsert: {
          seedKey: spec.seedKey,
          authorId,
          content: spec.content,
          replyToId: null,
          quotePostId: null,
          hashtags: extractHashtags(spec.content),
          mentions: extractMentions(spec.content),
          mediaKind: "none",
          mediaHue: 200,
          poll: { options: spec.options, endsAt },
          createdAt,
        },
      },
      { upsert: true }
    );
    if (res.upsertedCount) pollCreated++;
    const doc = await Post.findOne({ seedKey: spec.seedKey }).select("_id").lean().exec();
    if (!doc) continue;
    postIdBySeed.set(spec.seedKey, String(doc._id));
    for (const [voter, optionIndex] of spec.votes) {
      const voterId = byUsername.get(voter);
      if (!voterId) continue;
      const key = `pollvote-${spec.seedKey}-${voter}`;
      await PollVote.updateOne(
        { seedKey: key },
        { $setOnInsert: { seedKey: key, postId: String(doc._id), userId: voterId, optionIndex } },
        { upsert: true }
      );
    }
  }

  // A demo list owned by Maya
  let listCreated = 0;
  if (mayaId) {
    const memberIds = ["sofia_reyes", "lena_photos", "zoe_astro", "aisha_codes"].map((u) => byUsername.get(u)).filter(Boolean);
    const res = await ChirpList.updateOne(
      { seedKey: "list-maya-design" },
      { $setOnInsert: { seedKey: "list-maya-design", ownerId: mayaId, name: "Design friends", description: "Designers and illustrators I follow closely", memberIds, memberCount: memberIds.length } },
      { upsert: true }
    );
    if (res.upsertedCount) listCreated++;
  }

  const [uC, pC, lC, rC, bC, fC, nC, listC, pollVoteC] = await Promise.all([
    User.countDocuments({ seedKey: { $exists: true } }),
    Post.countDocuments({ seedKey: { $exists: true } }),
    Like.countDocuments({ seedKey: { $exists: true } }),
    Repost.countDocuments({ seedKey: { $exists: true } }),
    Bookmark.countDocuments({ seedKey: { $exists: true } }),
    Follow.countDocuments({ seedKey: { $exists: true } }),
    Notification.countDocuments({ seedKey: { $exists: true } }),
    ChirpList.countDocuments({ seedKey: { $exists: true } }),
    PollVote.countDocuments({ seedKey: { $exists: true } }),
  ]);
  console.log("Seed complete (idempotent upserts):");
  console.log(`  users:        ${uC} (new follows inserted this run: ${followCount})`);
  console.log(`  posts:        ${pC} (new top-level this run: ${createdPosts}, new replies: ${createdReplies})`);
  console.log(`  likes:        ${lC} (new: ${likeCount})`);
  console.log(`  reposts:      ${rC} (new: ${repostCount})`);
  console.log(`  bookmarks:    ${bC} (new: ${bookmarkCount})`);
  console.log(`  follows:      ${fC}`);
  console.log(`  notifications:${nC} (new: ${notifCount})`);
  console.log(`  lists:        ${listC} (new: ${listCreated})`);
  console.log(`  poll votes:   ${pollVoteC} (new poll posts this run: ${pollCreated})`);
  console.log(`Demo accounts (password ${DEMO_PASSWORD}): maya@chirp.example.test, dev@chirp.example.test, sofia@chirp.example.test`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  try { await mongoose.disconnect(); } catch { /* ignore */ }
  process.exit(1);
});
