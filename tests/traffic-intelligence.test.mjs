import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateSpeedRatio,
  calculateCongestionLevel,
  classifyTrafficCondition,
  TRAFFIC_CLASSIFICATIONS,
} from "../src/services/traffic/traffic-classification.service.js";
import {
  calculateTrafficAdjustedSpeed,
  calculateTrafficAdjustedTravelTime,
  calculateDynamicEdgeCost,
  isTrafficConditionFresh,
} from "../src/services/traffic/traffic-cost.service.js";
import {
  normalizeTrafficResponse,
  matchTrafficToRoadSegments,
} from "../src/services/traffic/traffic-ingestion.service.js";
import { isClosureCurrentlyActive } from "../src/services/traffic/road-closure.service.js";
import { buildDynamicGraphView } from "../src/services/traffic/traffic-routing.service.js";
import { findAlternativeRoutes } from "../src/services/algorithms/alternative-routes.service.js";
import { VALID_INCIDENT_TYPES } from "../src/services/traffic/traffic-incident.service.js";
import { createTrafficProvider } from "../src/services/traffic/providers/traffic-provider.factory.js";

function createGraph(nodeList, edgeList) {
  const nodes = new Map();
  const adjacency = new Map();
  for (const n of nodeList) {
    nodes.set(n.id, n);
    adjacency.set(n.id, []);
  }
  for (const e of edgeList) {
    const forward = {
      roadId: e.id,
      name: e.name || `Road ${e.id}`,
      fromNodeId: e.from,
      toNodeId: e.to,
      weight: e.distance,
      roadType: e.roadType || "ARTERIAL",
      geometry: null,
      isOneWay: Boolean(e.isOneWay),
      reversed: false,
    };
    adjacency.get(e.from).push(forward);
    if (!e.isOneWay) {
      adjacency.get(e.to).push({
        ...forward,
        fromNodeId: e.to,
        toNodeId: e.from,
        reversed: true,
      });
    }
  }
  return { nodes, adjacency, nodeCount: nodes.size, edgeCount: edgeList.length };
}

// A, B, T. Normalization, invalid response rejection, and deduplication
test("A/B/T. Normalizes valid traffic, rejects invalid payloads, deduplicates matches", () => {
  const normalized = normalizeTrafficResponse("tomtom", [
    { latitude: 13.0827, longitude: 80.2707, currentSpeedKmh: 40, freeFlowSpeedKmh: 50, confidence: 0.9 },
    { latitude: 200, longitude: 80.27, currentSpeedKmh: 30, freeFlowSpeedKmh: 50 }, // invalid lat
    { latitude: 13.0827, longitude: 80.2707, currentSpeedKmh: -10, freeFlowSpeedKmh: 50 }, // invalid speed
    "not-an-object",
  ]);
  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].classification, TRAFFIC_CLASSIFICATIONS.LIGHT);

  // Duplicate observations near same road deduplicated to highest confidence
  const matched = matchTrafficToRoadSegments(
    [
      { latitude: 13.0827, longitude: 80.2707, currentSpeedKmh: 25, freeFlowSpeedKmh: 50, confidence: 0.5, direction: "BOTH", classification: "MODERATE", source: "test", observedAt: new Date() },
      { latitude: 13.0827, longitude: 80.2707, currentSpeedKmh: 45, freeFlowSpeedKmh: 50, confidence: 0.95, direction: "BOTH", classification: "FREE_FLOW", source: "test", observedAt: new Date() },
    ],
    [{ id: 10, fromLat: 13.0826, fromLng: 80.2706, toLat: 13.0828, toLng: 80.2708 }]
  );
  assert.equal(matched.length, 1);
  assert.equal(matched[0].currentSpeedKmh, 45);
});

