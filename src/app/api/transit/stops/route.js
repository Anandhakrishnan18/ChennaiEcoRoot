import { z } from "zod";
import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { searchTransitStops } from "@/services/gtfs/gtfs-stop.service";

export const dynamic = "force-dynamic";

const stopQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  stopId: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = stopQuerySchema.safeParse({
      search: searchParams.get("search") ?? undefined,
      stopId: searchParams.get("stopId") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    if (!parsed.success) {
      return apiError(
        "Invalid transit stop query parameters.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const result = await searchTransitStops(parsed.data);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error, "Failed to search transit stops.");
  }
}
