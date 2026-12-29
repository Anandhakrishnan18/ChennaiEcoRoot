import fs from "node:fs";
import path from "node:path";
import { DEFAULT_PARSED_OSM_FILE, parseCliArgs } from "./config.js";

if (fs.existsSync(".env")) {
  process.loadEnvFile(".env");
}

const BATCH_SIZE = 1000;

async function main() {
  const { default: prisma } = await import("../../src/lib/prisma.js");
  const { roadGraphService } = await import(
    "../../src/services/road-graph.service.js"
  );

  const args = parseCliArgs();
  const inputPath = args.in
    ? path.resolve(process.cwd(), args.in)
    : DEFAULT_PARSED_OSM_FILE;

  if (!fs.existsSync(inputPath)) {
    throw new Error(`Parsed OSM file not found: ${inputPath}`);
  }

  console.log(`Reading parsed OSM data from ${inputPath}...`);
  const parsed = JSON.parse(fs.readFileSync(inputPath, "utf8"));
  const nodes = Array.isArray(parsed?.nodes) ? parsed.nodes : [];
  const segments = Array.isArray(parsed?.segments) ? parsed.segments : [];
  const metadata = parsed?.metadata || {};

  let nodesInserted = 0;
  let nodesSkipped = 0;
  let nodesFailed = 0;

  console.log(`Importing ${nodes.length} road nodes in batches of ${BATCH_SIZE}...`);
  for (let i = 0; i < nodes.length; i += BATCH_SIZE) {
    const batch = nodes.slice(i, i + BATCH_SIZE).map((n) => ({
      osmNodeId: BigInt(n.osmNodeId),
      name: n.name ? String(n.name).slice(0, 200) : null,
      latitude: n.latitude,
      longitude: n.longitude,
      nodeType: n.nodeType || "INTERSECTION",
      isActive: true,
    }));

    try {
      const res = await prisma.roadNode.createMany({
        data: batch,
        skipDuplicates: true,
      });
      nodesInserted += res.count;
      nodesSkipped += batch.length - res.count;
    } catch (err) {
      nodesFailed += batch.length;
      console.error(`Node batch ${i}-${i + batch.length} failed:`, err.message);
    }
  }

  console.log("Resolving database IDs for OSM nodes...");
  const osmNodeIdToDbId = new Map();
  const allOsmNodeIds = nodes.map((n) => BigInt(n.osmNodeId));

  for (let i = 0; i < allOsmNodeIds.length; i += BATCH_SIZE * 2) {
    const idChunk = allOsmNodeIds.slice(i, i + BATCH_SIZE * 2);
    const dbNodes = await prisma.roadNode.findMany({
      where: { osmNodeId: { in: idChunk } },
      select: { id: true, osmNodeId: true },
    });
    for (const row of dbNodes) {
      if (row.osmNodeId !== null) {
        osmNodeIdToDbId.set(row.osmNodeId.toString(), row.id);
      }
    }
  }

  let roadsInserted = 0;
  let roadsSkipped = 0;
  let roadsInvalid = 0;
  let roadsFailed = 0;

  console.log(
    `Importing ${segments.length} road segments in batches of ${BATCH_SIZE}...`
  );

  for (let i = 0; i < segments.length; i += BATCH_SIZE) {
    const slice = segments.slice(i, i + BATCH_SIZE);
    const batch = [];

    for (const seg of slice) {
      const fromNodeId = osmNodeIdToDbId.get(String(seg.fromOsmNodeId));
      const toNodeId = osmNodeIdToDbId.get(String(seg.toOsmNodeId));

      if (!fromNodeId || !toNodeId || !seg.distanceMeters || seg.distanceMeters <= 0) {
        roadsInvalid += 1;
        continue;
      }

      batch.push({
        osmWayId: BigInt(seg.osmWayId),
        segmentIndex: seg.segmentIndex,
        osmHighwayTag: seg.osmHighwayTag ? String(seg.osmHighwayTag).slice(0, 64) : null,
        name: seg.name,
        fromNodeId,
        toNodeId,
        distanceMeters: seg.distanceMeters,
        roadType: seg.roadType || "LOCAL_STREET",
        surfaceType: seg.surfaceType || "UNKNOWN",
        geometry: seg.geometry,
        isOneWay: Boolean(seg.isOneWay),
        isAccessible: true,
        isTollRoad: Boolean(seg.isTollRoad),
        sourceType: "OSM",
      });
    }

    if (batch.length === 0) continue;

    try {
      const res = await prisma.road.createMany({
        data: batch,
        skipDuplicates: true,
      });
      roadsInserted += res.count;
      roadsSkipped += batch.length - res.count;
    } catch (err) {
      roadsFailed += batch.length;
      console.error(`Road batch ${i}-${i + slice.length} failed:`, err.message);
    }
  }

  roadGraphService.clearCache();

  console.log("\n=== OSM Import Summary ===");
  console.log(`Total OSM nodes in raw file : ${metadata.totalOsmNodes ?? "N/A"}`);
  console.log(`Total OSM ways in raw file  : ${metadata.totalOsmWays ?? "N/A"}`);
  console.log(`Filtered non-routable ways  : ${metadata.filteredWaysCount ?? "N/A"}`);
  console.log(`RoadNodes inserted          : ${nodesInserted}`);
  console.log(`RoadNodes duplicate skipped : ${nodesSkipped}`);
  console.log(`RoadNodes failed            : ${nodesFailed}`);
  console.log(`Roads inserted              : ${roadsInserted}`);
  console.log(`Roads duplicate skipped     : ${roadsSkipped}`);
  console.log(`Roads invalid               : ${roadsInvalid}`);
  console.log(`Roads failed                : ${roadsFailed}`);

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error("OSM import failed:", err.message);
  process.exit(1);
});
