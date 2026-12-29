import prisma from "../../lib/prisma.js";
import { getPedestrianGraph } from "./pedestrian-graph.service.js";
import { roadGraphService } from "../road-graph.service.js";
import { runAStar } from "../algorithms/astar.service.js";
import { findAlternativeRoutes } from "../algorithms/alternative-routes.service.js";
import { reconstructRoute } from "../route-reconstruction.service.js";
import { findNearestRoadNode } from "../route.service.js";
import { detectPedestrianShortcuts } from "./shortcut-detection.service.js";
import { rankWalkingRoutes } from "./pedestrian-ranking.service.js";
import { isValidCoordinatePair } from "../../utils/location.utils.js";

export const DEFAULT_WALKING_SPEED_KMH = 5.0;
const DEFAULT_MAX_SNAP_DISTANCE_METERS = 1500;

function createWalkingError(publicMessage, statusCode) {
  const err = new Error(publicMessage);
  err.publicMessage = publicMessage;
  err.statusCode = statusCode;
  return err;
}

export function calculateWalkingDistance(pathEdges = []) {
  if (!Array.isArray(pathEdges)) return 0;
  return Math.round(
    pathEdges.reduce((sum, e) => sum + (Number(e?.weight) || 0), 0)
  );
}

/**
 * Estimates static walking duration from distance and configurable walking speed (~5 km/h).
 */
export function estimateWalkingTime(
  distanceMeters,
  speedKmh = DEFAULT_WALKING_SPEED_KMH
) {
  const dist = Number(distanceMeters);
  const speed = Number(speedKmh);
  if (!Number.isFinite(dist) || dist <= 0 || !Number.isFinite(speed) || speed <= 0) {
    return {
      estimatedTimeSeconds: 0,
      estimatedTimeMinutes: 0,
      speedKmh: DEFAULT_WALKING_SPEED_KMH,
    };
  }

  const seconds = Math.round(((dist / 1000) / speed) * 3600);
  const minutes = Math.max(1, Math.round(seconds / 60));

  return {
    estimatedTimeSeconds: seconds,
    estimatedTimeMinutes: minutes,
    speedKmh: speed,
  };
}

/**
 * Summarizes pedestrian infrastructure and surface composition for a path.
 */
export function getPedestrianRouteDetails(pathEdges = []) {
  const infrastructureBreakdown = {};
  const surfaceBreakdown = {};

  for (const edge of pathEdges) {
    const cat = edge.pedestrianCategory || "SHARED_LOCAL";
    const surf = edge.surfaceType || "UNKNOWN";
    const dist = Number(edge.weight || 0);

    infrastructureBreakdown[cat] =
      (infrastructureBreakdown[cat] || 0) + dist;
    surfaceBreakdown[surf] = (surfaceBreakdown[surf] || 0) + dist;
  }

  return {
    infrastructureBreakdown,
    surfaceBreakdown,
  };
}

