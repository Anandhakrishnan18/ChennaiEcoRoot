import prisma from "../../lib/prisma.js";
import { updateRoadConditionFromVerifiedReports } from "./road-condition-monitoring.service.js";

function createVerificationError(publicMessage, statusCode) {
  const err = new Error(publicMessage);
  err.publicMessage = publicMessage;
  err.statusCode = statusCode;
  return err;
}

/**
 * Explainable 0-100 trust score based on verification status,
 * unique confirmations balance, and photo evidence.
 */
export function calculateReportTrustScore(report, confirmations = []) {
  if (!report) return 0;
  if (report.verificationStatus === "REJECTED") return 0;
  if (report.verificationStatus === "EXPIRED") return 10;

  let score = report.verificationStatus === "VERIFIED" ? 65 : 25;
  if (report.photoUrl) score += 10;

  let stillPresent = 0;
  let resolved = 0;
  let incorrect = 0;

  for (const c of confirmations) {
    if (c.confirmationType === "STILL_PRESENT") stillPresent += 1;
    else if (c.confirmationType === "RESOLVED") resolved += 1;
    else if (c.confirmationType === "INCORRECT") incorrect += 1;
  }

  score += Math.min(25, stillPresent * 5);
  score -= incorrect * 15;
  score -= resolved * 5;

  return Number(Math.max(0, Math.min(100, score)).toFixed(2));
}

export async function verifyRoadReport({
  reportId,
  reviewerId,
  notes = "",
}) {
  const report = await prisma.communityRoadReport.findUnique({
    where: { id: reportId },
    include: { confirmations: true },
  });

  if (!report) {
    throw createVerificationError("Community road report not found.", 404);
  }

  if (report.userId && report.userId === reviewerId) {
    throw createVerificationError(
      "Reviewers cannot verify their own submitted reports.",
      403
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.roadReportVerification.create({
      data: {
        reportId,
        reviewerId,
        verificationDecision: "VERIFIED",
        verificationNotes: notes || null,
      },
    });

    const trustScore = calculateReportTrustScore(
      { ...report, verificationStatus: "VERIFIED" },
      report.confirmations
    );

    return tx.communityRoadReport.update({
      where: { id: reportId },
      data: {
        verificationStatus: "VERIFIED",
        trustScore,
      },
    });
  });

  if (updated.roadId) {
    await updateRoadConditionFromVerifiedReports(updated.roadId, updated.id);
  }

  return updated;
}

export async function rejectRoadReport({
  reportId,
  reviewerId,
  notes = "",
}) {
  const report = await prisma.communityRoadReport.findUnique({
    where: { id: reportId },
  });

  if (!report) {
    throw createVerificationError("Community road report not found.", 404);
  }

  if (report.userId && report.userId === reviewerId) {
    throw createVerificationError(
      "Reviewers cannot reject their own submitted reports.",
      403
    );
  }

  return prisma.$transaction(async (tx) => {
    await tx.roadReportVerification.create({
      data: {
        reportId,
        reviewerId,
        verificationDecision: "REJECTED",
        verificationNotes: notes || null,
      },
    });

    return tx.communityRoadReport.update({
      where: { id: reportId },
      data: {
        verificationStatus: "REJECTED",
        reportStatus: "CLOSED",
        trustScore: 0,
      },
    });
  });
}

/**
 * Records a unique user confirmation (STILL_PRESENT, RESOLVED, INCORRECT).
 * Prevents duplicate confirmations from the same account and never
 * auto-verifies or auto-resolves from a single unverified confirmation.
 */
export async function confirmRoadReport({
  reportId,
  userId,
  confirmationType,
}) {
  const report = await prisma.communityRoadReport.findUnique({
    where: { id: reportId },
  });

  if (!report) {
    throw createVerificationError("Community road report not found.", 404);
  }

  const existing = await prisma.roadReportConfirmation.findUnique({
    where: {
      reportId_userId: { reportId, userId },
    },
  });

  if (existing) {
    throw createVerificationError(
      "You have already submitted a confirmation for this report.",
      409
    );
  }

  return prisma.$transaction(async (tx) => {
    await tx.roadReportConfirmation.create({
      data: {
        reportId,
        userId,
        confirmationType,
      },
    });

    const allConfirmations = await tx.roadReportConfirmation.findMany({
      where: { reportId },
    });

    const trustScore = calculateReportTrustScore(report, allConfirmations);
    const hasConflict = allConfirmations.some(
      (c) => c.confirmationType === "INCORRECT"
    );

    return tx.communityRoadReport.update({
      where: { id: reportId },
      data: {
        confirmationCount: allConfirmations.length,
        lastConfirmedAt: new Date(),
        trustScore,
        ...(hasConflict && report.reportStatus === "OPEN"
          ? { reportStatus: "INVESTIGATING" }
          : {}),
      },
    });
  });
}

export async function getPendingReports({ page = 1, limit = 20 } = {}) {
  const where = { verificationStatus: "PENDING" };
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    prisma.communityRoadReport.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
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
        trustScore: true,
        confirmationCount: true,
        createdAt: true,
      },
    }),
    prisma.communityRoadReport.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getReportVerificationHistory(reportId) {
  return prisma.roadReportVerification.findMany({
    where: { reportId },
    orderBy: { createdAt: "desc" },
  });
}
