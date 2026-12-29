import test from "node:test";
import assert from "node:assert/strict";
import { MinPriorityQueue } from "../src/utils/priority-queue.js";
import { runDijkstra } from "../src/services/algorithms/dijkstra.service.js";
import { runAStar } from "../src/services/algorithms/astar.service.js";
import { reconstructRoute } from "../src/services/route-reconstruction.service.js";
import { haversineDistanceMeters } from "../src/utils/location.utils.js";

/**
 * Helper to build a synthetic in-memory graph for algorithm unit tests.
 */
function createSyntheticGraph(nodeList, edgeList) {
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
      roadType: "LOCAL_STREET",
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

// H. Priority Queue
test("H. MinPriorityQueue inserts, peeks, and extracts in priority order", () => {
  const pq = new MinPriorityQueue();
  assert.equal(pq.isEmpty(), true);
  assert.equal(pq.peek(), null);
  assert.equal(pq.extractMin(), null);

  pq.insert("node-c", 30);
  pq.insert("node-a", 10);
  pq.insert("node-b", 20);
  pq.insert("node-a-dup", 5);

  assert.equal(pq.isEmpty(), false);
  assert.equal(pq.size, 4);
  assert.deepEqual(pq.peek(), { value: "node-a-dup", priority: 5 });

  assert.equal(pq.extractMin().value, "node-a-dup");
  assert.equal(pq.extractMin().value, "node-a");
  assert.equal(pq.extractMin().value, "node-b");
  assert.equal(pq.extractMin().value, "node-c");
  assert.equal(pq.isEmpty(), true);
});

// A. Direct route
test("A. Direct route: Dijkstra and A* find direct connection", () => {
  const graph = createSyntheticGraph(
    [
      { id: 1, latitude: 13.0827, longitude: 80.2707 },
      { id: 2, latitude: 13.0870, longitude: 80.2750 },
    ],
    [{ id: 10, from: 1, to: 2, distance: 700, isOneWay: false }]
  );

  const dRes = runDijkstra(graph, 1, 2);
  const aRes = runAStar(graph, 1, 2);

  assert.equal(dRes.found, true);
  assert.deepEqual(dRes.pathNodeIds, [1, 2]);
  assert.equal(dRes.totalDistanceMeters, 700);

  assert.equal(aRes.found, true);
  assert.deepEqual(aRes.pathNodeIds, [1, 2]);
  assert.equal(aRes.totalDistanceMeters, 700);
});

// B. Multiple possible paths
test("B. Multiple paths: selects smallest total distance", () => {
  const graph = createSyntheticGraph(
    [
      { id: 1, latitude: 13.080, longitude: 80.270 },
      { id: 2, latitude: 13.085, longitude: 80.272 },
      { id: 3, latitude: 13.082, longitude: 80.278 },
      { id: 4, latitude: 13.090, longitude: 80.280 },
    ],
    [
      { id: 1, from: 1, to: 2, distance: 900, isOneWay: false },
      { id: 2, from: 2, to: 4, distance: 1200, isOneWay: false }, // 1->2->4 = 2100
      { id: 3, from: 1, to: 3, distance: 950, isOneWay: false },
      { id: 4, from: 3, to: 4, distance: 1050, isOneWay: false }, // 1->3->4 = 2000
    ]
  );

  const dRes = runDijkstra(graph, 1, 4);
  const aRes = runAStar(graph, 1, 4);

  assert.equal(dRes.found, true);
  assert.deepEqual(dRes.pathNodeIds, [1, 3, 4]);
  assert.equal(dRes.totalDistanceMeters, 2000);

  assert.equal(aRes.found, true);
  assert.deepEqual(aRes.pathNodeIds, [1, 3, 4]);
  assert.equal(aRes.totalDistanceMeters, 2000);

  const reconstructed = reconstructRoute(graph, dRes);
  assert.deepEqual(reconstructed.roadSegmentIds, [3, 4]);
  assert.equal(reconstructed.totalDistanceMeters, 2000);
  assert.equal(reconstructed.coordinates.length, 3);
});

// C. Disconnected destination
test("C. Disconnected destination: reports UNREACHABLE", () => {
  const graph = createSyntheticGraph(
    [
      { id: 1, latitude: 13.080, longitude: 80.270 },
      { id: 2, latitude: 13.082, longitude: 80.272 },
      { id: 3, latitude: 13.095, longitude: 80.285 },
    ],
    [{ id: 1, from: 1, to: 2, distance: 400, isOneWay: false }]
  );

  const dRes = runDijkstra(graph, 1, 3);
  const aRes = runAStar(graph, 1, 3);

  assert.equal(dRes.found, false);
  assert.equal(dRes.reason, "UNREACHABLE");
  assert.equal(aRes.found, false);
  assert.equal(aRes.reason, "UNREACHABLE");
});

// D. One-way road
test("D. One-way road: rejects traversal in prohibited direction", () => {
  const graph = createSyntheticGraph(
    [
      { id: 1, latitude: 13.080, longitude: 80.270 },
      { id: 2, latitude: 13.085, longitude: 80.275 },
    ],
    [{ id: 1, from: 1, to: 2, distance: 800, isOneWay: true }]
  );

  assert.equal(runDijkstra(graph, 1, 2).found, true);
  assert.equal(runDijkstra(graph, 2, 1).found, false);
  assert.equal(runAStar(graph, 2, 1).found, false);
});

// E. Two-way road
test("E. Two-way road: allows traversal in both directions", () => {
  const graph = createSyntheticGraph(
    [
      { id: 1, latitude: 13.080, longitude: 80.270 },
      { id: 2, latitude: 13.085, longitude: 80.275 },
    ],
    [{ id: 1, from: 1, to: 2, distance: 800, isOneWay: false }]
  );

  const forward = runDijkstra(graph, 1, 2);
  const reverse = runDijkstra(graph, 2, 1);

  assert.equal(forward.found, true);
  assert.equal(reverse.found, true);
  assert.deepEqual(reverse.pathNodeIds, [2, 1]);
  assert.equal(reverse.totalDistanceMeters, 800);
});

// F. Invalid node
test("F. Invalid node: missing node IDs handled safely", () => {
  const graph = createSyntheticGraph(
    [{ id: 1, latitude: 13.080, longitude: 80.270 }],
    []
  );

  const dRes = runDijkstra(graph, 1, 999);
  const aRes = runAStar(graph, 999, 1);

  assert.equal(dRes.found, false);
  assert.equal(dRes.reason, "INVALID_NODE");
  assert.equal(aRes.found, false);
  assert.equal(aRes.reason, "INVALID_NODE");
});

// G. A* heuristic optimality
test("G. A* heuristic is admissible and produces optimal path", () => {
  const n1 = { id: 1, latitude: 13.080, longitude: 80.270 };
  const n2 = { id: 2, latitude: 13.085, longitude: 80.275 };
  const n3 = { id: 3, latitude: 13.090, longitude: 80.280 };

  const d12 = Math.ceil(haversineDistanceMeters(n1.latitude, n1.longitude, n2.latitude, n2.longitude)) + 50;
  const d23 = Math.ceil(haversineDistanceMeters(n2.latitude, n2.longitude, n3.latitude, n3.longitude)) + 50;
  const d13Detour = d12 + d23 + 500;

  const graph = createSyntheticGraph(
    [n1, n2, n3],
    [
      { id: 1, from: 1, to: 2, distance: d12, isOneWay: false },
      { id: 2, from: 2, to: 3, distance: d23, isOneWay: false },
      { id: 3, from: 1, to: 3, distance: d13Detour, isOneWay: false },
    ]
  );

  const dRes = runDijkstra(graph, 1, 3);
  const aRes = runAStar(graph, 1, 3);

  assert.equal(aRes.found, true);
  assert.equal(aRes.totalDistanceMeters, dRes.totalDistanceMeters);
  assert.deepEqual(aRes.pathNodeIds, [1, 2, 3]);
});
