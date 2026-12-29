import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { authorizeReviewer } from "@/lib/auth";
import { paginationSchema } from "@/lib/validators";
import { getPendingReports } from "@/services/community/road-report-verification.service";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const auth = authorizeReviewer(request);
    if (!auth.authorized) {
      return apiError(auth.reason, 403);
    }

    const { searchParams } = new URL(request.url);
    const parsed = paginationSchema.safeParse({
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    if (!parsed.success) {
      return apiError("Invalid pagination parameters.", 400);
    }

    const result = await getPendingReports(parsed.data);
    return apiSuccess({
      ...result,
      items: result.items.map((r) => ({
        ...r,
        latitude: Number(r.latitude),
        longitude: Number(r.longitude),
      })),
    });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve pending reports.");
  }
}
