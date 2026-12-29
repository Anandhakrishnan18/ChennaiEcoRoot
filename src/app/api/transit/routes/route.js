import { z } from "zod";
import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { getTransitRoutes } from "@/services/gtfs/gtfs-route.service";

export const dynamic = "force-dynamic";

const routeQuerySchema = z.object({
  shortName: z.string().trim().max(100).optional(),
  longName: z.string().trim().max(200).optional(),
  agencyId: z.string().trim().max(100).optional(),
  routeType: z.coerce.number().int().min(0).max(12).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = routeQuerySchema.safeParse({
      shortName: searchParams.get("shortName") ?? undefined,
      longName: searchParams.get("longName") ?? undefined,
      agencyId: searchParams.get("agencyId") ?? undefined,
      routeType: searchParams.get("routeType") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    if (!parsed.success) {
      return apiError(
        "Invalid transit route query parameters.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const result = await getTransitRoutes(parsed.data);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error, "Failed to retrieve transit routes.");
  }
}
