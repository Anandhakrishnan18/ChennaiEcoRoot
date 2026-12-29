import { MinPriorityQueue } from "../../utils/priority-queue.js";

/**
 * Reconstructs ordered node IDs and edge records from predecessor maps.
 */
function reconstructNodePath(startNodeId, endNodeId, previousNode, previousEdge) {
  const pathNodeIds = [];
  const pathEdges = [];
  let current = endNodeId;

  while (current !== undefined) {
    pathNodeIds.push(current);
    if (current === startNodeId) {
      break;
    }
    const edge = previousEdge.get(current);
    if (edge) {
      pathEdges.push(edge);
    }
    current = previousNode.get(current);
  }

  pathNodeIds.reverse();
  pathEdges.reverse();

  return { pathNodeIds, pathEdges };
}

/**
 * Dijkstra's shortest-path algorithm using a binary-heap MinPriorityQueue.
 * Independent of Next.js request/response objects.
 */
export function runDijkstra(graph, startNodeId, endNodeId) {
  if (!graph?.nodes || !graph?.adjacency) {
    return {
      found: false,
      reason: "INVALID_GRAPH",
      algorithm: "dijkstra",
      pathNodeIds: [],
      pathEdges: [],
      totalDistanceMeters: null,
      visitedCount: 0,
    };
  }

  if (!graph.nodes.has(startNodeId) || !graph.nodes.has(endNodeId)) {
    return {
      found: false,
      reason: "INVALID_NODE",
      algorithm: "dijkstra",
      pathNodeIds: [],
      pathEdges: [],
      totalDistanceMeters: null,
      visitedCount: 0,
    };
  }

  if (startNodeId === endNodeId) {
    return {
      found: true,
      reason: "OK",
      algorithm: "dijkstra",
      pathNodeIds: [startNodeId],
      pathEdges: [],
      totalDistanceMeters: 0,
      visitedCount: 1,
    };
  }

  const distances = new Map();
  const previousNode = new Map();
  const previousEdge = new Map();
  const visited = new Set();
  const queue = new MinPriorityQueue();

  distances.set(startNodeId, 0);
  queue.insert(startNodeId, 0);

  while (!queue.isEmpty()) {
    const current = queue.extractMin();
    if (!current) break;

    const currentNodeId = current.value;
    if (visited.has(currentNodeId)) {
      continue;
    }
    visited.add(currentNodeId);

    if (currentNodeId === endNodeId) {
      const { pathNodeIds, pathEdges } = reconstructNodePath(
        startNodeId,
        endNodeId,
        previousNode,
        previousEdge
      );
      return {
        found: true,
        reason: "OK",
        algorithm: "dijkstra",
        pathNodeIds,
        pathEdges,
        totalDistanceMeters: distances.get(endNodeId),
        visitedCount: visited.size,
      };
    }

    const currentDist = distances.get(currentNodeId) ?? Infinity;
    const neighbors = graph.adjacency.get(currentNodeId) || [];

    for (const edge of neighbors) {
      if (visited.has(edge.toNodeId)) {
        continue;
      }
      if (typeof edge.weight !== "number" || !Number.isFinite(edge.weight) || edge.weight < 0) {
        continue;
      }

      const candidateDist = currentDist + edge.weight;
      const knownDist = distances.get(edge.toNodeId) ?? Infinity;

      if (candidateDist < knownDist) {
        distances.set(edge.toNodeId, candidateDist);
        previousNode.set(edge.toNodeId, currentNodeId);
        previousEdge.set(edge.toNodeId, edge);
        queue.insert(edge.toNodeId, candidateDist);
      }
    }
  }

  return {
    found: false,
    reason: "UNREACHABLE",
    algorithm: "dijkstra",
    pathNodeIds: [],
    pathEdges: [],
    totalDistanceMeters: null,
    visitedCount: visited.size,
  };
}
