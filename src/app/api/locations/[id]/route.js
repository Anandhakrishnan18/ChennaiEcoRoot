import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { idParamSchema } from "@/lib/validators";
import { locationService } from "@/services/location.service";

export const dynamic = "force-dynamic";

/**
 * GET /api/locations/[id]
 * Retrieves a single location by its numeric ID.
 */
export async function GET(_request, context) {
  try {
    const { id } = await context.params;
    const parsedId = idParamSchema.safeParse(id);

    if (!parsedId.success) {
      return apiError("Invalid location ID.", 400, parsedId.error.flatten().formErrors);
    }

    const location = await locationService.getLocationById(parsedId.data);
    if (!location) {
      return apiError("Location not found.", 404);
    }

    return apiSuccess({ location });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve location.");
  }
}
