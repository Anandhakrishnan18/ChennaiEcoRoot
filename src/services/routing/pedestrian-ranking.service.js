/**
 * Pedestrian route scoring and ranking service.
 * Evaluates walking distance, pedestrian infrastructure, surface metadata,
 * and route suitability without claiming verified safety.
 */

export const DEFAULT_WALKING_WEIGHTS = {
  distance: 0.35,
  infrastructure: 0.25,
  surface: 0.15,
  suitability: 0.25,
};

export const INFRASTRUCTURE_SCORES = {
  PREFERRED_PEDESTRIAN: 95,
  SHARED_LOCAL: 80,
  SHARED_COLLECTOR: 68,
  ARTERIAL_WITH_SIDEWALK: 72,
  ARTERIAL_SHARED: 45,
};

// Clearly distinguishes UNKNOWN (missing metadata = 60 neutral) from poor/unpaved (45)
export const SURFACE_SCORES = {
  PAVED: 90,
  ASPHALT: 88,
  CONCRETE: 88,
  COBBLESTONE: 75,
  UNKNOWN: 60,
  GRAVEL: 45,
  UNPAVED: 42,
};

function roundScore(val) {
  if (typeof val !== "number" || !Number.isFinite(val)) return 0;
  return Math.min(100, Math.max(0, Number(val.toFixed(2))));
}

export function validateWalkingWeights(weights = DEFAULT_WALKING_WEIGHTS) {
  const keys = ["distance", "infrastructure", "surface", "suitability"];
  const raw = {};
  let sum = 0;

  for (const key of keys) {
    const v = Number(weights?.[key]);
    if (!Number.isFinite(v) || v < 0) {
      throw new Error(`Invalid walking weight for "${key}".`);
    }
    raw[key] = v;
    sum += v;
  }

  if (Math.abs(sum - 1) <= 0.001) return raw;
  if (Math.abs(sum - 100) <= 0.1) {
    return {
      distance: raw.distance / 100,
      infrastructure: raw.infrastructure / 100,
      surface: raw.surface / 100,
      suitability: raw.suitability / 100,
    };
  }
  throw new Error(`Walking weights must sum to 1.0 (or 100%). Received: ${sum}`);
}

export function calculateWalkingDistanceScore(distanceMeters, allDistances = []) {
  const dist = Number(distanceMeters);
  if (!Number.isFinite(dist) || dist < 0) return 0;
  if (dist === 0) return 100;

  const valid = allDistances.map(Number).filter((d) => Number.isFinite(d) && d > 0);
  const minDist = valid.length > 0 ? Math.min(...valid) : dist;
  return roundScore((minDist / dist) * 100);
}

export function calculateWalkingInfrastructureScore(segments = []) {
  if (!Array.isArray(segments) || segments.length === 0) return 60;

  let weightedSum = 0;
  let totalWeight = 0;

  for (const seg of segments) {
    const cat = seg?.pedestrianCategory || "SHARED_LOCAL";
    const score = INFRASTRUCTURE_SCORES[cat] ?? 65;
    const dist = Number(seg?.distanceMeters ?? seg?.weight ?? 0);
    const weight = Number.isFinite(dist) && dist > 0 ? dist : 1;
    weightedSum += score * weight;
    totalWeight += weight;
  }

  return totalWeight > 0 ? roundScore(weightedSum / totalWeight) : 60;
}

export function calculateSurfaceScore(segments = []) {
  if (!Array.isArray(segments) || segments.length === 0) {
    return SURFACE_SCORES.UNKNOWN;
  }

  let weightedSum = 0;
  let totalWeight = 0;

  for (const seg of segments) {
    const surf = String(seg?.surfaceType || "UNKNOWN").toUpperCase();
    const score = SURFACE_SCORES[surf] ?? SURFACE_SCORES.UNKNOWN;
    const dist = Number(seg?.distanceMeters ?? seg?.weight ?? 0);
    const weight = Number.isFinite(dist) && dist > 0 ? dist : 1;
    weightedSum += score * weight;
    totalWeight += weight;
  }

  return totalWeight > 0
    ? roundScore(weightedSum / totalWeight)
    : SURFACE_SCORES.UNKNOWN;
}

export function calculatePedestrianSuitabilityScore(route) {
  const infraScore = calculateWalkingInfrastructureScore(route?.segments || []);
  const surfaceScore = calculateSurfaceScore(route?.segments || []);
  const shortcutBonus =
    (route?.shortcutSummary?.totalSavedMeters || 0) > 0 ? 5 : 0;

  return roundScore(infraScore * 0.7 + surfaceScore * 0.3 + shortcutBonus);
}

export function rankWalkingRoutes(routes = [], options = {}) {
  if (!Array.isArray(routes) || routes.length === 0) {
    return [];
  }

  const weights = validateWalkingWeights(
    options.weights || DEFAULT_WALKING_WEIGHTS
  );
  const allDistances = routes.map((r) => Number(r?.distanceMeters ?? 0));
  const positiveDistances = allDistances.filter((d) => Number.isFinite(d) && d > 0);
  const minDistance =
    positiveDistances.length > 0 ? Math.min(...positiveDistances) : 0;

  const scored = routes.map((route) => {
    const distanceScore = calculateWalkingDistanceScore(
      route.distanceMeters,
      allDistances
    );
    const infrastructureScore = calculateWalkingInfrastructureScore(
      route.segments || []
    );
    const surfaceScore = calculateSurfaceScore(route.segments || []);
    const pedestrianSuitabilityScore =
      calculatePedestrianSuitabilityScore(route);

    const totalScore = roundScore(
      distanceScore * weights.distance +
        infrastructureScore * weights.infrastructure +
        surfaceScore * weights.surface +
        pedestrianSuitabilityScore * weights.suitability
    );

    return {
      ...route,
      distanceScore,
      infrastructureScore,
      surfaceScore,
      pedestrianSuitabilityScore,
      totalScore,
    };
  });

  const maxInfraScore = Math.max(...scored.map((r) => r.infrastructureScore));

  // Deterministic tie-breaking: totalScore desc -> infra desc -> distance asc -> routeId asc
  scored.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.infrastructureScore !== a.infrastructureScore) {
      return b.infrastructureScore - a.infrastructureScore;
    }
    if (a.distanceMeters !== b.distanceMeters) {
      return a.distanceMeters - b.distanceMeters;
    }
    return String(a.routeId || "").localeCompare(String(b.routeId || ""));
  });

  return scored.map((route, idx) => {
    const rank = idx + 1;
    const isRecommended = rank === 1;
    const categories = [];

    if (isRecommended) categories.push("Recommended Walking Route");
    if (
      (minDistance === 0 && route.distanceMeters === 0) ||
      (minDistance > 0 && route.distanceMeters === minDistance)
    ) {
      categories.push("Shortest Walking Route");
    }
    if (route.infrastructureScore === maxInfraScore) {
      categories.push("Best Pedestrian Infrastructure");
    }
    if (!isRecommended) categories.push("Alternative Walking Route");

    return {
      ...route,
      rank,
      isRecommended,
      recommendationCategories: categories,
    };
  });
}
