import prisma from "../../lib/prisma.js";

/**
 * Configurable default expiration windows (in hours) by category.
 * null = permanent road damage until explicitly resolved or closed.
 */
export const CATEGORY_EXPIRATION_HOURS = {
  WATERLOGGING: 12,
  FLOODING: 24,
  VEHICLE_BREAKDOWN: 6,
  ROAD_OBSTRUCTION: 48,
  FALLEN_TREE: 48,
  PUBLIC_EVENT: 24,
  ROAD_CONSTRUCTION: 336, // 14 days
  BROKEN_STREETLIGHT: 168, // 7 days
  BLOCKED_FOOTPATH: 72,
  PEDESTRIAN_HAZARD: 72,
  POTHOLE: null,
  DAMAGED_ROAD: null,
  OTHER: 72,
};

export function computeExpirationDate(category, fromDate = new Date()) {
  const hours = CATEGORY_EXPIRATION_HOURS[category];
  if (!hours || !Number.isFinite(hours)) {
    return null;
  }
  return new Date(fromDate.getTime() + hours * 3_600_000);
}

/**
 * Transitions expired community reports to EXPIRED so they stop influencing
 * road conditions and routing. Safe to invoke from external cron or API.
 */
export async function expireStaleCommunityReports(now = new Date()) {
  const result = await prisma.communityRoadReport.updateMany({
    where: {
      verificationStatus: { in: ["PENDING", "VERIFIED"] },
      reportStatus: { in: ["OPEN", "INVESTIGATING"] },
      expiresAt: { lt: now },
    },
    data: {
      verificationStatus: "EXPIRED",
    },
  });

  return { expiredCount: result.count, checkedAt: now.toISOString() };
}
