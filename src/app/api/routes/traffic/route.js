import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { trafficRouteSchema } from "@/lib/validators";
import { calculateTrafficAwareRoutes } from "@/services/traffic/traffic-routing.service";

/**
 * POST /api/routes/traffic
 * Calculates traffic- and closure-aware routes while preserving physical distances.
 */
export async function POST(request) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return apiError("Invalid JSON request body.", 400);
    }

    const parsed = trafficRouteSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Invalid traffic route parameters.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const result = await calculateTrafficAwareRoutes(parsed.data);
    return apiSuccess(result, 200);
  } catch (error) {
    return handleApiError(error, "Failed to calculate traffic-aware routes.");
  }
}
