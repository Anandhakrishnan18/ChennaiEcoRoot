import prisma from "../../lib/prisma.js";

const HAZARD_COST_MULTIPLIERS = {
  FLOODING: { LOW: 1.4, MODERATE: 1.8, HIGH: 2.3, CRITICAL: 3.0 },
  ROAD_OBSTRUCTION: { LOW: 1.3, MODERATE: 1.7, HIGH: 2.2, CRITICAL: 2.8 },
  FALLEN_TREE: { LOW: 1.25, MODERATE: 1.6, HIGH: 2.0, CRITICAL: 2.5 },
  WATERLOGGING: { LOW: 1.2, MODERATE: 1.45, HIGH: 1.8, CRITICAL: 2.2 },
  ROAD_CONSTRUCTION: { LOW: 1.15, MODERATE: 1.35, HIGH: 1.65, CRITICAL: 2.0 },
  DAMAGED_ROAD: { LOW: 1.1, MODERATE: 1.25, HIGH: 1.45, CRITICAL: 1.7 },
  POTHOLE: { LOW: 1.05, MODERATE: 1.15, HIGH: 1.3, CRITICAL: 1.5 },
  BLOCKED_FOOTPATH: { LOW: 1.0, MODERATE: 1.05, HIGH: 1.1, CRITICAL: 1.2 },
  PEDESTRIAN_HAZARD: { LOW: 1.0, MODERATE: 1.05, HIGH: 1.1, CRITICAL: 1.2 },
  BROKEN_STREETLIGHT: { LOW: 1.0, MODERATE: 1.05, HIGH: 1.1, CRITICAL: 1.15 },
  OTHER: { LOW: 1.05, MODERATE: 1.15, HIGH: 1.3, CRITICAL: 1.5 },
};

/**
 * Retrieves only VERIFIED, OPEN/INVESTIGATING, non-expired community hazards.
 * Never returns PENDING, REJECTED, EXPIRED, or RESOLVED reports.
 */
export async function getVerifiedRoadHazards({ roadIds = null, now = new Date() } = {}) {
  return prisma.communityRoadReport.findMany({
    where: {
      roadId: roadIds ? { in: roadIds } : { not: null },
      verificationStatus: "VERIFIED",
      reportStatus: { in: ["OPEN", "INVESTIGATING"] },
      OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
    },
    select: {
      id: true,
      reportNumber: true,
      roadId: true,
      category: true,
      severity: true,
      title: true,
      verificationStatus: true,
      reportStatus: true,
      expiresAt: true,
      createdAt: true,
    },
  });
}

/**
 * Pure penalty-map builder (takes highest multiplier per roadId so duplicate
 * reports on the same road never double-penalize).
 */
export function buildHazardPenaltyMap(verifiedHazards = [], now = new Date()) {
  const penaltyByRoadId = new Map();

  for (const h of verifiedHazards) {
    if (!h || h.roadId == null) continue;
    if (h.verificationStatus !== "VERIFIED") continue;
    if (h.reportStatus !== "OPEN" && h.reportStatus !== "INVESTIGATING") continue;
    if (h.expiresAt && new Date(h.expiresAt) < now) continue;

    const mult =
      HAZARD_COST_MULTIPLIERS[h.category]?.[h.severity] ?? 1.15;
    const prev = penaltyByRoadId.get(h.roadId);
    if (!prev || mult > prev.multiplier) {
      penaltyByRoadId.set(h.roadId, {
        multiplier: mult,
        category: h.category,
        severity: h.severity,
        reportId: h.id,
      });
    }
  }

  return penaltyByRoadId;
}

/**
 * Builds a non-mutating routing cost overlay over baseGraph for verified
 * community hazards. Never creates RoadClosures or mutates baseGraph.
 */
export function buildCommunityRoadCostOverlay(
  baseGraph,
  verifiedHazards = [],
  { now = new Date() } = {}
) {
  const penaltyByRoadId = buildHazardPenaltyMap(verifiedHazards, now);
  if (penaltyByRoadId.size === 0) {
    return baseGraph;
  }

  const adjacency = new Map();
  for (const [nodeId, edges] of baseGraph.adjacency.entries()) {
    adjacency.set(
      nodeId,
      edges.map((edge) => {
        const hazard = penaltyByRoadId.get(edge.roadId);
        if (!hazard) return edge;
        return {
          ...edge,
          physicalDistanceMeters: edge.physicalDistanceMeters ?? edge.weight,
          weight: Math.max(1, Math.round(edge.weight * hazard.multiplier)),
          communityHazard: hazard,
        };
      })
    );
  }

  return {
    nodes: baseGraph.nodes,
    adjacency,
    nodeCount: baseGraph.nodeCount,
    edgeCount: baseGraph.edgeCount,
  };
}

export async function getCommunityRoutingRestrictions(roadIds = [], now = new Date()) {
  if (!Array.isArray(roadIds) || roadIds.length === 0) return [];
  return getVerifiedRoadHazards({ roadIds, now });
}

export async function getCommunityRoutingSummary(roadIds = [], now = new Date()) {
  const hazards = await getCommunityRoutingRestrictions(roadIds, now);
  const penaltyMap = buildHazardPenaltyMap(hazards, now);

  return {
    affectedRoadCount: penaltyMap.size,
    verifiedHazardCount: hazards.length,
    hazards: hazards.map((h) => ({
      reportNumber: h.reportNumber,
      roadId: h.roadId,
      category: h.category,
      severity: h.severity,
      title: h.title,
      source: "COMMUNITY_VERIFIED",
    })),
  };
}
