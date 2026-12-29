import prisma from "../../lib/prisma.js";
import { roadGraphService } from "../road-graph.service.js";
import { findAlternativeRoutes } from "../algorithms/alternative-routes.service.js";
import { reconstructRoute } from "../route-reconstruction.service.js";
import { findNearestRoadNode } from "../route.service.js";
import { buildRouteComparison } from "../route-comparison.service.js";
import { rankTrafficAwareRoutes } from "../route-ranking.service.js";
import {
  calculateDynamicEdgeCost,
  getTrafficAdjustedRouteCost,
} from "./traffic-cost.service.js";
import {
  getActiveRoadClosures,
  isClosureCurrentlyActive,
} from "./road-closure.service.js";
import { getTrafficDataStatus } from "./traffic-ingestion.service.js";
import {
  getVerifiedRoadHazards,
  buildCommunityRoadCostOverlay,
} from "../community/community-routing-integration.service.js";
import { isValidCoordinatePair } from "../../utils/location.utils.js";

const DEFAULT_MAX_SNAP_DISTANCE_METERS = 1500;

function createTrafficRouteError(publicMessage, statusCode) {
  const err = new Error(publicMessage);
  err.publicMessage = publicMessage;
  err.statusCode = statusCode;
  return err;
}

/**
 * Creates a non-mutating dynamic overlay over baseGraph using active
 * closures and traffic conditions.
 */
export function buildDynamicGraphView(
  baseGraph,
  {
    trafficByRoadId = new Map(),
    closuresByRoadId = new Map(),
    trafficAware = true,
    avoidClosures = true,
    now = new Date(),
  } = {}
) {
  if (
    (!avoidClosures || closuresByRoadId.size === 0) &&
    (!trafficAware || trafficByRoadId.size === 0)
  ) {
    return baseGraph;
  }

  const dynamicAdjacency = new Map();

  for (const [nodeId, edges] of baseGraph.adjacency.entries()) {
    const filtered = [];
    for (const edge of edges) {
      const cost = calculateDynamicEdgeCost(edge, {
        trafficByRoadId,
        closuresByRoadId,
        avoidClosures,
        trafficAware,
        now,
      });

      if (cost.blocked) continue;

      // Scale effective routing weight by congestion factor when live traffic exists
      // while preserving physicalDistanceMeters for accurate distance reporting.
      const speedRatio =
        cost.isLive && cost.travelTimeSeconds > 0 && cost.staticTimeSeconds > 0
          ? cost.travelTimeSeconds / cost.staticTimeSeconds
          : 1;

      filtered.push({
        ...edge,
        physicalDistanceMeters: edge.weight,
        weight:
          trafficAware && cost.isLive
            ? Math.max(1, Math.round(edge.weight * speedRatio))
            : edge.weight,
      });
    }
    dynamicAdjacency.set(nodeId, filtered);
  }

  return {
    nodes: baseGraph.nodes,
    adjacency: dynamicAdjacency,
    nodeCount: baseGraph.nodeCount,
    edgeCount: baseGraph.edgeCount,
  };
}

async function resolveEndpoint(endpoint) {
  if (endpoint?.locationId !== undefined && endpoint?.locationId !== null) {
    const loc = await prisma.location.findUnique({
      where: { id: endpoint.locationId },
      select: { id: true, name: true, latitude: true, longitude: true },
    });
    if (!loc) {
      throw createTrafficRouteError(
        `Location ID ${endpoint.locationId} was not found.`,
        404
      );
    }
    return {
      name: loc.name,
      latitude: Number(loc.latitude),
      longitude: Number(loc.longitude),
    };
  }

  const lat = Number(endpoint?.latitude);
  const lng = Number(endpoint?.longitude);
  if (!isValidCoordinatePair(lat, lng)) {
    throw createTrafficRouteError("Valid endpoint coordinates are required.", 400);
  }

  return {
    name: endpoint?.name || "Selected Point",
    latitude: lat,
    longitude: lng,
  };
}

