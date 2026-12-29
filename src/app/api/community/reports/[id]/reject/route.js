import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { authorizeReviewer } from "@/lib/auth";
import { idParamSchema, communityReportDecisionSchema } from "@/lib/validators";
import { rejectRoadReport } from "@/services/community/road-report-verification.service";

export async function POST(request, context) {
  try {
    const auth = authorizeReviewer(request);
    if (!auth.authorized) {
      return apiError(auth.reason, 403);
    }

    const { id } = await context.params;
    const parsedId = idParamSchema.safeParse(id);
    if (!parsedId.success) {
      return apiError("Invalid report ID.", 400);
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const parsed = communityReportDecisionSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("Invalid rejection notes.", 400);
    }

    const updated = await rejectRoadReport({
      reportId: parsedId.data,
      reviewerId: auth.reviewerId,
      notes: parsed.data.notes || "",
    });

    return apiSuccess({
      report: {
        id: updated.id,
        reportNumber: updated.reportNumber,
        verificationStatus: updated.verificationStatus,
        reportStatus: updated.reportStatus,
        trustScore: updated.trustScore,
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to reject road report.");
  }
}
