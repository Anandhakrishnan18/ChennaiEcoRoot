import prisma from "@/lib/prisma";
import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import { paginationSchema } from "@/lib/validators";
import { calculateRoadConditionScore } from "@/services/community/road-condition-monitoring.service";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = paginationSchema.safeParse({
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    if (!parsed.success) {
      return apiError("Invalid pagination parameters.", 400);
    }

    const now = new Date();
    const verifiedReports = await prisma.communityRoadReport.findMany({
      where: {
        roadId: { not: null },
        verificationStatus: "VERIFIED",
        reportStatus: { in: ["OPEN", "INVESTIGATING"] },
        OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
      },
      include: {
        road: { select: { id: true, name: true, roadType: true } },
      },
    });

    const byRoadId = new Map();
    for (const r of verifiedReports) {
      if (!byRoadId.has(r.roadId)) {
        byRoadId.set(r.roadId, { road: r.road, reports: [] });
      }
      byRoadId.get(r.roadId).reports.push(r);
    }

    const allSummaries = Array.from(byRoadId.entries()).map(([roadId, entry]) => ({
      roadId,
      roadName: entry.road?.name || "Unnamed Road",
      roadType: entry.road?.roadType || null,
      ...calculateRoadConditionScore(entry.reports, now),
    }));

    const start = (parsed.data.page - 1) * parsed.data.limit;
    const items = allSummaries.slice(start, start + parsed.data.limit);

    return apiSuccess({
      items,
      pagination: {
        page: parsed.data.page,
        limit: parsed.data.limit,
        total: allSummaries.length,
        totalPages: Math.ceil(allSummaries.length / parsed.data.limit) || 1,
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve road conditions.");
  }
}
