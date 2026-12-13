import { requireUser } from "@/lib/auth";
import { getTrendingPosts, getTrends } from "@/lib/services/search-service";
import { getSuggestedUsers } from "@/lib/services/user-service";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    const [trends, trendingPosts, suggestedUsers] = await Promise.all([
      getTrends(10),
      getTrendingPosts(user.id, 10),
      getSuggestedUsers(user.id, 5),
    ]);
    return ok({ trends, trendingPosts, suggestedUsers });
  } catch (err) {
    return errorResponse(err);
  }
}
