import { estimateTravelTime } from "./route-comparison.service.js";

/**
 * Default configurable weights (sum = 1.0 / 100%).
 */
export const DEFAULT_RANKING_WEIGHTS = {
  distance: 0.3,
  travelTime: 0.25,
  roadQuality: 0.2,
  eco: 0.25,
};

/**
 * Configurable road-type quality scores (0-100).
 */
export const ROAD_QUALITY_SCORES = {
  ARTERIAL: 85,
  SUB_ARTERIAL: 82,
  HIGHWAY: 80,
  COLLECTOR: 78,
  LOCAL_STREET: 70,
  SHORTCUT: 68,
  PEDESTRIAN_PATH: 65,
  SERVICE_ROAD: 58,
};

/**
 * Configurable road-type eco-suitability scores (0-100).
 * Heuristic suitability only — does not represent measured carbon emissions.
 */
export const ROAD_ECO_SUITABILITY_SCORES = {
  PEDESTRIAN_PATH: 95,
  SHORTCUT: 84,
  LOCAL_STREET: 80,
  COLLECTOR: 76,
  SUB_ARTERIAL: 74,
  ARTERIAL: 70,
  SERVICE_ROAD: 62,
  HIGHWAY: 58,
};

const FALLBACK_QUALITY_SCORE = 60;
const FALLBACK_ECO_SCORE = 65;

function roundScore(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Number(value.toFixed(2))));
}

/**
 * Validates and normalizes ranking weights (accepts fractions summing to 1.0
 * or percentages summing to 100). Throws an error if invalid.
 */
export function validateAndNormalizeWeights(weights = DEFAULT_RANKING_WEIGHTS) {
  const keys = ["distance", "travelTime", "roadQuality", "eco"];
  const raw = {};
  let sum = 0;

  for (const key of keys) {
    const val = Number(weights?.[key]);
    if (!Number.isFinite(val) || val < 0) {
      throw new Error(`Invalid ranking weight for "${key}".`);
    }
    raw[key] = val;
    sum += val;
  }

  if (Math.abs(sum - 1) <= 0.001) {
    return raw;
  }

  if (Math.abs(sum - 100) <= 0.1) {
    return {
      distance: raw.distance / 100,
      travelTime: raw.travelTime / 100,
      roadQuality: raw.roadQuality / 100,
      eco: raw.eco / 100,
    };
  }

  throw new Error(
    `Ranking weights must sum to 1.0 (or 100%). Received sum: ${sum}.`
  );
}

/**
 * A. Distance Score (0-100): prefers shorter total distance.
 */
export function calculateDistanceScore(distanceMeters, allDistances = []) {
  const dist = Number(distanceMeters);
  if (!Number.isFinite(dist) || dist < 0) return 0;

  const valid = allDistances
    .map(Number)
    .filter((d) => Number.isFinite(d) && d > 0);

  if (dist === 0) {
    return valid.length === 0 ? 100 : 100;
  }

  const minDist = valid.length > 0 ? Math.min(...valid) : dist;
  return roundScore((minDist / dist) * 100);
}

/**
 * B. Estimated Travel-Time Score (0-100): prefers lower estimated duration.
 * Reuses estimateTravelTime() when estimatedTimeSeconds is not already present.
 */
export function calculateTravelTimeScore(routeOrSeconds, allTimes = []) {
  let seconds;
  if (typeof routeOrSeconds === "number") {
    seconds = routeOrSeconds;
  } else if (
    routeOrSeconds &&
    typeof routeOrSeconds.estimatedTimeSeconds === "number" &&
    Number.isFinite(routeOrSeconds.estimatedTimeSeconds)
  ) {
    seconds = routeOrSeconds.estimatedTimeSeconds;
  } else {
    const est = estimateTravelTime(routeOrSeconds?.segments || []);
    seconds = est.estimatedTimeSeconds;
  }

  if (!Number.isFinite(seconds) || seconds < 0) return 0;

  const valid = allTimes
    .map(Number)
    .filter((t) => Number.isFinite(t) && t > 0);

  if (seconds === 0) {
    return 100;
  }

  const minTime = valid.length > 0 ? Math.min(...valid) : seconds;
  return roundScore((minTime / seconds) * 100);
}

