import test from "node:test";
import assert from "node:assert/strict";
import {
  findAlternativeRoutes,
  computeRouteSimilarity,
} from "../src/services/algorithms/alternative-routes.service.js";
import {
  estimateTravelTime,
  buildRouteComparison,
} from "../src/services/route-comparison.service.js";
import { reconstructRoute } from "../src/services/route-reconstruction.service.js";
import { runDijkstra } from "../src/services/algorithms/dijkstra.service.js";
import { runAStar } from "../src/services/algorithms/astar.service.js";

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
      roadType: e.roadType || "LOCAL_STREET",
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

  return { nodes, adjacency };
}

// A. Single available route
test("A. Single available route returns 1 route", () => {
  const graph = createGraph(
    [
      { id: 1, latitude: 13.080, longitude: 80.270 },
      { id: 2, latitude: 13.085, longitude: 80.275 },
    ],
    [{ id: 1, from: 1, to: 2, distance: 600, isOneWay: false }]
  );

  const res = findAlternativeRoutes(graph, 1, 2, { k: 3 });
  assert.equal(res.found, true);
  assert.equal(res.routes.length, 1);
  assert.equal(res.routes[0].totalDistanceMeters, 600);
});

// B & C & D & E. Multiple paths, shortest route first, no duplicates, no loops
test("B/C/D/E. Multiple distinct loopless paths ordered by distance without duplicates", () => {
  const graph = createGraph(
    [
      { id: 1, latitude: 13.080, longitude: 80.270 },
      { id: 2, latitude: 13.084, longitude: 80.272 },
      { id: 3, latitude: 13.082, longitude: 80.278 },
      { id: 4, latitude: 13.086, longitude: 80.266 },
      { id: 5, latitude: 13.090, longitude: 80.275 },
    ],
    [
      { id: 10, from: 1, to: 2, distance: 400 },
      { id: 11, from: 2, to: 5, distance: 500 }, // 900m
      { id: 12, from: 1, to: 3, distance: 550 },
      { id: 13, from: 3, to: 5, distance: 600 }, // 1150m
      { id: 14, from: 1, to: 4, distance: 700 },
      { id: 15, from: 4, to: 5, distance: 700 }, // 1400m
    ]
  );

  const res = findAlternativeRoutes(graph, 1, 5, {
    k: 3,
    similarityThreshold: 0.75,
  });
  assert.equal(res.found, true);
  assert.equal(res.routes.length, 3);
  assert.equal(res.routes[0].totalDistanceMeters, 900);
  assert.equal(res.routes[1].totalDistanceMeters, 1150);
  assert.equal(res.routes[2].totalDistanceMeters, 1400);

  // Check no duplicate signatures and no loops
  const sigs = new Set();
  for (const r of res.routes) {
    assert.equal(new Set(r.pathNodeIds).size, r.pathNodeIds.length);
    const sig = r.pathEdges.map((e) => e.roadId).join(",");
    assert.equal(sigs.has(sig), false);
    sigs.add(sig);
  }
});

// F. One-way road enforcement
test("F. One-way road direction is strictly respected", () => {
  const graph = createGraph(
    [
      { id: 1, latitude: 13.080, longitude: 80.270 },
      { id: 2, latitude: 13.085, longitude: 80.275 },
      { id: 3, latitude: 13.083, longitude: 80.280 },
    ],
    [
      { id: 1, from: 2, to: 1, distance: 400, isOneWay: true }, // Prohibited 1->2
      { id: 2, from: 1, to: 3, distance: 600, isOneWay: true },
      { id: 3, from: 3, to: 2, distance: 600, isOneWay: true },
    ]
  );

  const res = findAlternativeRoutes(graph, 1, 2, { k: 3 });
  assert.equal(res.found, true);
  assert.equal(res.routes.length, 1);
  assert.deepEqual(res.routes[0].pathNodeIds, [1, 3, 2]);
});

// G. Disconnected destination
test("G. Disconnected destination returns UNREACHABLE", () => {
  const graph = createGraph(
    [
      { id: 1, latitude: 13.080, longitude: 80.270 },
      { id: 2, latitude: 13.090, longitude: 80.280 },
    ],
    []
  );

  const res = findAlternativeRoutes(graph, 1, 2, { k: 3 });
  assert.equal(res.found, false);
  assert.equal(res.reason, "UNREACHABLE");
  assert.equal(res.routes.length, 0);
});

