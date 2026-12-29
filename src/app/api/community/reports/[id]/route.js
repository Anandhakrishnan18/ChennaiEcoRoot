import prisma from "@/lib/prisma";
import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { authorizeReviewer } from "@/lib/auth";
import { idParamSchema, communityReportPatchSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET(_request, context) {
  try {
    const { id } = await context.params;
    const parsedId = idParamSchema.safeParse(id);
    if (!parsedId.success) {
      return apiError("Invalid report ID.", 400);
    }

    const report = await prisma.communityRoadReport.findUnique({
      where: { id: parsedId.data },
      select: {
        id: true,
        reportNumber: true,
        category: true,
        title: true,
        description: true,
        latitude: true,
        longitude: true,
        roadId: true,
        roadName: true,
        matchConfidence: true,
        severity: true,
        verificationStatus: true,
        reportStatus: true,
        photoUrl: true,
        source: true,
        trustScore: true,
        confirmationCount: true,
        lastConfirmedAt: true,
        expiresAt: true,
        resolvedAt: true,
        createdAt: true,
        updatedAt: true,
        photos: {
          select: { id: true, photoUrl: true, mimeType: true, createdAt: true },
        },
        verifications: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            verificationDecision: true,
            verificationNotes: true,
            createdAt: true,
          },
        },
      },
    });

    if (!report) {
      return apiError("Community road report not found.", 404);
    }

    return apiSuccess({
      report: {
        ...report,
        latitude: Number(report.latitude),
        longitude: Number(report.longitude),
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve community road report.");
  }
}

export async function PATCH(request, context) {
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

    let body;
    try {
      body = await request.json();
    } catch {
      return apiError("Invalid JSON request body.", 400);
    }

    const parsed = communityReportPatchSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Invalid report status update.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const updated = await prisma.communityRoadReport.update({
      where: { id: parsedId.data },
      data: {
        reportStatus: parsed.data.reportStatus,
        resolvedAt:
          parsed.data.reportStatus === "RESOLVED" ||
          parsed.data.reportStatus === "CLOSED"
            ? new Date()
            : null,
      },
      select: {
        id: true,
        reportNumber: true,
        verificationStatus: true,
        reportStatus: true,
        resolvedAt: true,
        updatedAt: true,
      },
    });

    return apiSuccess({ report: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update community road report.");
  }
}
