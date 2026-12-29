import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_RAW_OSM_FILE,
  DEFAULT_PARSED_OSM_FILE,
  EXCLUDED_ACCESS_VALUES,
  ROUTABLE_HIGHWAY_TAGS,
  mapHighwayToRoadType,
  mapSurfaceToSurfaceType,
  parseCliArgs,
} from "./config.js";
import {
  haversineDistanceMeters,
  isValidCoordinatePair,
} from "../../src/utils/location.utils.js";

function isWayRoutable(tags = {}) {
  const highway = tags.highway;
  if (!highway || !ROUTABLE_HIGHWAY_TAGS.has(highway)) {
    return false;
  }
  if (EXCLUDED_ACCESS_VALUES.has(tags.access)) return false;
  if (EXCLUDED_ACCESS_VALUES.has(tags.motor_vehicle)) return false;
  if (tags.area === "yes") return false;
  return true;
}

function resolveOneWay(tags = {}) {
  const oneway = String(tags.oneway || "").toLowerCase();
  if (oneway === "-1" || oneway === "reverse") {
    return { isOneWay: true, reverseDirection: true };
  }
  if (
    oneway === "yes" ||
    oneway === "true" ||
    oneway === "1" ||
    tags.junction === "roundabout" ||
    tags.highway === "motorway"
  ) {
    return { isOneWay: true, reverseDirection: false };
  }
  return { isOneWay: false, reverseDirection: false };
}

function computePolylineMeters(latLngPoints) {
  let total = 0;
  for (let i = 0; i < latLngPoints.length - 1; i += 1) {
    const [lat1, lng1] = latLngPoints[i];
    const [lat2, lng2] = latLngPoints[i + 1];
    total += haversineDistanceMeters(lat1, lng1, lat2, lng2);
  }
  return total;
}

