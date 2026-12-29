import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { routeCalculateSchema } from "@/lib/validators";
import { routeService } from "@/services/route.service";

/**
 * POST /api/routes/calculate
 * Calculates up to K (default 3, max 5) diverse road-network routes.
 */
export async function POST(request) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return apiError("Invalid JSON request body.", 400);
    }

    const parsed = routeCalculateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Invalid route calculation parameters.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const result = await routeService.calculateAlternativeRoutes(parsed.data);
    return apiSuccess(result, 200);
  } catch (error) {
    return handleApiError(error, "Failed to calculate routes.");
  }
}
