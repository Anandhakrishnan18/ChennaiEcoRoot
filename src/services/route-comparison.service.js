import { computeRouteSimilarity } from "./algorithms/alternative-routes.service.js";

/**
 * Documented conservative default speeds (km/h) by road classification
 * for static estimated travel time (non-traffic-aware).
 */
export const DEFAULT_ROAD_SPEED_KMH = {
  HIGHWAY: 50,
  ARTERIAL: 35,
  SUB_ARTERIAL: 30,
  COLLECTOR: 25,
  LOCAL_STREET: 20,
  SHORTCUT: 18,
  SERVICE_ROAD: 15,
  PEDESTRIAN_PATH: 5,
};

const FALLBACK_SPEED_KMH = 20;

/**
 * Calculates estimated travel time (seconds & minutes) from road-segment
 * distances and conservative road-type speed assumptions.
 */
export function estimateTravelTime(pathEdges = []) {
  if (!Array.isArray(pathEdges) || pathEdges.length === 0) {
    return { estimatedTimeSeconds: 0, estimatedTimeMinutes: 0 };
  }

  let totalSeconds = 0;
  for (const edge of pathEdges) {
    const speedKmh =
      DEFAULT_ROAD_SPEED_KMH[edge.roadType] || FALLBACK_SPEED_KMH;
    const distanceKm = Number(edge.weight || 0) / 1000;
    totalSeconds += (distanceKm / speedKmh) * 3600;
  }

  const estimatedTimeSeconds = Math.round(totalSeconds);
  const estimatedTimeMinutes = Math.max(
    1,
    Math.round(estimatedTimeSeconds / 60)
  );

  return { estimatedTimeSeconds, estimatedTimeMinutes };
}

/**
 * Enriches reconstructed routes with estimated travel time, similarity scores,
 * and accurate classification labels (Shortest Distance, Fastest Estimated, Alternative Route).
 */
export function buildRouteComparison(reconstructedRoutes = [], rawCandidates = []) {
  if (!reconstructedRoutes.length) return [];

  let minDistance = Infinity;
  let minTimeSeconds = Infinity;

  const enriched = reconstructedRoutes.map((route, idx) => {
    const rawEdges = rawCandidates[idx]?.pathEdges || [];
    const { estimatedTimeSeconds, estimatedTimeMinutes } =
      estimateTravelTime(rawEdges);

    if (route.totalDistanceMeters < minDistance) {
      minDistance = route.totalDistanceMeters;
    }
    if (estimatedTimeSeconds < minTimeSeconds) {
      minTimeSeconds = estimatedTimeSeconds;
    }

    const similarityVsPrimary =
      idx === 0
        ? 1
        : computeRouteSimilarity(rawEdges, rawCandidates[0]?.pathEdges || []);

    return {
      routeId: `route-${idx + 1}`,
      label: "Alternative Route",
      distanceMeters: route.totalDistanceMeters,
      distanceKm: route.totalDistanceKm,
      estimatedTimeSeconds,
      estimatedTimeMinutes,
      segmentCount: route.roadSegmentIds.length,
      nodeCount: route.nodeIds.length,
      visitedCount: route.visitedCount ?? null,
      similarityScore: similarityVsPrimary,
      coordinates: route.coordinates,
      roadIds: route.roadSegmentIds,
      nodeIds: route.nodeIds,
      segments: route.segments,
    };
  });

  // Assign labels strictly when criteria are met without duplicating labels
  let shortestAssigned = false;
  let fastestAssigned = false;

  for (const item of enriched) {
    if (!shortestAssigned && item.distanceMeters === minDistance) {
      item.label = "Shortest Distance";
      shortestAssigned = true;
      if (item.estimatedTimeSeconds === minTimeSeconds) {
        fastestAssigned = true;
      }
    } else if (!fastestAssigned && item.estimatedTimeSeconds === minTimeSeconds) {
      item.label = "Fastest Estimated";
      fastestAssigned = true;
    } else {
      item.label = "Alternative Route";
    }
  }

  return enriched;
}
