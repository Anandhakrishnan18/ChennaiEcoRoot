import prisma from "@/lib/prisma";
import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { idParamSchema } from "@/lib/validators";
import {
  getRoadConditionSummary,
  getRoadConditionHistory,
} from "@/services/community/road-condition-monitoring.service";

export const dynamic = "force-dynamic";

export async function GET(_request, context) {
  try {
    const { roadId } = await context.params;
    const parsedId = idParamSchema.safeParse(roadId);
    if (!parsedId.success) {
      return apiError("Invalid road ID.", 400);
    }

    const road = await prisma.road.findUnique({
      where: { id: parsedId.data },
      select: { id: true, name: true, roadType: true },
    });

    if (!road) {
      return apiError("Road segment not found.", 404);
    }

    const [summary, history] = await Promise.all([
      getRoadConditionSummary(parsedId.data),
      getRoadConditionHistory(parsedId.data, 15),
    ]);

    return apiSuccess({
      road,
      condition: summary,
      history,
    });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve road condition details.");
  }
}
