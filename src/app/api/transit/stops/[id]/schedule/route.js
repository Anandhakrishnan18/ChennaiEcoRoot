import { z } from "zod";
import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { idParamSchema } from "@/lib/validators";
import { getTransitSchedule } from "@/services/gtfs/gtfs-schedule.service";

export const dynamic = "force-dynamic";

const scheduleQuerySchema = z.object({
  date: z
    .string()
    .trim()
    .regex(/^(\d{8}|\d{4}-\d{2}-\d{2})$/, "Date must be YYYYMMDD or YYYY-MM-DD.")
    .optional(),
  directionId: z.coerce.number().int().min(0).max(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export async function GET(request, context) {
  try {
    const { id } = await context.params;
    const parsedId = idParamSchema.safeParse(id);

    if (!parsedId.success) {
      return apiError("Invalid transit stop ID.", 400);
    }

    const { searchParams } = new URL(request.url);
    const parsedQuery = scheduleQuerySchema.safeParse({
      date: searchParams.get("date") ?? undefined,
      directionId: searchParams.get("directionId") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    if (!parsedQuery.success) {
      return apiError(
        "Invalid schedule query parameters.",
        400,
        parsedQuery.error.flatten().fieldErrors
      );
    }

    const schedule = await getTransitSchedule({
      stopDbId: parsedId.data,
      ...parsedQuery.data,
    });

    if (!schedule) {
      return apiError("Transit stop not found.", 404);
    }

    return apiSuccess({ schedule });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve transit schedule.");
  }
}
