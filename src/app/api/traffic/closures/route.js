import { z } from "zod";
import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { getActiveRoadClosures } from "@/services/traffic/road-closure.service";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  includeScheduled: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
});

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = querySchema.safeParse({
      includeScheduled: searchParams.get("includeScheduled") ?? undefined,
    });

    if (!parsed.success) {
      return apiError("Invalid road closure query parameters.", 400);
    }

    const items = await getActiveRoadClosures({
      includeScheduled: Boolean(parsed.data.includeScheduled),
      verifiedOnly: true,
    });

    return apiSuccess({ count: items.length, items });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve road closures.");
  }
}
