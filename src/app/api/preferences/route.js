import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import {
  userPreferenceQuerySchema,
  userPreferenceUpdateSchema,
} from "@/lib/validators";
import { preferenceService } from "@/services/preference.service";

export const dynamic = "force-dynamic";

/**
 * GET /api/preferences?userId=...
 * Retrieves preferences for a specific user ID.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = userPreferenceQuerySchema.safeParse({
      userId: searchParams.get("userId") ?? "",
    });

    if (!parsed.success) {
      return apiError("Valid userId query parameter is required.", 400, parsed.error.flatten().fieldErrors);
    }

    const preference = await preferenceService.getByUserId(parsed.data.userId);
    return apiSuccess({ preference });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve user preferences.");
  }
}

/**
 * PUT /api/preferences
 * Creates or updates travel preferences for a specific user ID.
 */
export async function PUT(request) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return apiError("Invalid JSON request body.", 400);
    }

    const parsed = userPreferenceUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid preference update payload.", 400, parsed.error.flatten().fieldErrors);
    }

    const preference = await preferenceService.upsertByUserId(parsed.data);
    return apiSuccess({ preference });
  } catch (error) {
    return handleApiError(error, "Failed to update user preferences.");
  }
}
