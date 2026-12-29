import test from "node:test";
import assert from "node:assert/strict";
import {
  isPedestrianAccessible,
  getPedestrianAccess,
  classifyPedestrianPath,
} from "../src/services/routing/pedestrian-profile.service.js";
import { buildPedestrianGraph } from "../src/services/routing/pedestrian-graph.service.js";
import {
  detectPedestrianShortcuts,
  calculateShortcutSavings,
  validateShortcutConnectivity,
} from "../src/services/routing/shortcut-detection.service.js";
import {
  calculateWalkingDistance,
  estimateWalkingTime,
} from "../src/services/routing/pedestrian-routing.service.js";
import {
  calculateSurfaceScore,
  rankWalkingRoutes,
} from "../src/services/routing/pedestrian-ranking.service.js";
import { runAStar } from "../src/services/algorithms/astar.service.js";
import { findAlternativeRoutes } from "../src/services/algorithms/alternative-routes.service.js";
import { isValidCoordinatePair } from "../src/utils/location.utils.js";

// A & B. Valid footway and pedestrian path included
test("A/B. Valid footway and pedestrian path are included and preferred", () => {
  const footway = { id: 1, osmHighwayTag: "footway", distanceMeters: 200, isAccessible: true };
  const ped = { id: 2, osmHighwayTag: "pedestrian", distanceMeters: 300, isAccessible: true };

  assert.equal(isPedestrianAccessible(footway), true);
  assert.equal(isPedestrianAccessible(ped), true);
  assert.equal(classifyPedestrianPath(footway), "PREFERRED_PEDESTRIAN");
  assert.equal(classifyPedestrianPath(ped), "PREFERRED_PEDESTRIAN");
});

// C, D, E. Explicit foot=no, access=no, and motorways rejected
test("C/D/E. foot=no, access=no, and motorways are excluded", () => {
  assert.equal(
    isPedestrianAccessible({
      id: 1,
      osmHighwayTag: "path",
      osmTags: { foot: "no" },
      distanceMeters: 100,
      isAccessible: true,
    }),
    false
  );
  assert.equal(
    isPedestrianAccessible({
      id: 2,
      osmHighwayTag: "service",
      osmTags: { access: "no" },
      distanceMeters: 100,
      isAccessible: true,
    }),
    false
  );
  assert.equal(
    isPedestrianAccessible({
      id: 3,
      osmHighwayTag: "motorway",
      distanceMeters: 500,
      isAccessible: true,
    }),
    false
  );
});

// F & G. Residential pedestrian connections and bidirectional walking on vehicle one-way
test("F/G. Residential roads are accessible and vehicle one-way allows bidirectional walking", () => {
  const resRoad = {
    id: 1,
    osmHighwayTag: "residential",
    isOneWay: true,
    distanceMeters: 250,
    isAccessible: true,
  };
  const access = getPedestrianAccess(resRoad);
  assert.equal(access.accessible, true);
  assert.equal(access.bidirectional, true);

  const pedOneWay = {
    id: 2,
    osmHighwayTag: "footway",
    osmTags: { "oneway:foot": "yes" },
    distanceMeters: 150,
    isAccessible: true,
  };
  const pedAccess = getPedestrianAccess(pedOneWay);
  assert.equal(pedAccess.forwardAllowed, true);
  assert.equal(pedAccess.reverseAllowed, false);
});

