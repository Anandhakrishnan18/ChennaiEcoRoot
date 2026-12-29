import prisma from "../lib/prisma.js";
import { isValidCoordinatePair } from "../utils/location.utils.js";

const GRAPH_CACHE_TTL_MS = 60 * 1000;
let cachedGraph = null;

/**
 * Pure graph builder from node, road, and restricted-road records.
 * Builds an adjacency list supporting one-way and two-way roads.
 */
export function buildGraphFromRecords(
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

  for (const road of roads) {
    if (!road || road.isAccessible === false) continue;
    if (restrictedRoadIds.has(road.id)) continue;
    if (!nodes.has(road.fromNodeId) || !nodes.has(road.toNodeId)) continue;

    const weight = Number(road.distanceMeters);
    if (!Number.isFinite(weight) || weight <= 0) continue;

    const forwardEdge = {
      roadId: road.id,
      name: road.name || "Unnamed Road",
      fromNodeId: road.fromNodeId,
      toNodeId: road.toNodeId,
      weight,
      roadType: road.roadType || "LOCAL_STREET",
      geometry: road.geometry ?? null,
      isOneWay: Boolean(road.isOneWay),
      reversed: false,
    };

    adjacency.get(road.fromNodeId).push(forwardEdge);
    edgeCount += 1;

    if (!road.isOneWay) {
      const reverseEdge = {
        ...forwardEdge,
        fromNodeId: road.toNodeId,
        toNodeId: road.fromNodeId,
        reversed: true,
      };
      adjacency.get(road.toNodeId).push(reverseEdge);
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

/**
 * Road-network graph service backed by MySQL via Prisma with short-TTL caching.
 */
export const roadGraphService = {
  clearCache() {
    cachedGraph = null;
  },

  async getRoadGraph({ forceRefresh = false } = {}) {
    if (
      !forceRefresh &&
      cachedGraph &&
      Date.now() - cachedGraph.builtAt < GRAPH_CACHE_TTL_MS
    ) {
      return cachedGraph;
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
    const graph = buildGraphFromRecords(roadNodes, roads, restrictedRoadIds);
    cachedGraph = graph;
    return graph;
  },
};
