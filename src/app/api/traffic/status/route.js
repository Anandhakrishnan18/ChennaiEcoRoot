import { apiSuccess, handleApiError } from "@/lib/api-response";
import { getTrafficDataStatus } from "@/services/traffic/traffic-ingestion.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const status = await getTrafficDataStatus();
    return apiSuccess({ traffic: status });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve traffic status.");
  }
}
