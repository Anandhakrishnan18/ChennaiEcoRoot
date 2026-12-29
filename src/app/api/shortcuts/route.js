import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { shortcutQuerySchema } from "@/lib/validators";
import { shortcutService } from "@/services/shortcut.service";

export const dynamic = "force-dynamic";

/**
 * GET /api/shortcuts
 * Retrieves shortcut records stored in the database with optional status filters.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawParams = {
      verificationStatus: searchParams.get("verificationStatus") ?? undefined,
      accessibilityStatus: searchParams.get("accessibilityStatus") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    };

    const parsed = shortcutQuerySchema.safeParse(rawParams);
    if (!parsed.success) {
      return apiError("Invalid shortcut query parameters.", 400, parsed.error.flatten().fieldErrors);
    }

    const result = await shortcutService.listShortcuts(parsed.data);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error, "Failed to retrieve shortcuts.");
  }
}
