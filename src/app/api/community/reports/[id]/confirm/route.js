import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { idParamSchema, communityReportConfirmSchema } from "@/lib/validators";
import { confirmRoadReport } from "@/services/community/road-report-verification.service";

export async function POST(request, context) {
  try {
    const { id } = await context.params;
    const parsedId = idParamSchema.safeParse(id);
    if (!parsedId.success) {
      return apiError("Invalid report ID.", 400);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return apiError("Invalid JSON request body.", 400);
    }

    const parsed = communityReportConfirmSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Invalid confirmation payload.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const updated = await confirmRoadReport({
      reportId: parsedId.data,
      userId: parsed.data.userId,
      confirmationType: parsed.data.confirmationType,
    });

    return apiSuccess({
      report: {
        id: updated.id,
        reportNumber: updated.reportNumber,
        confirmationCount: updated.confirmationCount,
        lastConfirmedAt: updated.lastConfirmedAt,
        trustScore: updated.trustScore,
        reportStatus: updated.reportStatus,
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to confirm road report.");
  }
}