// C, D, E. Classifications, speed ratios, and UNKNOWN handling
test("C/D/E. Speed ratios, congestion levels, and UNKNOWN preservation", () => {
  assert.equal(calculateSpeedRatio(45, 50), 0.9);
  assert.equal(calculateCongestionLevel(0.9), TRAFFIC_CLASSIFICATIONS.FREE_FLOW);
  assert.equal(calculateCongestionLevel(0.75), TRAFFIC_CLASSIFICATIONS.LIGHT);
  assert.equal(calculateCongestionLevel(0.55), TRAFFIC_CLASSIFICATIONS.MODERATE);
  assert.equal(calculateCongestionLevel(0.35), TRAFFIC_CLASSIFICATIONS.HEAVY);
  assert.equal(calculateCongestionLevel(0.2), TRAFFIC_CLASSIFICATIONS.SEVERE);

  const missing = classifyTrafficCondition(null);
  assert.equal(missing.classification, TRAFFIC_CLASSIFICATIONS.UNKNOWN);
  assert.equal(missing.speedRatio, null);
});

// F, G, R. Traffic-adjusted travel time, static fallback, and stale detection
test("F/G/R. Traffic-adjusted travel time, static fallback, and stale detection", () => {
  const now = new Date("2026-12-29T10:00:00Z");
  const freshCond = {
    currentSpeedKmh: 10,
    classification: TRAFFIC_CLASSIFICATIONS.SEVERE,
    expiresAt: new Date("2026-12-29T10:10:00Z"),
  };
  const staleCond = {
    currentSpeedKmh: 10,
    classification: TRAFFIC_CLASSIFICATIONS.SEVERE,
    expiresAt: new Date("2026-12-29T09:50:00Z"),
  };

  assert.equal(isTrafficConditionFresh(freshCond, now), true);
  assert.equal(isTrafficConditionFresh(staleCond, now), false);

  const liveSpd = calculateTrafficAdjustedSpeed({ roadType: "ARTERIAL" }, freshCond, now);
  assert.equal(liveSpd.isLive, true);
  assert.equal(liveSpd.speedKmh, 10);

  const staleFallback = calculateTrafficAdjustedSpeed({ roadType: "ARTERIAL" }, staleCond, now);
  assert.equal(staleFallback.isLive, false);
  assert.equal(staleFallback.speedKmh, 35); // static ARTERIAL default

  assert.equal(calculateTrafficAdjustedTravelTime(1000, 10), 360);
});

// H, I, J, K, L. Closures: full, directional, scheduled, expired, unverified
test("H/I/J/K/L. Road closure activation, expiry, verification, and directionality", () => {
  const now = new Date("2026-12-29T10:00:00Z");

  assert.equal(
    isClosureCurrentlyActive(
      {
        verificationStatus: "VERIFIED",
        closureStatus: "ACTIVE",
        startsAt: new Date("2026-12-29T09:00:00Z"),
        endsAt: null,
      },
      now
    ),
    true
  );

  // Unverified closure is NOT active
  assert.equal(
    isClosureCurrentlyActive(
      {
        verificationStatus: "PENDING",
        closureStatus: "ACTIVE",
        startsAt: new Date("2026-12-29T09:00:00Z"),
        endsAt: null,
      },
      now
    ),
    false
  );

  // Future scheduled closure is NOT active yet
  assert.equal(
    isClosureCurrentlyActive(
      {
        verificationStatus: "VERIFIED",
        closureStatus: "SCHEDULED",
        startsAt: new Date("2026-12-29T12:00:00Z"),
        endsAt: null,
      },
      now
    ),
    false
  );

  // Expired closure is NOT active
  assert.equal(
    isClosureCurrentlyActive(
      {
        verificationStatus: "VERIFIED",
        closureStatus: "ACTIVE",
        startsAt: new Date("2026-12-29T07:00:00Z"),
        endsAt: new Date("2026-12-29T09:30:00Z"),
      },
      now
    ),
    false
  );

  // Direction-specific closure blocks FORWARD but allows REVERSE
  const closuresByRoadId = new Map([
    [10, { direction: "FORWARD", closureReason: "Metro work" }],
  ]);
  assert.equal(
    calculateDynamicEdgeCost(
      { roadId: 10, weight: 500, reversed: false },
      { closuresByRoadId, avoidClosures: true }
    ).blocked,
    true
  );
  assert.equal(
    calculateDynamicEdgeCost(
      { roadId: 10, weight: 500, reversed: true },
      { closuresByRoadId, avoidClosures: true }
    ).blocked,
    false
  );
});