export async function calculateTrafficAwareRoutes({
  origin,
  destination,
  algorithm = "astar",
  k = 3,
  similarityThreshold = 0.75,
  trafficAware = true,
  avoidClosures = true,
  maxSnapDistanceMeters = DEFAULT_MAX_SNAP_DISTANCE_METERS,
  weights,
} = {}) {
  const [originPoint, destinationPoint, baseGraph, trafficStatus] =
    await Promise.all([
      resolveEndpoint(origin),
      resolveEndpoint(destination),
      roadGraphService.getRoadGraph(),
      getTrafficDataStatus(),
    ]);

  if (baseGraph.nodeCount === 0 || baseGraph.edgeCount === 0) {
    throw createTrafficRouteError(
      "No road-network data is available in the database.",
      422
    );
  }

  const originSnap = findNearestRoadNode(
    baseGraph,
    originPoint.latitude,
    originPoint.longitude,
    maxSnapDistanceMeters
  );
  if (!originSnap) {
    throw createTrafficRouteError(
      `No road-network node found within ${maxSnapDistanceMeters}m of the starting location.`,
      422
    );
  }

  const destSnap = findNearestRoadNode(
    baseGraph,
    destinationPoint.latitude,
    destinationPoint.longitude,
    maxSnapDistanceMeters
  );
  if (!destSnap) {
    throw createTrafficRouteError(
      `No road-network node found within ${maxSnapDistanceMeters}m of the destination.`,
      422
    );
  }

  const now = new Date();
  const closuresByRoadId = new Map();
  if (avoidClosures) {
    const activeClosures = await getActiveRoadClosures({
      now,
      verifiedOnly: true,
    });
    for (const c of activeClosures) {
      if (isClosureCurrentlyActive(c, now)) {
        closuresByRoadId.set(c.roadId, c);
      }
    }
  }

  const trafficByRoadId = new Map();
  if (trafficAware && trafficStatus.available) {
    const latestSnapshot = await prisma.trafficSnapshot.findFirst({
      where: { isLatestValid: true },
      orderBy: { observedAt: "desc" },
      select: { id: true },
    });
    if (latestSnapshot) {
      const conditions = await prisma.roadTrafficCondition.findMany({
        where: { snapshotId: latestSnapshot.id },
      });
      for (const cond of conditions) {
        trafficByRoadId.set(cond.roadId, cond);
      }
    }
  }

  let dynamicGraph = buildDynamicGraphView(baseGraph, {
    trafficByRoadId,
    closuresByRoadId,
    trafficAware,
    avoidClosures,
    now,
  });

  if (trafficAware) {
    const verifiedHazards = await getVerifiedRoadHazards({ now });
    if (verifiedHazards.length > 0) {
      dynamicGraph = buildCommunityRoadCostOverlay(dynamicGraph, verifiedHazards, {
        now,
      });
    }
  }

  const altResult = findAlternativeRoutes(
    dynamicGraph,
    originSnap.node.id,
    destSnap.node.id,
    {
      k,
      similarityThreshold,
      algorithm,
    }
  );

  if (!altResult.found || altResult.routes.length === 0) {
    throw createTrafficRouteError(
      "No valid road path exists after applying active road closures.",
      404
    );
  }

  // Restore physical distances on edges and batch-load geometry
  const allRoadIds = new Set();
  for (const candidate of altResult.routes) {
    let physicalSum = 0;
    for (const edge of candidate.pathEdges) {
      if (edge.physicalDistanceMeters !== undefined) {
        edge.weight = edge.physicalDistanceMeters;
      }
      physicalSum += edge.weight;
      if (edge.roadId) allRoadIds.add(edge.roadId);
    }
    candidate.totalDistanceMeters = Math.round(physicalSum);
  }

  if (allRoadIds.size > 0) {
    const geomRows = await prisma.road.findMany({
      where: { id: { in: Array.from(allRoadIds) } },
      select: { id: true, geometry: true },
    });
    const geomMap = new Map(geomRows.map((r) => [r.id, r.geometry]));
    for (const candidate of altResult.routes) {
      for (const edge of candidate.pathEdges) {
        if (!edge.geometry && geomMap.has(edge.roadId)) {
          edge.geometry = geomMap.get(edge.roadId);
        }
      }
    }
  }

  const reconstructedList = altResult.routes.map((candidate) =>
    reconstructRoute(baseGraph, { ...candidate, algorithm })
  );

  const comparedRoutes = buildRouteComparison(
    reconstructedList,
    altResult.routes
  ).map((route, idx) => {
    const trafficMetrics = getTrafficAdjustedRouteCost(
      altResult.routes[idx].pathEdges,
      { trafficByRoadId, closuresByRoadId, trafficAware, avoidClosures, now }
    );
    return {
      ...route,
      staticEstimatedTimeSeconds: route.estimatedTimeSeconds,
      trafficAdjustedTimeSeconds: trafficMetrics.trafficAdjustedTimeSeconds,
      trafficAdjustedTimeMinutes: Math.max(
        1,
        Math.round(trafficMetrics.trafficAdjustedTimeSeconds / 60)
      ),
      hasLiveTraffic: trafficMetrics.hasLiveTraffic,
      heavilyCongestedCount: trafficMetrics.heavilyCongestedCount,
      closuresAvoidedCount: closuresByRoadId.size,
    };
  });

  const rankedRoutes = rankTrafficAwareRoutes(comparedRoutes, { weights });
  const recommendedRoute =
    rankedRoutes.find((r) => r.isRecommended) || rankedRoutes[0] || null;

  return {
    origin: {
      ...originPoint,
      snappedNodeId: originSnap.node.id,
      snapDistanceMeters: originSnap.snapDistanceMeters,
    },
    destination: {
      ...destinationPoint,
      snappedNodeId: destSnap.node.id,
      snapDistanceMeters: destSnap.snapDistanceMeters,
    },
    algorithm,
    trafficAware,
    avoidClosures,
    dataFreshness: {
      available: trafficStatus.available,
      isStale: trafficStatus.isStale,
      provider: trafficStatus.provider,
      lastSuccessfulRefresh: trafficStatus.lastSuccessfulRefresh,
    },
    routes: rankedRoutes,
    recommendedRoute,
    route: recommendedRoute,
  };
}
