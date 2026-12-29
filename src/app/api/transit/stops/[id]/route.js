import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { idParamSchema } from "@/lib/validators";
import { getTransitStopById } from "@/services/gtfs/gtfs-stop.service";

export const dynamic = "force-dynamic";

export async function GET(_request, context) {
  try {
    const { id } = await context.params;
    const parsedId = idParamSchema.safeParse(id);

    if (!parsedId.success) {
      return apiError("Invalid transit stop ID.", 400);
    }

    const stop = await getTransitStopById(parsedId.data);
    if (!stop) {
      return apiError("Transit stop not found.", 404);
    }

    return apiSuccess({ stop });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve transit stop.");
  }
}