/**
 * C. Road Composition / Quality Score (0-100): distance-weighted average
 * across RoadType classifications.
 */
export function calculateRoadQualityScore(segments = []) {
  if (!Array.isArray(segments) || segments.length === 0) {
    return FALLBACK_QUALITY_SCORE;
  }

  let weightedSum = 0;
  let totalWeight = 0;

  for (const seg of segments) {
    const score =
      ROAD_QUALITY_SCORES[seg?.roadType] ?? FALLBACK_QUALITY_SCORE;
    const dist = Number(seg?.distanceMeters ?? seg?.weight ?? 0);
    const weight = Number.isFinite(dist) && dist > 0 ? dist : 1;
    weightedSum += score * weight;
    totalWeight += weight;
  }

  if (totalWeight <= 0) return FALLBACK_QUALITY_SCORE;
  return roundScore(weightedSum / totalWeight);
}

/**
 * D. Eco-Friendly Suitability Score (0-100): combines distance efficiency (50%)
 * and road-type eco suitability (50%). Not a carbon-emission measurement.
 */
export function calculateEcoScore(route, minDistanceMeters = null) {
  const dist = Number(route?.distanceMeters ?? 0);
  const segments = Array.isArray(route?.segments) ? route.segments : [];

  let distanceEfficiency = 100;
  if (Number.isFinite(dist) && dist > 0) {
    const minDist =
      Number.isFinite(minDistanceMeters) && minDistanceMeters > 0
        ? minDistanceMeters
        : dist;
    distanceEfficiency = Math.min(100, (minDist / dist) * 100);
  } else if (!Number.isFinite(dist) || dist < 0) {
    distanceEfficiency = 0;
  }

  let roadEcoScore = FALLBACK_ECO_SCORE;
  if (segments.length > 0) {
    let weightedSum = 0;
    let totalWeight = 0;
    for (const seg of segments) {
      const score =
        ROAD_ECO_SUITABILITY_SCORES[seg?.roadType] ?? FALLBACK_ECO_SCORE;
      const segDist = Number(seg?.distanceMeters ?? seg?.weight ?? 0);
      const weight = Number.isFinite(segDist) && segDist > 0 ? segDist : 1;
      weightedSum += score * weight;
      totalWeight += weight;
    }
    if (totalWeight > 0) {
      roadEcoScore = weightedSum / totalWeight;
    }
  }

  return roundScore(distanceEfficiency * 0.5 + roadEcoScore * 0.5);
}

/**
 * Calculates the weighted multi-criteria score for a single route.
 */
export function calculateRouteScore(
  route,
  {
    allDistances = [],
    allTimes = [],
    minDistanceMeters = null,
    weights = DEFAULT_RANKING_WEIGHTS,
  } = {}
) {
  const normalizedWeights = validateAndNormalizeWeights(weights);

  const distanceScore = calculateDistanceScore(
    route?.distanceMeters ?? 0,
    allDistances
  );
  const travelTimeScore = calculateTravelTimeScore(route, allTimes);
  const roadQualityScore = calculateRoadQualityScore(route?.segments || []);
  const ecoScore = calculateEcoScore(route, minDistanceMeters);

  const totalScore = roundScore(
    distanceScore * normalizedWeights.distance +
      travelTimeScore * normalizedWeights.travelTime +
      roadQualityScore * normalizedWeights.roadQuality +
      ecoScore * normalizedWeights.eco
  );

  return {
    distanceScore,
    travelTimeScore,
    roadQualityScore,
    ecoScore,
    totalScore,
  };
}

/**
 * Ranks all valid alternative routes by totalScore descending with
 * deterministic tie-breaking and multi-category classification.
 */
