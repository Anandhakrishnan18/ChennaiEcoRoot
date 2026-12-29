import crypto from "node:crypto";
import fs from "node:fs";
import prisma from "../../lib/prisma.js";
import {
  readGtfsZipEntries,
  parseCsvContent,
  streamCsvRecords,
} from "./gtfs-parser.service.js";
import { validateGtfsFeed } from "./gtfs-validation.service.js";
import { parseGtfsTimeToSeconds } from "../../utils/gtfs-time.utils.js";
import { isValidCoordinatePair } from "../../utils/location.utils.js";

const BATCH_SIZE = 5000;

function computeFileHash(filePath) {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex").slice(0, 16);
}

/**
 * Imports a validated GTFS ZIP into MySQL using a staging-and-promotion strategy.
 * Failed imports never expose partially imported data, and identical re-imports
 * return cleanly without duplicating active feed records.
 */
export async function importGtfsFeed({
  zipPath,
  sourceUrl = "local-file",
  feedKey = "chennai-unified-gtfs",
  force = false,
} = {}) {
  if (!zipPath || !fs.existsSync(zipPath)) {
    throw new Error(`GTFS ZIP file not found: ${zipPath}`);
  }

  const validation = validateGtfsFeed(zipPath);
  if (!validation.valid) {
    const err = new Error(
      `GTFS validation failed: ${validation.errors.join("; ")}`
    );
    err.validation = validation;
    throw err;
  }

  const entries = readGtfsZipEntries(zipPath);
  const feedInfo = entries.has("feed_info.txt")
    ? parseCsvContent(entries.get("feed_info.txt")).rows[0] || {}
    : {};

  const fileHash = computeFileHash(zipPath);
  const datasetVersion = feedInfo.feed_version
    ? `${feedInfo.feed_version}-${fileHash}`
    : fileHash;
  const publisherName = feedInfo.feed_publisher_name || null;

  if (!force) {
    const existingActive = await prisma.transitFeedImport.findFirst({
      where: {
        feedKey,
        datasetVersion,
        isActive: true,
        importStatus: "ACTIVE",
      },
    });

    if (existingActive) {
      return {
        imported: false,
        skipped: true,
        reason: "Identical GTFS dataset version is already active.",
        feedImportId: existingActive.id,
        datasetVersion,
        validation,
        counts: {
          agencies: { inserted: 0, skipped: existingActive.agencyCount, rejected: 0 },
          routes: { inserted: 0, skipped: existingActive.routeCount, rejected: 0 },
          stops: { inserted: 0, skipped: existingActive.stopCount, rejected: 0 },
          trips: { inserted: 0, skipped: existingActive.tripCount, rejected: 0 },
          stopTimes: { inserted: 0, skipped: existingActive.stopTimeCount, rejected: 0 },
          shapes: { inserted: 0, skipped: existingActive.shapeCount, rejected: 0 },
        },
      };
    }
  }

  const staging = await prisma.transitFeedImport.create({
    data: {
      feedKey,
      sourceUrl,
      datasetVersion,
      publisherName,
      importStatus: "STAGING",
      isActive: false,
      validationSummary: {
        errors: validation.errors,
        warnings: validation.warnings,
        stats: validation.stats,
      },
    },
  });

  const feedImportId = staging.id;

  const counts = {
    agencies: { inserted: 0, skipped: 0, rejected: 0 },
    routes: { inserted: 0, skipped: 0, rejected: 0 },
    stops: { inserted: 0, skipped: 0, rejected: 0 },
    trips: { inserted: 0, skipped: 0, rejected: 0 },
    stopTimes: { inserted: 0, skipped: 0, rejected: 0 },
    shapes: { inserted: 0, skipped: 0, rejected: 0 },
    frequencies: { inserted: 0, skipped: 0, rejected: 0 },
    transfers: { inserted: 0, skipped: 0, rejected: 0 },
  };

  try {
    // 1. Agencies
    const agencyRows = parseCsvContent(entries.get("agency.txt")).rows;
    const agencyBatch = agencyRows.map((r) => ({
      feedImportId,
      agencyId: r.agency_id || "default",
      agencyName: (r.agency_name || "Unknown Agency").slice(0, 255),
      agencyUrl: r.agency_url ? r.agency_url.slice(0, 500) : null,
      agencyTimezone: (r.agency_timezone || "Asia/Kolkata").slice(0, 64),
      agencyPhone: r.agency_phone ? r.agency_phone.slice(0, 64) : null,
      agencyLang: r.agency_lang ? r.agency_lang.slice(0, 16) : null,
    }));
    const agencyRes = await prisma.transitAgency.createMany({
      data: agencyBatch,
      skipDuplicates: true,
    });
    counts.agencies.inserted = agencyRes.count;

    const dbAgencies = await prisma.transitAgency.findMany({
      where: { feedImportId },
      select: { id: true, agencyId: true },
    });
    const agencyMap = new Map(dbAgencies.map((a) => [a.agencyId, a.id]));

    // 2. Routes
    const routeRows = parseCsvContent(entries.get("routes.txt")).rows;
    const routeBatch = routeRows.map((r) => ({
      feedImportId,
      routeId: r.route_id,
      agencyDbId: agencyMap.get(r.agency_id || "default") ?? null,
      agencyId: r.agency_id || null,
      routeShortName: r.route_short_name ? r.route_short_name.slice(0, 100) : null,
      routeLongName: r.route_long_name ? r.route_long_name.slice(0, 500) : null,
      routeDesc: r.route_desc || null,
      routeType: Number.isInteger(Number(r.route_type)) ? Number(r.route_type) : 3,
      routeColor: r.route_color ? r.route_color.slice(0, 16) : null,
      routeTextColor: r.route_text_color ? r.route_text_color.slice(0, 16) : null,
    }));
    for (let i = 0; i < routeBatch.length; i += BATCH_SIZE) {
      const res = await prisma.transitRoute.createMany({
        data: routeBatch.slice(i, i + BATCH_SIZE),
        skipDuplicates: true,
      });
      counts.routes.inserted += res.count;
    }

    const dbRoutes = await prisma.transitRoute.findMany({
      where: { feedImportId },
      select: { id: true, routeId: true },
    });
    const routeMap = new Map(dbRoutes.map((r) => [r.routeId, r.id]));

    // 3. Stops
    const stopRows = parseCsvContent(entries.get("stops.txt")).rows;
    const stopBatch = [];
    for (const r of stopRows) {
      const lat = Number(r.stop_lat);
      const lon = Number(r.stop_lon);
      if (!r.stop_id || !r.stop_name || !isValidCoordinatePair(lat, lon)) {
        counts.stops.rejected += 1;
        continue;
      }
      stopBatch.push({
        feedImportId,
        stopId: r.stop_id,
        stopCode: r.stop_code ? r.stop_code.slice(0, 100) : null,
        stopName: r.stop_name.slice(0, 255),
        stopDesc: r.stop_desc || null,
        stopLat: Number(lat.toFixed(7)),
        stopLon: Number(lon.toFixed(7)),
        locationType: Number.isInteger(Number(r.location_type))
          ? Number(r.location_type)
          : 0,
        parentStation: r.parent_station ? r.parent_station.slice(0, 100) : null,
        wheelchairBoarding: r.wheelchair_boarding
          ? Number(r.wheelchair_boarding)
          : null,
      });
    }
    for (let i = 0; i < stopBatch.length; i += BATCH_SIZE) {
      const res = await prisma.transitStop.createMany({
        data: stopBatch.slice(i, i + BATCH_SIZE),
        skipDuplicates: true,
      });
      counts.stops.inserted += res.count;
    }

    const dbStops = await prisma.transitStop.findMany({
      where: { feedImportId },
      select: { id: true, stopId: true },
    });
    const stopMap = new Map(dbStops.map((s) => [s.stopId, s.id]));

    // 4. Calendar & Calendar Exceptions
    if (entries.has("calendar.txt")) {
      const calRows = parseCsvContent(entries.get("calendar.txt")).rows;
      const calBatch = calRows
        .filter((r) => r.service_id && r.start_date && r.end_date)
        .map((r) => ({
          feedImportId,
          serviceId: r.service_id.slice(0, 120),
          monday: r.monday === "1",
          tuesday: r.tuesday === "1",
          wednesday: r.wednesday === "1",
          thursday: r.thursday === "1",
          friday: r.friday === "1",
          saturday: r.saturday === "1",
          sunday: r.sunday === "1",
          startDate: r.start_date.slice(0, 8),
          endDate: r.end_date.slice(0, 8),
        }));
      for (let i = 0; i < calBatch.length; i += BATCH_SIZE) {
        await prisma.transitServiceCalendar.createMany({
          data: calBatch.slice(i, i + BATCH_SIZE),
          skipDuplicates: true,
        });
      }
    }

    if (entries.has("calendar_dates.txt")) {
      const cdRows = parseCsvContent(entries.get("calendar_dates.txt")).rows;
      const cdBatch = cdRows
        .filter((r) => r.service_id && r.date)
        .map((r) => ({
          feedImportId,
          serviceId: r.service_id.slice(0, 120),
          date: r.date.slice(0, 8),
          exceptionType: Number(r.exception_type) || 1,
        }));
      for (let i = 0; i < cdBatch.length; i += BATCH_SIZE) {
        await prisma.transitCalendarException.createMany({
          data: cdBatch.slice(i, i + BATCH_SIZE),
          skipDuplicates: true,
        });
      }
    }

    // 5. Shapes (optional)
    const shapeMap = new Map();
    if (entries.has("shapes.txt")) {
      const shapePointsById = new Map();
      streamCsvRecords(entries.get("shapes.txt"), (r) => {
        const lat = Number(r.shape_pt_lat);
        const lon = Number(r.shape_pt_lon);
        const seq = Number(r.shape_pt_sequence);
        if (!r.shape_id || !isValidCoordinatePair(lat, lon) || !Number.isInteger(seq)) {
          return;
        }
        if (!shapePointsById.has(r.shape_id)) {
          shapePointsById.set(r.shape_id, []);
        }
        shapePointsById.get(r.shape_id).push({
          lat: Number(lat.toFixed(7)),
          lon: Number(lon.toFixed(7)),
          seq,
          dist: r.shape_dist_traveled ? Number(r.shape_dist_traveled) : null,
        });
      });

      const shapeBatch = Array.from(shapePointsById.keys()).map((shapeId) => ({
        feedImportId,
        shapeId: shapeId.slice(0, 100),
      }));
      for (let i = 0; i < shapeBatch.length; i += BATCH_SIZE) {
        const res = await prisma.transitShape.createMany({
          data: shapeBatch.slice(i, i + BATCH_SIZE),
          skipDuplicates: true,
        });
        counts.shapes.inserted += res.count;
      }

      const dbShapes = await prisma.transitShape.findMany({
        where: { feedImportId },
        select: { id: true, shapeId: true },
      });
      for (const s of dbShapes) {
        shapeMap.set(s.shapeId, s.id);
      }

      const pointBatch = [];
      for (const [shapeId, pts] of shapePointsById.entries()) {
        const shapeDbId = shapeMap.get(shapeId);
        if (!shapeDbId) continue;
        for (const pt of pts) {
          pointBatch.push({
            shapeDbId,
            shapePtLat: pt.lat,
            shapePtLon: pt.lon,
            shapePtSequence: pt.seq,
            shapeDistTraveled: pt.dist,
          });
        }
      }
      for (let i = 0; i < pointBatch.length; i += BATCH_SIZE) {
        await prisma.transitShapePoint.createMany({
          data: pointBatch.slice(i, i + BATCH_SIZE),
          skipDuplicates: true,
        });
      }
    }

    // 6. Trips
    const tripRows = parseCsvContent(entries.get("trips.txt")).rows;
    const tripBatch = [];
    for (const r of tripRows) {
      const routeDbId = routeMap.get(r.route_id);
      if (!r.trip_id || !routeDbId) {
        counts.trips.rejected += 1;
        continue;
      }
      tripBatch.push({
        feedImportId,
        tripId: r.trip_id.slice(0, 120),
        routeDbId,
        serviceId: (r.service_id || "default").slice(0, 120),
        tripHeadsign: r.trip_headsign ? r.trip_headsign.slice(0, 255) : null,
        tripShortName: r.trip_short_name ? r.trip_short_name.slice(0, 100) : null,
        directionId:
          r.direction_id !== "" && r.direction_id !== undefined
            ? Number(r.direction_id)
            : null,
        shapeDbId: r.shape_id ? shapeMap.get(r.shape_id) ?? null : null,
      });
    }
    for (let i = 0; i < tripBatch.length; i += BATCH_SIZE) {
      const res = await prisma.transitTrip.createMany({
        data: tripBatch.slice(i, i + BATCH_SIZE),
        skipDuplicates: true,
      });
      counts.trips.inserted += res.count;
    }

    const dbTrips = await prisma.transitTrip.findMany({
      where: { feedImportId },
      select: { id: true, tripId: true },
    });
    const tripMap = new Map(dbTrips.map((t) => [t.tripId, t.id]));

    // 7. Stream-batch stop_times.txt
    let stBuffer = [];
    const stPromises = [];

    const flushStopTimes = async (batchToWrite) => {
      const res = await prisma.transitStopTime.createMany({
        data: batchToWrite,
        skipDuplicates: true,
      });
      counts.stopTimes.inserted += res.count;
    };

    streamCsvRecords(entries.get("stop_times.txt"), (r) => {
      const tripDbId = tripMap.get(r.trip_id);
      const stopDbId = stopMap.get(r.stop_id);
      const seq = Number(r.stop_sequence);
      const arrSec = parseGtfsTimeToSeconds(r.arrival_time);
      const depSec = parseGtfsTimeToSeconds(r.departure_time);

      if (
        !tripDbId ||
        !stopDbId ||
        !Number.isInteger(seq) ||
        arrSec === null ||
        depSec === null
      ) {
        counts.stopTimes.rejected += 1;
        return;
      }

      stBuffer.push({
        feedImportId,
        tripDbId,
        stopDbId,
        stopSequence: seq,
        arrivalTime: r.arrival_time.slice(0, 16),
        departureTime: r.departure_time.slice(0, 16),
        arrivalSeconds: arrSec,
        departureSeconds: depSec,
        pickupType: r.pickup_type ? Number(r.pickup_type) : null,
        dropOffType: r.drop_off_type ? Number(r.drop_off_type) : null,
      });

      if (stBuffer.length >= BATCH_SIZE) {
        const chunk = stBuffer;
        stBuffer = [];
        stPromises.push(chunk);
      }
    });

    if (stBuffer.length > 0) {
      stPromises.push(stBuffer);
    }

    for (const chunk of stPromises) {
      await flushStopTimes(chunk);
    }

    // 8. Frequencies (optional)
    if (entries.has("frequencies.txt")) {
      const freqRows = parseCsvContent(entries.get("frequencies.txt")).rows;
      const freqBatch = [];
      for (const r of freqRows) {
        const tripDbId = tripMap.get(r.trip_id);
        const startSec = parseGtfsTimeToSeconds(r.start_time);
        const endSec = parseGtfsTimeToSeconds(r.end_time);
        const headway = Number(r.headway_secs);
        if (!tripDbId || startSec === null || endSec === null || !(headway > 0)) {
          counts.frequencies.rejected += 1;
          continue;
        }
        freqBatch.push({
          feedImportId,
          tripDbId,
          startTime: r.start_time.slice(0, 16),
          endTime: r.end_time.slice(0, 16),
          startSeconds: startSec,
          endSeconds: endSec,
          headwaySecs: headway,
          exactTimes: r.exact_times ? Number(r.exact_times) : null,
        });
      }
      for (let i = 0; i < freqBatch.length; i += BATCH_SIZE) {
        const res = await prisma.transitFrequency.createMany({
          data: freqBatch.slice(i, i + BATCH_SIZE),
          skipDuplicates: true,
        });
        counts.frequencies.inserted += res.count;
      }
    }

    // 9. Transfers (optional)
    if (entries.has("transfers.txt")) {
      const trRows = parseCsvContent(entries.get("transfers.txt")).rows;
      const trBatch = [];
      for (const r of trRows) {
        const fromStopDbId = stopMap.get(r.from_stop_id);
        const toStopDbId = stopMap.get(r.to_stop_id);
        if (!fromStopDbId || !toStopDbId) {
          counts.transfers.rejected += 1;
          continue;
        }
        trBatch.push({
          feedImportId,
          fromStopDbId,
          toStopDbId,
          transferType: Number.isInteger(Number(r.transfer_type))
            ? Number(r.transfer_type)
            : 0,
          minTransferTime: r.min_transfer_time
            ? Number(r.min_transfer_time)
            : null,
        });
      }
      for (let i = 0; i < trBatch.length; i += BATCH_SIZE) {
        const res = await prisma.transitTransfer.createMany({
          data: trBatch.slice(i, i + BATCH_SIZE),
          skipDuplicates: true,
        });
        counts.transfers.inserted += res.count;
      }
    }

    // 10. Atomic Promotion: archive previous active imports & promote staging to ACTIVE
    await prisma.$transaction(async (tx) => {
      await tx.transitFeedImport.updateMany({
        where: { feedKey, isActive: true, id: { not: feedImportId } },
        data: { isActive: false, importStatus: "ARCHIVED" },
      });

      await tx.transitFeedImport.update({
        where: { id: feedImportId },
        data: {
          importStatus: "ACTIVE",
          isActive: true,
          agencyCount: counts.agencies.inserted,
          routeCount: counts.routes.inserted,
          stopCount: counts.stops.inserted,
          tripCount: counts.trips.inserted,
          stopTimeCount: counts.stopTimes.inserted,
          shapeCount: counts.shapes.inserted,
        },
      });
    });

    return {
      imported: true,
      skipped: false,
      feedImportId,
      datasetVersion,
      publisherName,
      validation,
      counts,
    };
  } catch (err) {
    // Clean up failed staging import so partial data is never exposed
    await prisma.transitFeedImport
      .update({
        where: { id: feedImportId },
        data: { importStatus: "FAILED", isActive: false },
      })
      .catch(() => {});
    throw err;
  }
}
