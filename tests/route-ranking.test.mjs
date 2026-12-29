import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_RANKING_WEIGHTS,
  validateAndNormalizeWeights,
  calculateDistanceScore,
  calculateTravelTimeScore,
  calculateRoadQualityScore,
  calculateEcoScore,
  calculateRouteScore,
  rankAlternativeRoutes,
  getRecommendedRoute,
} from "../src/services/route-ranking.service.js";

// A. Shortest route receives highest distance score
test("A. Shortest route receives highest distance score", () => {
  const distances = [2000, 2500, 4000];
  const s1 = calculateDistanceScore(2000, distances);
  const s2 = calculateDistanceScore(2500, distances);
  const s3 = calculateDistanceScore(4000, distances);

  assert.equal(s1, 100);
  assert.ok(s1 > s2 && s2 > s3);
});

// B. Fastest route receives highest travel-time score
test("B. Fastest route receives highest travel-time score", () => {
  const times = [180, 240, 360];
  const t1 = calculateTravelTimeScore(180, times);
  const t2 = calculateTravelTimeScore(240, times);
  const t3 = calculateTravelTimeScore(360, times);

  assert.equal(t1, 100);
  assert.ok(t1 > t2 && t2 > t3);

  // Also works via segment-based estimateTravelTime fallback
  const routeObj = {
    segments: [{ roadType: "HIGHWAY", distanceMeters: 2500 }], // 180s
  };
  assert.equal(calculateTravelTimeScore(routeObj, times), 100);
});

// C. Better road composition affects road quality score
test("C. Better road composition yields higher roadQualityScore", () => {
  const arterialRoute = [
    { roadType: "ARTERIAL", distanceMeters: 1000 },
    { roadType: "SUB_ARTERIAL", distanceMeters: 1000 },
  ];
  const serviceRoute = [
    { roadType: "SERVICE_ROAD", distanceMeters: 1000 },
    { roadType: "LOCAL_STREET", distanceMeters: 1000 },
  ];

  const qArterial = calculateRoadQualityScore(arterialRoute);
  const qService = calculateRoadQualityScore(serviceRoute);
  assert.ok(qArterial > qService);
});

// D. Eco-friendly scoring works with valid road data
test("D. Eco-friendly scoring evaluates distance efficiency and road suitability", () => {
  const ecoFriendly = {
    distanceMeters: 2000,
    segments: [
      { roadType: "LOCAL_STREET", distanceMeters: 1000 },
      { roadType: "SHORTCUT", distanceMeters: 1000 },
    ],
  };
  const detourHighway = {
    distanceMeters: 3500,
    segments: [{ roadType: "HIGHWAY", distanceMeters: 3500 }],
  };

  const e1 = calculateEcoScore(ecoFriendly, 2000);
  const e2 = calculateEcoScore(detourHighway, 2000);
  assert.ok(e1 > e2);
  assert.ok(e1 <= 100 && e2 >= 0);
});

// E. Weighted scoring produces expected final score
test("E. Weighted scoring matches weighted sum formula", () => {
  const route = {
    routeId: "route-1",
    distanceMeters: 2000,
    estimatedTimeSeconds: 200,
    segments: [{ roadType: "ARTERIAL", distanceMeters: 2000 }],
  };

  const result = calculateRouteScore(route, {
    allDistances: [2000, 4000],
    allTimes: [200, 400],
    minDistanceMeters: 2000,
    weights: DEFAULT_RANKING_WEIGHTS,
  });

  const expectedTotal = Number(
    (
      result.distanceScore * 0.3 +
      result.travelTimeScore * 0.25 +
      result.roadQualityScore * 0.2 +
      result.ecoScore * 0.25
    ).toFixed(2)
  );

  assert.equal(result.totalScore, expectedTotal);
});

// F & G. Routes sorted by totalScore and recommended route identified
test("F/G. Routes are sorted descending by totalScore and rank 1 is recommended", () => {
  const routes = [
    {
      routeId: "route-slow-detour",
      label: "Alternative Route",
      distanceMeters: 4000,
      distanceKm: 4,
      estimatedTimeSeconds: 480,
      estimatedTimeMinutes: 8,
      segmentCount: 2,
      nodeCount: 3,
      coordinates: [],
      roadIds: [1, 2],
      nodeIds: [1, 2, 3],
      segments: [{ roadType: "SERVICE_ROAD", distanceMeters: 4000 }],
    },
    {
      routeId: "route-balanced",
      label: "Shortest Distance",
      distanceMeters: 2200,
      distanceKm: 2.2,
      estimatedTimeSeconds: 220,
      estimatedTimeMinutes: 4,
      segmentCount: 2,
      nodeCount: 3,
      coordinates: [],
      roadIds: [3, 4],
      nodeIds: [1, 4, 3],
      segments: [{ roadType: "ARTERIAL", distanceMeters: 2200 }],
    },
  ];

  const ranked = rankAlternativeRoutes(routes);
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].routeId, "route-balanced");
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[0].isRecommended, true);
  assert.ok(ranked[0].recommendationCategories.includes("Recommended Route"));
  assert.ok(ranked[0].recommendationCategories.includes("Shortest Distance"));
  assert.ok(ranked[0].recommendationCategories.includes("Fastest Estimated"));

  assert.equal(ranked[1].rank, 2);
  assert.equal(ranked[1].isRecommended, false);
  assert.equal(getRecommendedRoute(ranked).routeId, "route-balanced");
});