// M. Incident categories
test("M. Traffic incident types include accident, construction, waterlogging, flooding", () => {
  for (const t of ["ACCIDENT", "ROAD_CONSTRUCTION", "WATERLOGGING", "FLOODING", "ROAD_BLOCK"]) {
    assert.ok(VALID_INCIDENT_TYPES.includes(t));
  }
});

// N, O, P, Q, U. Dynamic routing avoids severe congestion and confirmed closures; traffic-disabled preserves standard routing
test("N/O/P/Q/U. Dynamic graph avoids severe congestion & closures, handles no-route, and preserves disabled mode", () => {
  const baseGraph = createGraph(
    [
      { id: 1, latitude: 13.080, longitude: 80.270 },
      { id: 2, latitude: 13.085, longitude: 80.275 },
      { id: 3, latitude: 13.082, longitude: 80.282 },
    ],
    [
      { id: 1, from: 1, to: 2, distance: 800, roadType: "ARTERIAL" }, // direct 800m
      { id: 2, from: 1, to: 3, distance: 700, roadType: "ARTERIAL" },
      { id: 3, from: 3, to: 2, distance: 700, roadType: "ARTERIAL" }, // detour 1400m
    ]
  );

  // Disabled mode -> identical to baseGraph, chooses 800m direct
  const disabledView = buildDynamicGraphView(baseGraph, {
    trafficAware: false,
    avoidClosures: false,
  });
  assert.equal(disabledView, baseGraph);

  // Severe congestion on road 1 (3 km/h vs 35 km/h static -> >11x penalty) -> picks detour 1->3->2
  const now = new Date();
  const trafficByRoadId = new Map([
    [
      1,
      {
        currentSpeedKmh: 3,
        classification: "SEVERE",
        expiresAt: new Date(now.getTime() + 600_000),
      },
    ],
  ]);
  const congestedView = buildDynamicGraphView(baseGraph, {
    trafficByRoadId,
    trafficAware: true,
    avoidClosures: false,
    now,
  });
  const alt = findAlternativeRoutes(congestedView, 1, 2, { k: 2 });
  assert.equal(alt.found, true);
  assert.deepEqual(alt.routes[0].pathNodeIds, [1, 3, 2]);

  // Confirmed closure on road 1 -> excluded completely
  const closuresByRoadId = new Map([[1, { direction: "BOTH", closureReason: "Blocked" }]]);
  const closedView = buildDynamicGraphView(baseGraph, {
    closuresByRoadId,
    avoidClosures: true,
    trafficAware: false,
    now,
  });
  const closedAlt = findAlternativeRoutes(closedView, 1, 2, { k: 2 });
  assert.equal(closedAlt.found, true);
  assert.equal(closedAlt.routes.length, 1);
  assert.deepEqual(closedAlt.routes[0].pathNodeIds, [1, 3, 2]);

  // Close detour too -> UNREACHABLE
  const allClosed = buildDynamicGraphView(baseGraph, {
    closuresByRoadId: new Map([
      [1, { direction: "BOTH" }],
      [2, { direction: "BOTH" }],
    ]),
    avoidClosures: true,
    now,
  });
  const noRoute = findAlternativeRoutes(allClosed, 1, 2, { k: 2 });
  assert.equal(noRoute.found, false);
  assert.equal(noRoute.reason, "UNREACHABLE");
});

// S. Disabled provider fails gracefully without throwing
test("S. Disabled traffic provider returns graceful unavailable state", async () => {
  const provider = createTrafficProvider({
    enabled: false,
    hasApiKey: false,
    provider: "",
  });
  assert.equal(provider.isAvailable(), false);
  const flow = await provider.fetchFlowObservations();
  assert.equal(flow.available, false);
  assert.deepEqual(flow.observations, []);
});