export function rankAlternativeRoutes(routes = [], options = {}) {
  if (!Array.isArray(routes) || routes.length === 0) {
    return [];
  }

  const weights = validateAndNormalizeWeights(
    options.weights || DEFAULT_RANKING_WEIGHTS
  );

  const enrichedTimes = routes.map((r) => {
    if (
      typeof r?.estimatedTimeSeconds === "number" &&
      Number.isFinite(r.estimatedTimeSeconds)
    ) {
      return r.estimatedTimeSeconds;
    }
    return estimateTravelTime(r?.segments || []).estimatedTimeSeconds;
  });

  const allDistances = routes.map((r) => Number(r?.distanceMeters ?? 0));
  const positiveDistances = allDistances.filter(
    (d) => Number.isFinite(d) && d > 0
  );
  const minDistanceMeters =
    positiveDistances.length > 0 ? Math.min(...positiveDistances) : 0;

  const positiveTimes = enrichedTimes.filter(
    (t) => Number.isFinite(t) && t > 0
  );
  const minTimeSeconds =
    positiveTimes.length > 0 ? Math.min(...positiveTimes) : 0;

  const scored = routes.map((route, idx) => {
    const scores = calculateRouteScore(route, {
      allDistances,
      allTimes: enrichedTimes,
      minDistanceMeters,
      weights,
    });

    return {
      ...route,
      estimatedTimeSeconds: enrichedTimes[idx],
      ...scores,
    };
  });

  const maxEcoScore = Math.max(...scored.map((r) => r.ecoScore));

  // Deterministic sort: totalScore desc -> ecoScore desc -> distance asc -> time asc -> routeId asc
  scored.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.ecoScore !== a.ecoScore) return b.ecoScore - a.ecoScore;
    if (a.distanceMeters !== b.distanceMeters) {
      return a.distanceMeters - b.distanceMeters;
    }
    if (a.estimatedTimeSeconds !== b.estimatedTimeSeconds) {
      return a.estimatedTimeSeconds - b.estimatedTimeSeconds;
    }
    return String(a.routeId || "").localeCompare(String(b.routeId || ""));
  });

  return scored.map((route, idx) => {
    const rank = idx + 1;
    const isRecommended = rank === 1;
    const categories = [];

    if (isRecommended) {
      categories.push("Recommended Route");
    }
    if (
      (minDistanceMeters === 0 && route.distanceMeters === 0) ||
      (minDistanceMeters > 0 && route.distanceMeters === minDistanceMeters)
    ) {
      categories.push("Shortest Distance");
    }
    if (
      (minTimeSeconds === 0 && route.estimatedTimeSeconds === 0) ||
      (minTimeSeconds > 0 && route.estimatedTimeSeconds === minTimeSeconds)
    ) {
      categories.push("Fastest Estimated");
    }
    if (route.ecoScore === maxEcoScore) {
      categories.push("Most Eco-Friendly");
    }
    if (!isRecommended) {
      categories.push("Alternative Route");
    }

    return {
      ...route,
      rank,
      isRecommended,
      recommendationCategories: categories,
    };
  });
}

/**
 * Returns the top-ranked recommended route from a ranked route list.
 */
export function getRecommendedRoute(rankedRoutes = []) {
  if (!Array.isArray(rankedRoutes) || rankedRoutes.length === 0) {
    return null;
  }
  return rankedRoutes.find((r) => r.isRecommended) || rankedRoutes[0];
}

/**
 * Separate traffic-aware ranking profile (leaves Task 09 default weights unchanged).
 */
export const DEFAULT_TRAFFIC_RANKING_WEIGHTS = {
  distance: 0.25,
  travelTime: 0.35,
  roadQuality: 0.2,
  eco: 0.2,
};

export function rankTrafficAwareRoutes(routes = [], options = {}) {
  if (!Array.isArray(routes) || routes.length === 0) return [];

  const weights = options.weights
    ? validateAndNormalizeWeights(options.weights)
    : DEFAULT_TRAFFIC_RANKING_WEIGHTS;

  // Use trafficAdjustedTimeSeconds for travelTime scoring while preserving staticEstimatedTimeSeconds
  const withTrafficTime = routes.map((r) => ({
    ...r,
    estimatedTimeSeconds:
      typeof r.trafficAdjustedTimeSeconds === "number"
        ? r.trafficAdjustedTimeSeconds
        : r.estimatedTimeSeconds,
  }));

  const ranked = rankAlternativeRoutes(withTrafficTime, { weights });

  return ranked.map((r) => ({
    ...r,
    estimatedTimeSeconds: r.staticEstimatedTimeSeconds ?? r.estimatedTimeSeconds,
  }));
}