// H, I, J, K, L. Genuine shortcut detection, disconnected rejection, savings, walking distance & time
test("H/I/J/K/L. Shortcut detection, connectivity check, savings, and 5 km/h walking time", () => {
  const nodes = [
    { id: 1, latitude: 13.080, longitude: 80.270, isActive: true },
    { id: 2, latitude: 13.084, longitude: 80.274, isActive: true },
    { id: 3, latitude: 13.082, longitude: 80.272, isActive: true },
  ];
  const roads = [
    {
      id: 10,
      name: "One-Way Arterial",
      fromNodeId: 2,
      toNodeId: 1,
      distanceMeters: 1200,
      osmHighwayTag: "secondary",
      roadType: "ARTERIAL",
      isOneWay: true,
      isAccessible: true,
    },
    {
      id: 11,
      name: "Pedestrian Lane",
      fromNodeId: 1,
      toNodeId: 3,
      distanceMeters: 450,
      osmHighwayTag: "footway",
      roadType: "PEDESTRIAN_PATH",
      isOneWay: false,
      isAccessible: true,
    },
    {
      id: 12,
      name: "Connecting Footway",
      fromNodeId: 3,
      toNodeId: 2,
      distanceMeters: 350,
      osmHighwayTag: "footway",
      roadType: "PEDESTRIAN_PATH",
      isOneWay: false,
      isAccessible: true,
    },
  ];

  const pedGraph = buildPedestrianGraph(nodes, roads);
  const res = runAStar(pedGraph, 1, 2);
  assert.equal(res.found, true);

  const walkDist = calculateWalkingDistance(res.pathEdges);
  assert.equal(walkDist, 800);

  const time = estimateWalkingTime(1000, 5.0);
  assert.equal(time.estimatedTimeSeconds, 720);
  assert.equal(time.estimatedTimeMinutes, 12);

  const savings = calculateShortcutSavings(800, 1200);
  assert.equal(savings.savedMeters, 400);
  assert.equal(savings.savedPercent, 33.33);
  assert.equal(savings.isMeaningful, true);

  const detected = detectPedestrianShortcuts(pedGraph, res.pathEdges, {
    baselineDistanceMeters: 1200,
    baselineRoadIds: new Set([10]),
  });
  assert.ok(detected.shortcuts.length >= 1);
  assert.equal(detected.totalSavedMeters, 400);

  // Disconnected shortcut rejected
  assert.equal(
    validateShortcutConnectivity(pedGraph, [
      { fromNodeId: 1, toNodeId: 2, roadId: 999 },
    ]),
    false
  );
});

// M & N. Alternative walking routes generated and deduplicated
test("M/N. Alternative walking routes are generated without duplicates", () => {
  const nodes = [
    { id: 1, latitude: 13.080, longitude: 80.270, isActive: true },
    { id: 2, latitude: 13.083, longitude: 80.272, isActive: true },
    { id: 3, latitude: 13.082, longitude: 80.276, isActive: true },
    { id: 4, latitude: 13.087, longitude: 80.278, isActive: true },
  ];
  const roads = [
    { id: 1, fromNodeId: 1, toNodeId: 2, distanceMeters: 400, osmHighwayTag: "footway", isAccessible: true },
    { id: 2, fromNodeId: 2, toNodeId: 4, distanceMeters: 450, osmHighwayTag: "footway", isAccessible: true },
    { id: 3, fromNodeId: 1, toNodeId: 3, distanceMeters: 500, osmHighwayTag: "residential", isAccessible: true },
    { id: 4, fromNodeId: 3, toNodeId: 4, distanceMeters: 500, osmHighwayTag: "residential", isAccessible: true },
  ];
  const pedGraph = buildPedestrianGraph(nodes, roads);
  const alt = findAlternativeRoutes(pedGraph, 1, 4, { k: 3, algorithm: "astar" });
  assert.equal(alt.found, true);
  assert.equal(alt.routes.length, 2);
});

// O, P, Q, R. Surface missing vs poor, deterministic ranking, invalid coords, empty array
test("O/P/Q/R. Surface scoring, deterministic ranking, invalid coords, and empty array", () => {
  const unknownSurface = calculateSurfaceScore([
    { surfaceType: "UNKNOWN", distanceMeters: 500 },
  ]);
  const unpavedSurface = calculateSurfaceScore([
    { surfaceType: "UNPAVED", distanceMeters: 500 },
  ]);
  assert.ok(unknownSurface > unpavedSurface);

  const ranked = rankWalkingRoutes([
    {
      routeId: "w-2",
      distanceMeters: 1000,
      segments: [{ pedestrianCategory: "ARTERIAL_SHARED", surfaceType: "UNKNOWN", distanceMeters: 1000 }],
    },
    {
      routeId: "w-1",
      distanceMeters: 1000,
      segments: [{ pedestrianCategory: "PREFERRED_PEDESTRIAN", surfaceType: "PAVED", distanceMeters: 1000 }],
    },
  ]);
  assert.equal(ranked[0].routeId, "w-1");
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[0].isRecommended, true);

  assert.deepEqual(rankWalkingRoutes([]), []);
  assert.equal(isValidCoordinatePair(200, 80.2), false);
});