// H. Similarity filtering
test("H. Similarity filtering rejects routes exceeding threshold", () => {
  // Two routes sharing 90% of distance (1->2->3->4 vs 1->2->3->5->4 where 1->2->3 is 1800m)
  const graph = createGraph(
    [
      { id: 1, latitude: 13.080, longitude: 80.270 },
      { id: 2, latitude: 13.084, longitude: 80.272 },
      { id: 3, latitude: 13.088, longitude: 80.274 },
      { id: 4, latitude: 13.092, longitude: 80.276 },
      { id: 5, latitude: 13.091, longitude: 80.278 },
    ],
    [
      { id: 1, from: 1, to: 2, distance: 900 },
      { id: 2, from: 2, to: 3, distance: 900 },
      { id: 3, from: 3, to: 4, distance: 200 },
      { id: 4, from: 3, to: 5, distance: 150 },
      { id: 5, from: 5, to: 4, distance: 150 },
    ]
  );

  const sim = computeRouteSimilarity(
    [{ roadId: 1, weight: 900 }, { roadId: 2, weight: 900 }, { roadId: 3, weight: 200 }],
    [{ roadId: 1, weight: 900 }, { roadId: 2, weight: 900 }, { roadId: 4, weight: 150 }, { roadId: 5, weight: 150 }]
  );
  assert.ok(sim > 0.75);

  const strictRes = findAlternativeRoutes(graph, 1, 4, {
    k: 3,
    similarityThreshold: 0.7,
  });
  assert.equal(strictRes.routes.length, 1);
});

// I. Maximum alternatives capped at 5
test("I. Maximum alternatives cannot exceed 5", () => {
  const nodes = [
    { id: 1, latitude: 13.080, longitude: 80.270 },
    { id: 100, latitude: 13.090, longitude: 80.280 },
  ];
  const edges = [];
  for (let i = 2; i <= 8; i += 1) {
    nodes.push({ id: i, latitude: 13.080 + i * 0.001, longitude: 80.270 + i * 0.001 });
    edges.push({ id: i * 10, from: 1, to: i, distance: 400 + i * 10 });
    edges.push({ id: i * 10 + 1, from: i, to: 100, distance: 400 + i * 10 });
  }

  const graph = createGraph(nodes, edges);
  const res = findAlternativeRoutes(graph, 1, 100, { k: 12 });
  assert.equal(res.found, true);
  assert.equal(res.routes.length, 5);
});

// J & K. Route geometry & metric calculations (Shortest Distance vs Fastest Estimated)
test("J/K. Reconstructed geometry and speed-based estimated travel time", () => {
  const graph = createGraph(
    [
      { id: 1, latitude: 13.080, longitude: 80.270 },
      { id: 2, latitude: 13.085, longitude: 80.272 },
      { id: 3, latitude: 13.082, longitude: 80.278 },
      { id: 4, latitude: 13.090, longitude: 80.280 },
    ],
    [
      // Shorter distance (2000m) on slow LOCAL_STREET (20 km/h -> 6 min)
      { id: 1, from: 1, to: 2, distance: 1000, roadType: "LOCAL_STREET" },
      { id: 2, from: 2, to: 4, distance: 1000, roadType: "LOCAL_STREET" },
      // Longer distance (2500m) on faster HIGHWAY (50 km/h -> 3 min)
      { id: 3, from: 1, to: 3, distance: 1250, roadType: "HIGHWAY" },
      { id: 4, from: 3, to: 4, distance: 1250, roadType: "HIGHWAY" },
    ]
  );

  const alt = findAlternativeRoutes(graph, 1, 4, { k: 2 });
  const reconstructed = alt.routes.map((r) =>
    reconstructRoute(graph, { ...r, algorithm: "astar" })
  );
  const compared = buildRouteComparison(reconstructed, alt.routes);

  assert.equal(compared.length, 2);
  assert.equal(compared[0].label, "Shortest Distance");
  assert.equal(compared[0].distanceMeters, 2000);
  assert.equal(compared[1].label, "Fastest Estimated");
  assert.equal(compared[1].distanceMeters, 2500);
  assert.ok(compared[1].estimatedTimeSeconds < compared[0].estimatedTimeSeconds);
  assert.deepEqual(compared[0].roadIds, [1, 2]);
  assert.equal(compared[0].coordinates.length, 3);

  const t = estimateTravelTime(alt.routes[1].pathEdges);
  assert.equal(t.estimatedTimeSeconds, 180);
});

// L & M. Existing Dijkstra & A* compatibility
test("L/M. Existing single-route Dijkstra and A* remain compatible", () => {
  const graph = createGraph(
    [
      { id: 1, latitude: 13.080, longitude: 80.270 },
      { id: 2, latitude: 13.085, longitude: 80.275 },
      { id: 3, latitude: 13.090, longitude: 80.280 },
    ],
    [
      { id: 1, from: 1, to: 2, distance: 800 },
      { id: 2, from: 2, to: 3, distance: 800 },
    ]
  );

  const d = runDijkstra(graph, 1, 3);
  const a = runAStar(graph, 1, 3);
  assert.equal(d.found, true);
  assert.equal(a.found, true);
  assert.equal(d.totalDistanceMeters, 1600);
  assert.equal(a.totalDistanceMeters, 1600);
});
