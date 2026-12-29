import fs from "node:fs";
import { getConfiguredBbox, parseCliArgs } from "./config.js";
import {
  haversineDistanceMeters,
  isValidCoordinatePair,
} from "../../src/utils/location.utils.js";

if (fs.existsSync(".env")) {
  process.loadEnvFile(".env");
}

function countConnectedComponents(nodeIds, undirectedAdj) {
  const visited = new Set();
  const componentSizes = [];

  for (const startId of nodeIds) {
    if (visited.has(startId)) continue;
    let size = 0;
    const queue = [startId];
    visited.add(startId);

    while (queue.length > 0) {
      const curr = queue.shift();
      size += 1;
      const neighbors = undirectedAdj.get(curr) || [];
      for (const nxt of neighbors) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }

    componentSizes.push(size);
  }

  componentSizes.sort((a, b) => b - a);
  return componentSizes;
}

async function main() {
  const { default: prisma } = await import("../../src/lib/prisma.js");
  const args = parseCliArgs();
  const bbox = getConfiguredBbox(args);

  console.log("Loading RoadNode and Road records from MySQL for validation...");
  const [nodes, roads] = await Promise.all([
    prisma.roadNode.findMany({
      select: {
        id: true,
        osmNodeId: true,
        latitude: true,
        longitude: true,
        isActive: true,
      },
    }),
    prisma.road.findMany({
      select: {
        id: true,
        osmWayId: true,
        segmentIndex: true,
        fromNodeId: true,
        toNodeId: true,
        distanceMeters: true,
        geometry: true,
        isOneWay: true,
        isAccessible: true,
      },
    }),
  ]);

  const nodeMap = new Map();
  const undirectedAdj = new Map();
  const seenOsmNodeIds = new Set();

  let invalidCoordsCount = 0;
  let duplicateOsmNodesCount = 0;
  let outsideBboxNodesCount = 0;

  for (const n of nodes) {
    const lat = Number(n.latitude);
    const lng = Number(n.longitude);
    if (!isValidCoordinatePair(lat, lng)) {
      invalidCoordsCount += 1;
    } else if (
      lat < bbox.south - 0.05 ||
      lat > bbox.north + 0.05 ||
      lng < bbox.west - 0.05 ||
      lng > bbox.east + 0.05
    ) {
      outsideBboxNodesCount += 1;
    }

    if (n.osmNodeId !== null) {
      const key = n.osmNodeId.toString();
      if (seenOsmNodeIds.has(key)) duplicateOsmNodesCount += 1;
      seenOsmNodeIds.add(key);
    }

    nodeMap.set(n.id, { ...n, latitude: lat, longitude: lng });
    undirectedAdj.set(n.id, []);
  }

  let missingEndpointsCount = 0;
  let invalidDistanceCount = 0;
  let missingGeometryCount = 0;
  let suspiciousLongSegmentsCount = 0;
  let heuristicViolationsCount = 0;
  let duplicateWaySegmentsCount = 0;
  const seenWaySegments = new Set();

  for (const r of roads) {
    const fromNode = nodeMap.get(r.fromNodeId);
    const toNode = nodeMap.get(r.toNodeId);

    if (!fromNode || !toNode) {
      missingEndpointsCount += 1;
      continue;
    }

    undirectedAdj.get(r.fromNodeId).push(r.toNodeId);
    undirectedAdj.get(r.toNodeId).push(r.fromNodeId);

    if (!Number.isFinite(r.distanceMeters) || r.distanceMeters <= 0) {
      invalidDistanceCount += 1;
    }

    if (r.distanceMeters > 10_000) {
      suspiciousLongSegmentsCount += 1;
    }

    // Check A* heuristic assumption: distanceMeters >= straight-line Haversine distance
    const straightLine = haversineDistanceMeters(
      fromNode.latitude,
      fromNode.longitude,
      toNode.latitude,
      toNode.longitude
    );
    if (r.distanceMeters + 1 < straightLine) {
      heuristicViolationsCount += 1;
    }

    if (
      !r.geometry ||
      !Array.isArray(r.geometry.coordinates) ||
      r.geometry.coordinates.length < 2
    ) {
      missingGeometryCount += 1;
    }

    if (r.osmWayId !== null && r.segmentIndex !== null) {
      const key = `${r.osmWayId.toString()}:${r.segmentIndex}`;
      if (seenWaySegments.has(key)) duplicateWaySegmentsCount += 1;
      seenWaySegments.add(key);
    }
  }

  const componentSizes = countConnectedComponents(
    Array.from(nodeMap.keys()),
    undirectedAdj
  );

  const report = {
    totalRoadNodes: nodes.length,
    totalRoads: roads.length,
    invalidCoordsCount,
    duplicateOsmNodesCount,
    outsideBboxNodesCount,
    missingEndpointsCount,
    invalidDistanceCount,
    missingGeometryCount,
    duplicateWaySegmentsCount,
    suspiciousLongSegmentsCount,
    heuristicViolationsCount,
    connectedComponentsCount: componentSizes.length,
    largestComponentNodes: componentSizes[0] || 0,
    largestComponentSharePct:
      nodes.length > 0
        ? Number((((componentSizes[0] || 0) / nodes.length) * 100).toFixed(2))
        : 0,
  };

  console.log("\n=== OSM Road Network Validation Report ===");
  console.log(JSON.stringify(report, null, 2));

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error("Validation failed:", err.message);
  process.exit(1);
});
