import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { userReportCreateSchema } from "@/lib/validators";
import { reportService } from "@/services/report.service";

/**
 * POST /api/reports
 * Validates and submits a new user report with PENDING verification status.
 */
export async function POST(request) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return apiError("Invalid JSON request body.", 400);
    }

    const parsed = userReportCreateSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid report payload.", 400, parsed.error.flatten().fieldErrors);
    }

    const report = await reportService.createReport(parsed.data);
    return apiSuccess({ report }, 201);
  } catch (error) {
    return handleApiError(error, "Failed to submit user report.");
  }
}
