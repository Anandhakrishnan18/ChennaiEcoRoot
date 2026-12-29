import prisma from "../../lib/prisma.js";

const SEVERITY_DEDUCTION = {
  LOW: 8,
  MODERATE: 18,
  HIGH: 30,
  CRITICAL: 45,
};

const CATEGORY_MULTIPLIER = {
  FLOODING: 1.4,
  ROAD_OBSTRUCTION: 1.35,
  FALLEN_TREE: 1.3,
  WATERLOGGING: 1.2,
  ROAD_CONSTRUCTION: 1.15,
  DAMAGED_ROAD: 1.1,
  POTHOLE: 1.0,
  BLOCKED_FOOTPATH: 0.9,
  PEDESTRIAN_HAZARD: 0.9,
  BROKEN_STREETLIGHT: 0.75,
  OTHER: 0.85,
};

/**
 * Computes an explainable road condition score (0-100) from verified, active,
 * non-expired community reports. Deduplicates identical (category) reports
 * so multiple reports about the same hazard do not double-penalize.
 */
export function calculateRoadConditionScore(reports = [], now = new Date()) {
  if (!Array.isArray(reports) || reports.length === 0) {
    return {
      conditionScore: 100,
      activeHazardCount: 0,
      deduplicatedCategories: [],
      source: "COMMUNITY_VERIFIED",
    };
  }

  const activeVerified = reports.filter((r) => {
    if (!r) return false;
    if (r.verificationStatus !== "VERIFIED") return false;
    if (r.reportStatus !== "OPEN" && r.reportStatus !== "INVESTIGATING") {
      return false;
    }
    if (r.expiresAt && new Date(r.expiresAt) < now) return false;
    return true;
  });

  if (activeVerified.length === 0) {
    return {
      conditionScore: 100,
      activeHazardCount: 0,
      deduplicatedCategories: [],
      source: "COMMUNITY_VERIFIED",
    };
  }

  // Deduplicate by category keeping the highest severity deduction per category
  const maxPenaltyByCategory = new Map();

  for (const r of activeVerified) {
    const base = SEVERITY_DEDUCTION[r.severity] ?? 15;
    const mult = CATEGORY_MULTIPLIER[r.category] ?? 1.0;

    // Recency weight (reports older than 7 days decay slightly)
    const ageHours = Math.max(
      0,
      (now.getTime() - new Date(r.createdAt || now).getTime()) / 3_600_000
    );
    const recencyFactor = ageHours > 168 ? 0.75 : 1.0;

    const penalty = base * mult * recencyFactor;
    const existing = maxPenaltyByCategory.get(r.category) ?? 0;
    if (penalty > existing) {
      maxPenaltyByCategory.set(r.category, penalty);
    }
  }

  let totalPenalty = 0;
  for (const p of maxPenaltyByCategory.values()) {
    totalPenalty += p;
  }

  const conditionScore = Number(
    Math.max(0, Math.min(100, 100 - totalPenalty)).toFixed(2)
  );

  return {
    conditionScore,
    activeHazardCount: activeVerified.length,
    deduplicatedCategories: Array.from(maxPenaltyByCategory.keys()),
    source: "COMMUNITY_VERIFIED",
  };
}

export async function getRoadHazardsForRoad(roadId) {
  const now = new Date();
  return prisma.communityRoadReport.findMany({
    where: {
      roadId,
      verificationStatus: "VERIFIED",
      reportStatus: { in: ["OPEN", "INVESTIGATING"] },
      OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      reportNumber: true,
      category: true,
      severity: true,
      title: true,
      description: true,
      verificationStatus: true,
      reportStatus: true,
      confirmationCount: true,
      lastConfirmedAt: true,
      expiresAt: true,
      createdAt: true,
    },
  });
}

export async function getRoadConditionSummary(roadId) {
  const hazards = await getRoadHazardsForRoad(roadId);
  const summary = calculateRoadConditionScore(hazards);
  return {
    roadId,
    ...summary,
    hazards,
  };
}

export async function getRoadConditionHistory(roadId, limit = 20) {
  return prisma.roadConditionHistory.findMany({
    where: { roadId },
    orderBy: { recordedAt: "desc" },
    take: limit,
  });
}

export async function updateRoadConditionFromVerifiedReports(
  roadId,
  reportId = null
) {
  if (!roadId) return null;
  const hazards = await getRoadHazardsForRoad(roadId);
  const summary = calculateRoadConditionScore(hazards);

  const primaryHazard = hazards[0];
  if (!primaryHazard) return summary;

  await prisma.roadConditionHistory.create({
    data: {
      roadId,
      reportId,
      conditionType: primaryHazard.category,
      conditionScore: summary.conditionScore,
      severity: primaryHazard.severity,
      source: "COMMUNITY_VERIFIED",
    },
  });

  return summary;
}
