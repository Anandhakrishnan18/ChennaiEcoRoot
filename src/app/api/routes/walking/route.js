import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { walkingRouteSchema } from "@/lib/validators";
import { calculateAlternativeWalkingRoutes } from "@/services/routing/pedestrian-routing.service";

/**
 * POST /api/routes/walking
 * Calculates ranked pedestrian-accessible routes and detects genuine shortcuts.
 */
export async function POST(request) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return apiError("Invalid JSON request body.", 400);
    }

    const parsed = walkingRouteSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Invalid walking route parameters.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const result = await calculateAlternativeWalkingRoutes(parsed.data);
    return apiSuccess(result, 200);
  } catch (error) {
    return handleApiError(error, "Failed to calculate walking routes.");
  }
}