async function main() {
  const args = parseCliArgs();
  const inputPath = args.in
    ? path.resolve(process.cwd(), args.in)
    : DEFAULT_RAW_OSM_FILE;
  const outputPath = args.out
    ? path.resolve(process.cwd(), args.out)
    : DEFAULT_PARSED_OSM_FILE;

  if (!fs.existsSync(inputPath)) {
    throw new Error(`Input OSM file not found: ${inputPath}`);
  }

  console.log(`Reading raw OSM data from ${inputPath}...`);
  const raw = JSON.parse(fs.readFileSync(inputPath, "utf8"));
  const elements = Array.isArray(raw?.elements) ? raw.elements : [];

  const nodeMap = new Map();
  const rawWays = [];

  for (const el of elements) {
    if (el.type === "node") {
      const lat = Number(el.lat);
      const lng = Number(el.lon);
      if (isValidCoordinatePair(lat, lng)) {
        nodeMap.set(el.id, {
          osmNodeId: el.id,
          latitude: Number(lat.toFixed(7)),
          longitude: Number(lng.toFixed(7)),
          name: el.tags?.name || null,
        });
      }
    } else if (el.type === "way") {
      rawWays.push(el);
    }
  }

  // Pass 1: Filter routable ways and count node occurrences across ways
  const nodeUsageCount = new Map();
  const routableWays = [];
  let filteredWaysCount = 0;

  for (const way of rawWays) {
    if (!isWayRoutable(way.tags) || !Array.isArray(way.nodes) || way.nodes.length < 2) {
      filteredWaysCount += 1;
      continue;
    }

    const validNodes = way.nodes.filter((nid) => nodeMap.has(nid));
    if (validNodes.length < 2) {
      filteredWaysCount += 1;
      continue;
    }

    routableWays.push({ ...way, nodes: validNodes });

    for (const nid of validNodes) {
      nodeUsageCount.set(nid, (nodeUsageCount.get(nid) || 0) + 1);
    }
  }

  // Pass 2: Identify graph nodes (endpoints + intersections + self-loop repeats)
  const graphNodeIds = new Set();
  for (const way of routableWays) {
    graphNodeIds.add(way.nodes[0]);
    graphNodeIds.add(way.nodes[way.nodes.length - 1]);
    for (let i = 1; i < way.nodes.length - 1; i += 1) {
      const nid = way.nodes[i];
      if ((nodeUsageCount.get(nid) || 0) >= 2) {
        graphNodeIds.add(nid);
      }
    }
  }

  const graphNodes = [];
  for (const nid of graphNodeIds) {
    const node = nodeMap.get(nid);
    if (node) {
      graphNodes.push({
        osmNodeId: node.osmNodeId,
        name: node.name,
        latitude: node.latitude,
        longitude: node.longitude,
        nodeType: (nodeUsageCount.get(nid) || 0) >= 2 ? "INTERSECTION" : "OTHER",
      });
    }
  }

  // Pass 3: Split each routable way at graph nodes into segments
  const roadSegments = [];
  let invalidSegmentsCount = 0;

  for (const way of routableWays) {
    const tags = way.tags || {};
    const { isOneWay, reverseDirection } = resolveOneWay(tags);
    const roadType = mapHighwayToRoadType(tags.highway);
    const surfaceType = mapSurfaceToSurfaceType(tags.surface);
    const isTollRoad = String(tags.toll || "").toLowerCase() === "yes";
    const roadName =
      tags.name ||
      tags.ref ||
      `${tags.highway.replace(/_/g, " ")} (OSM #${way.id})`;

    let segmentStartIdx = 0;
    let segmentIndex = 0;

    for (let i = 1; i < way.nodes.length; i += 1) {
      const currentNid = way.nodes[i];
      const isSplitPoint =
        i === way.nodes.length - 1 || graphNodeIds.has(currentNid);

      if (!isSplitPoint) continue;

      let sliceNodeIds = way.nodes.slice(segmentStartIdx, i + 1);
      if (reverseDirection) {
        sliceNodeIds = [...sliceNodeIds].reverse();
      }

      const fromOsmNodeId = sliceNodeIds[0];
      const toOsmNodeId = sliceNodeIds[sliceNodeIds.length - 1];

      if (fromOsmNodeId === toOsmNodeId && sliceNodeIds.length < 3) {
        invalidSegmentsCount += 1;
        segmentStartIdx = i;
        continue;
      }

      const latLngPoints = sliceNodeIds.map((nid) => {
        const n = nodeMap.get(nid);
        return [n.latitude, n.longitude];
      });

      const exactDistance = computePolylineMeters(latLngPoints);
      const distanceMeters = Math.max(1, Math.round(exactDistance));

      if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) {
        invalidSegmentsCount += 1;
        segmentStartIdx = i;
        continue;
      }

      roadSegments.push({
        osmWayId: way.id,
        segmentIndex,
        osmHighwayTag: tags.highway,
        name: roadName.slice(0, 200),
        fromOsmNodeId,
        toOsmNodeId,
        distanceMeters,
        roadType,
        surfaceType,
        isOneWay,
        isTollRoad,
        geometry: {
          type: "LineString",
          coordinates: latLngPoints.map(([lat, lng]) => [lng, lat]),
        },
      });

      segmentIndex += 1;
      segmentStartIdx = i;
    }
  }

  const output = {
    metadata: {
      source: "OpenStreetMap (Overpass API)",
      parsedAt: new Date().toISOString(),
      totalOsmNodes: nodeMap.size,
      totalOsmWays: rawWays.length,
      routableOsmWays: routableWays.length,
      filteredWaysCount,
      graphNodesCount: graphNodes.length,
      roadSegmentsCount: roadSegments.length,
      invalidSegmentsCount,
    },
    nodes: graphNodes,
    segments: roadSegments,
  };

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const tmpPath = `${outputPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(output), "utf8");
  fs.renameSync(tmpPath, outputPath);

  console.log("OSM parsing complete:");
  console.log(JSON.stringify(output.metadata, null, 2));
}

main().catch((err) => {
  console.error("OSM parse failed:", err.message);
  process.exit(1);
});
