import prisma from "../../lib/prisma.js";
import { isValidCoordinatePair } from "../../utils/location.utils.js";
import {
  getPedestrianAccess,
  getPedestrianRoadCost,
} from "./pedestrian-profile.service.js";

const PEDESTRIAN_CACHE_TTL_MS = 60 * 1000;
let cachedPedestrianGraph = null;

export function filterPedestrianEdges(roads = [], restrictedRoadIds = new Set()) {
  return roads.filter((road) => {
    if (!road || restrictedRoadIds.has(road.id)) return false;
    return getPedestrianAccess(road).accessible;
  });
}

export function calculatePedestrianEdgeCost(road) {
  return getPedestrianRoadCost(road);
}

/**
 * Builds a pedestrian-specific adjacency-list graph from genuine OSM nodes & roads.
 * Vehicle one-way restrictions do not block bidirectional walking unless oneway:foot is set.
 */
export function buildPedestrianGraph(
  roadNodes = [],
  roads = [],
  restrictedRoadIds = new Set()
) {
  const nodes = new Map();
  const adjacency = new Map();

  for (const node of roadNodes) {
    if (!node || node.isActive === false) continue;
    const lat = Number(node.latitude);
    const lng = Number(node.longitude);
    if (!isValidCoordinatePair(lat, lng)) continue;

    nodes.set(node.id, {
      id: node.id,
      name: node.name || null,
      latitude: lat,
      longitude: lng,
    });
    adjacency.set(node.id, []);
  }

  let edgeCount = 0;
  const accessibleRoads = filterPedestrianEdges(roads, restrictedRoadIds);

  for (const road of accessibleRoads) {
    if (!nodes.has(road.fromNodeId) || !nodes.has(road.toNodeId)) continue;

    const access = getPedestrianAccess(road);
    const costInfo = calculatePedestrianEdgeCost(road);
    if (!costInfo.accessible) continue;

    const baseEdge = {
      roadId: road.id,
      name: road.name || "Unnamed Path",
      fromNodeId: road.fromNodeId,
      toNodeId: road.toNodeId,
      weight: costInfo.baseDistanceMeters,
      pedestrianCost: costInfo.weightedCostMeters,
      penaltyFactor: costInfo.penaltyFactor,
      pedestrianCategory: access.category,
      roadType: road.roadType || "LOCAL_STREET",
      surfaceType: road.surfaceType || "UNKNOWN",
      osmHighwayTag: road.osmHighwayTag || null,
      osmTags: road.osmTags || null,
      geometry: road.geometry ?? null,
      isOneWay: !access.bidirectional,
      vehicleOneWay: Boolean(road.isOneWay),
      reversed: false,
    };

    if (access.forwardAllowed) {
      adjacency.get(road.fromNodeId).push(baseEdge);
      edgeCount += 1;
    }

    if (access.reverseAllowed) {
      adjacency.get(road.toNodeId).push({
        ...baseEdge,
        fromNodeId: road.toNodeId,
        toNodeId: road.fromNodeId,
        reversed: true,
      });
      edgeCount += 1;
    }
  }

  return {
    nodes,
    adjacency,
    nodeCount: nodes.size,
    edgeCount,
    builtAt: Date.now(),
  };
}

export function invalidatePedestrianGraphCache() {
  cachedPedestrianGraph = null;
}

export async function getPedestrianGraph({ forceRefresh = false } = {}) {
  if (
    !forceRefresh &&
    cachedPedestrianGraph &&
    Date.now() - cachedPedestrianGraph.builtAt < PEDESTRIAN_CACHE_TTL_MS
  ) {
    return cachedPedestrianGraph;
  }

  const now = new Date();

  const [roadNodes, roads, activeRestrictions] = await Promise.all([
    prisma.roadNode.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        latitude: true,
        longitude: true,
        isActive: true,
      },
    }),
    prisma.road.findMany({
      where: { isAccessible: true },
      select: {
        id: true,
        name: true,
        fromNodeId: true,
        toNodeId: true,
        distanceMeters: true,
        roadType: true,
        surfaceType: true,
        osmHighwayTag: true,
        osmTags: true,
        isOneWay: true,
        isAccessible: true,
      },
    }),
    prisma.roadRestriction.findMany({
      where: {
        status: "ACTIVE",
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gte: now } }],
      },
      select: { roadId: true },
    }),
  ]);

  const restrictedRoadIds = new Set(activeRestrictions.map((r) => r.roadId));
  const graph = buildPedestrianGraph(roadNodes, roads, restrictedRoadIds);
  cachedPedestrianGraph = graph;
  return graph;
}
