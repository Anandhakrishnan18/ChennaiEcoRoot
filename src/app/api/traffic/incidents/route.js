import { z } from "zod";
import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import {
  getActiveTrafficIncidents,
  VALID_INCIDENT_TYPES,
} from "@/services/traffic/traffic-incident.service";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  incidentType: z.enum(VALID_INCIDENT_TYPES).optional(),
  severity: z.string().trim().max(24).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = querySchema.safeParse({
      incidentType: searchParams.get("incidentType") ?? undefined,
      severity: searchParams.get("severity") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    if (!parsed.success) {
      return apiError(
        "Invalid traffic incident query parameters.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const items = await getActiveTrafficIncidents(parsed.data);
    return apiSuccess({ count: items.length, items });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve traffic incidents.");
  }
}
