import { z } from "zod";
import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { findNearbyTransitStops } from "@/services/gtfs/gtfs-stop.service";

export const dynamic = "force-dynamic";

const nearbyQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radius: z.coerce.number().int().min(50).max(10000).default(1000),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = nearbyQuerySchema.safeParse({
      lat: searchParams.get("lat"),
      lng: searchParams.get("lng"),
      radius: searchParams.get("radius") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    if (!parsed.success) {
      return apiError(
        "Invalid nearby transit stop parameters.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const items = await findNearbyTransitStops({
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      radiusMeters: parsed.data.radius,
      limit: parsed.data.limit,
    });

    return apiSuccess({ count: items.length, items });
  } catch (error) {
    return handleApiError(error, "Failed to find nearby transit stops.");
  }
}
