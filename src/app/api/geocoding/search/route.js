import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { geocodingQuerySchema } from "@/lib/validators";
import { geocodingService } from "@/services/geocoding.service";

export const dynamic = "force-dynamic";

/**
 * GET /api/geocoding/search?q=...&limit=...
 * Server-side geocoding proxy for Chennai locations using Nominatim.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = geocodingQuerySchema.safeParse({
      q: searchParams.get("q") ?? "",
      limit: searchParams.get("limit") ?? undefined,
    });

    if (!parsed.success) {
      return apiError(
        "Invalid geocoding search query.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const results = await geocodingService.searchChennaiLocations(
      parsed.data.q,
      parsed.data.limit
    );

    return apiSuccess({
      query: parsed.data.q,
      count: results.length,
      items: results,
    });
  } catch (error) {
    return handleApiError(error, "Failed to geocode location query.");
  }
}
