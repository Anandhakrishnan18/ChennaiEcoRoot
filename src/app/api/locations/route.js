import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import {
  locationQuerySchema,
  selectedLocationSaveSchema,
} from "@/lib/validators";
import { locationService } from "@/services/location.service";

export const dynamic = "force-dynamic";

/**
 * GET /api/locations
 * Retrieves Chennai locations with optional name/area search and pagination.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawParams = {
      search: searchParams.get("search") ?? undefined,
      area: searchParams.get("area") ?? undefined,
      locationType: searchParams.get("locationType") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    };

    const parsed = locationQuerySchema.safeParse(rawParams);
    if (!parsed.success) {
      return apiError(
        "Invalid location query parameters.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const result = await locationService.listLocations(parsed.data);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error, "Failed to retrieve locations.");
  }
}

/**
 * POST /api/locations
 * Persists a validated selected location if an equivalent record does not already exist.
 */
export async function POST(request) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return apiError("Invalid JSON request body.", 400);
    }

    const parsed = selectedLocationSaveSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Invalid location payload.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const result = await locationService.findOrCreateLocation(parsed.data);
    return apiSuccess(result, result.created ? 201 : 200);
  } catch (error) {
    return handleApiError(error, "Failed to save selected location.");
  }
}