// H. Equal-score routes use deterministic tie-breaking
test("H. Equal-score routes use deterministic tie-breaking by routeId", () => {
  const base = {
    label: "Alternative Route",
    distanceMeters: 2000,
    distanceKm: 2,
    estimatedTimeSeconds: 240,
    estimatedTimeMinutes: 4,
    segmentCount: 1,
    nodeCount: 2,
    coordinates: [],
    roadIds: [1],
    nodeIds: [1, 2],
    segments: [{ roadType: "COLLECTOR", distanceMeters: 2000 }],
  };

  const ranked = rankAlternativeRoutes([
    { ...base, routeId: "route-b" },
    { ...base, routeId: "route-a" },
  ]);

  assert.equal(ranked[0].routeId, "route-a");
  assert.equal(ranked[1].routeId, "route-b");
});

// I. Missing road-type information handled safely
test("I. Missing road-type information falls back safely without NaN", () => {
  const ranked = rankAlternativeRoutes([
    {
      routeId: "route-unknown",
      label: "Shortest Distance",
      distanceMeters: 1500,
      distanceKm: 1.5,
      segments: [{ distanceMeters: 1500 }],
    },
  ]);

  assert.equal(Number.isFinite(ranked[0].roadQualityScore), true);
  assert.equal(Number.isFinite(ranked[0].ecoScore), true);
  assert.equal(Number.isFinite(ranked[0].totalScore), true);
});

// J. Empty route arrays handled safely
test("J. Empty or null route arrays return empty array and null recommendation", () => {
  assert.deepEqual(rankAlternativeRoutes([]), []);
  assert.deepEqual(rankAlternativeRoutes(null), []);
  assert.equal(getRecommendedRoute([]), null);
});

// K. Zero-distance and zero-time edge cases
test("K. Zero-distance and zero-time edge cases produce valid numeric scores", () => {
  const ranked = rankAlternativeRoutes([
    {
      routeId: "route-zero",
      label: "Shortest Distance",
      distanceMeters: 0,
      distanceKm: 0,
      estimatedTimeSeconds: 0,
      estimatedTimeMinutes: 0,
      segments: [],
    },
  ]);

  assert.equal(ranked[0].distanceScore, 100);
  assert.equal(ranked[0].travelTimeScore, 100);
  assert.equal(Number.isFinite(ranked[0].totalScore), true);
});

// L. Configurable weights validation
test("L. Configurable weights are validated and normalized", () => {
  const pct = validateAndNormalizeWeights({
    distance: 40,
    travelTime: 30,
    roadQuality: 10,
    eco: 20,
  });
  assert.equal(pct.distance, 0.4);
  assert.equal(pct.eco, 0.2);

  assert.throws(() =>
    validateAndNormalizeWeights({
      distance: 0.5,
      travelTime: 0.5,
      roadQuality: 0.5,
      eco: 0.5,
    })
  );

  assert.throws(() =>
    validateAndNormalizeWeights({
      distance: -0.1,
      travelTime: 0.5,
      roadQuality: 0.3,
      eco: 0.3,
    })
  );
});

// M. Existing Task 08 route properties remain unchanged
test("M. Existing Task 08 route properties are preserved verbatim", () => {
  const original = {
    routeId: "route-1",
    label: "Shortest Distance",
    distanceMeters: 5579,
    distanceKm: 5.58,
    estimatedTimeSeconds: 720,
    estimatedTimeMinutes: 12,
    segmentCount: 66,
    nodeCount: 67,
    visitedCount: 314,
    similarityScore: 1,
    coordinates: [[13.0067, 80.2206], [13.0012, 80.2565]],
    roadIds: [101, 102],
    nodeIds: [1, 2, 3],
    segments: [{ roadId: 101, roadType: "ARTERIAL", distanceMeters: 5579 }],
  };

  const [ranked] = rankAlternativeRoutes([original]);
  assert.equal(ranked.routeId, original.routeId);
  assert.equal(ranked.label, original.label);
  assert.equal(ranked.distanceMeters, original.distanceMeters);
  assert.equal(ranked.distanceKm, original.distanceKm);
  assert.equal(ranked.estimatedTimeMinutes, original.estimatedTimeMinutes);
  assert.equal(ranked.segmentCount, original.segmentCount);
  assert.deepEqual(ranked.roadIds, original.roadIds);
  assert.deepEqual(ranked.coordinates, original.coordinates);
});