async function resolveEndpoint(endpoint) {
  if (endpoint?.locationId !== undefined && endpoint?.locationId !== null) {
    const loc = await prisma.location.findUnique({
      where: { id: endpoint.locationId },
      select: { id: true, name: true, latitude: true, longitude: true },
    });
    if (!loc) {
      throw createWalkingError(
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
    throw createWalkingError("Valid endpoint coordinates are required.", 400);
  }

  return {
    name: endpoint?.name || "Selected Point",
    latitude: lat,
    longitude: lng,
  };
}

async function loadGeometriesForCandidates(candidates = []) {
  const allRoadIds = new Set();
  for (const c of candidates) {
    for (const e of c.pathEdges || []) {
      if (e.roadId) allRoadIds.add(e.roadId);
    }
  }
  if (allRoadIds.size === 0) return;

  const rows = await prisma.road.findMany({
    where: { id: { in: Array.from(allRoadIds) } },
    select: { id: true, geometry: true },
  });
  const geomMap = new Map(rows.map((r) => [r.id, r.geometry]));
  for (const c of candidates) {
    for (const e of c.pathEdges || []) {
      if (!e.geometry && geomMap.has(e.roadId)) {
        e.geometry = geomMap.get(e.roadId);
      }
    }
  }
}

export async function calculateWalkingRoute({
  origin,
  destination,
  maxSnapDistanceMeters = DEFAULT_MAX_SNAP_DISTANCE_METERS,
  walkingSpeedKmh = DEFAULT_WALKING_SPEED_KMH,
}) {
  const [originPoint, destinationPoint, pedGraph] = await Promise.all([
    resolveEndpoint(origin),
    resolveEndpoint(destination),
    getPedestrianGraph(),
  ]);

  if (pedGraph.nodeCount === 0 || pedGraph.edgeCount === 0) {
    throw createWalkingError(
      "No pedestrian-accessible road data is available in the database.",
      422
    );
  }

  const originSnap = findNearestRoadNode(
    pedGraph,
    originPoint.latitude,
    originPoint.longitude,
    maxSnapDistanceMeters
  );
  if (!originSnap) {
    throw createWalkingError(
      `No pedestrian node found within ${maxSnapDistanceMeters}m of the starting location.`,
      422
    );
  }

  const destSnap = findNearestRoadNode(
    pedGraph,
    destinationPoint.latitude,
    destinationPoint.longitude,
    maxSnapDistanceMeters
  );
  if (!destSnap) {
    throw createWalkingError(
      `No pedestrian node found within ${maxSnapDistanceMeters}m of the destination.`,
      422
    );
  }

  const result = runAStar(pedGraph, originSnap.node.id, destSnap.node.id);
  if (!result.found) {
    throw createWalkingError(
      "No valid pedestrian-accessible route exists between the selected points.",
      404
    );
  }

  await loadGeometriesForCandidates([result]);
  const reconstructed = reconstructRoute(pedGraph, result);
  const timeInfo = estimateWalkingTime(
    reconstructed.totalDistanceMeters,
    walkingSpeedKmh
  );
  const details = getPedestrianRouteDetails(result.pathEdges);

  return {
    ...reconstructed,
    ...timeInfo,
    ...details,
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
  };
}

export async function calculateAlternativeWalkingRoutes({
  origin,
  destination,
  k = 3,
  similarityThreshold = 0.75,
  maxSnapDistanceMeters = DEFAULT_MAX_SNAP_DISTANCE_METERS,
  walkingSpeedKmh = DEFAULT_WALKING_SPEED_KMH,
  weights,
}) {
  const [originPoint, destinationPoint, pedGraph] = await Promise.all([
    resolveEndpoint(origin),
    resolveEndpoint(destination),
    getPedestrianGraph(),
  ]);

  if (pedGraph.nodeCount === 0 || pedGraph.edgeCount === 0) {
    throw createWalkingError(
      "No pedestrian-accessible road data is available in the database.",
      422
    );
  }

  const originSnap = findNearestRoadNode(
    pedGraph,
    originPoint.latitude,
    originPoint.longitude,
    maxSnapDistanceMeters
  );
  if (!originSnap) {
    throw createWalkingError(
      `No pedestrian node found within ${maxSnapDistanceMeters}m of the starting location.`,
      422
    );
  }

  const destSnap = findNearestRoadNode(
    pedGraph,
    destinationPoint.latitude,
    destinationPoint.longitude,
    maxSnapDistanceMeters
  );
  if (!destSnap) {
    throw createWalkingError(
      `No pedestrian node found within ${maxSnapDistanceMeters}m of the destination.`,
      422
    );
  }

  const alt = findAlternativeRoutes(
    pedGraph,
    originSnap.node.id,
    destSnap.node.id,
    {
      k,
      similarityThreshold,
      algorithm: "astar",
    }
  );

  if (!alt.found || alt.routes.length === 0) {
    throw createWalkingError(
      "No valid pedestrian-accessible route exists between the selected points.",
      404
    );
  }

  // Compute ordinary vehicle road baseline for genuine shortcut savings comparison
  let baselineDistanceMeters = null;
  let baselineRoadIds = new Set();
  try {
    const roadGraph = await roadGraphService.getRoadGraph();
    if (roadGraph.nodes.has(originSnap.node.id) && roadGraph.nodes.has(destSnap.node.id)) {
      const baselineRes = runAStar(
        roadGraph,
        originSnap.node.id,
        destSnap.node.id
      );
      if (baselineRes.found) {
        baselineDistanceMeters = baselineRes.totalDistanceMeters;
        baselineRoadIds = new Set(baselineRes.pathEdges.map((e) => e.roadId));
      }
    }
  } catch {
    // Non-fatal: shortcut detection still works without baseline
  }

  await loadGeometriesForCandidates(alt.routes);

  const enrichedRoutes = alt.routes.map((candidate, idx) => {
    const reconstructed = reconstructRoute(pedGraph, {
      ...candidate,
      algorithm: "astar",
    });
    const timeInfo = estimateWalkingTime(
      reconstructed.totalDistanceMeters,
      walkingSpeedKmh
    );
    const details = getPedestrianRouteDetails(candidate.pathEdges);
    const shortcutSummary = detectPedestrianShortcuts(
      pedGraph,
      candidate.pathEdges,
      {
        baselineDistanceMeters,
        baselineRoadIds,
      }
    );

    const segmentsWithProfile = reconstructed.segments.map((seg, sIdx) => ({
      ...seg,
      pedestrianCategory:
        candidate.pathEdges[sIdx]?.pedestrianCategory || "SHARED_LOCAL",
      surfaceType: candidate.pathEdges[sIdx]?.surfaceType || "UNKNOWN",
    }));

    return {
      routeId: `walking-route-${idx + 1}`,
      distanceMeters: reconstructed.totalDistanceMeters,
      distanceKm: reconstructed.totalDistanceKm,
      estimatedTimeSeconds: timeInfo.estimatedTimeSeconds,
      estimatedTimeMinutes: timeInfo.estimatedTimeMinutes,
      walkingSpeedKmh: timeInfo.speedKmh,
      segmentCount: reconstructed.roadSegmentIds.length,
      nodeCount: reconstructed.nodeIds.length,
      visitedCount: reconstructed.visitedCount,
      coordinates: reconstructed.coordinates,
      roadIds: reconstructed.roadSegmentIds,
      nodeIds: reconstructed.nodeIds,
      segments: segmentsWithProfile,
      infrastructureBreakdown: details.infrastructureBreakdown,
      surfaceBreakdown: details.surfaceBreakdown,
      shortcutSummary,
    };
  });

  const rankedRoutes = rankWalkingRoutes(enrichedRoutes, { weights });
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
    mode: "walking",
    baselineRoadDistanceMeters: baselineDistanceMeters,
    routes: rankedRoutes,
    recommendedRoute,
  };
}
