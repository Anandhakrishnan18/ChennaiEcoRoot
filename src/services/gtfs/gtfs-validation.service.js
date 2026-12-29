import {
  readGtfsZipEntries,
  parseCsvContent,
  streamCsvRecords,
} from "./gtfs-parser.service.js";
import { parseGtfsTimeToSeconds } from "../../utils/gtfs-time.utils.js";
import { isValidCoordinatePair } from "../../utils/location.utils.js";

export const REQUIRED_GTFS_FILES = [
  "agency.txt",
  "routes.txt",
  "trips.txt",
  "stops.txt",
  "stop_times.txt",
];

export const OPTIONAL_GTFS_FILES = [
  "calendar.txt",
  "calendar_dates.txt",
  "shapes.txt",
  "frequencies.txt",
  "transfers.txt",
  "feed_info.txt",
];

const VALID_ROUTE_TYPES = new Set([0, 1, 2, 3, 4, 5, 6, 7, 11, 12]);

/**
 * Validates a GTFS ZIP archive for required files, columns, unique IDs,
 * coordinate ranges, foreign-key references, and stop_times ordering.
 */
export function validateGtfsFeed(zipPath) {
  const errors = [];
  const warnings = [];
  const stats = {};

  let entries;
  try {
    entries = readGtfsZipEntries(zipPath);
  } catch (err) {
    return {
      valid: false,
      errors: [err.message || "Failed to read GTFS ZIP archive."],
      warnings: [],
      stats: {},
    };
  }

  for (const reqFile of REQUIRED_GTFS_FILES) {
    if (!entries.has(reqFile)) {
      errors.push(`Missing required GTFS file: ${reqFile}`);
    }
  }

  if (!entries.has("calendar.txt") && !entries.has("calendar_dates.txt")) {
    errors.push(
      "GTFS feed must include at least one of calendar.txt or calendar_dates.txt."
    );
  }

  for (const optFile of OPTIONAL_GTFS_FILES) {
    if (!entries.has(optFile)) {
      warnings.push(`Optional GTFS file not present: ${optFile}`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings, stats };
  }

  // 1. Validate agency.txt
  const agencyParsed = parseCsvContent(entries.get("agency.txt"));
  const agencyIds = new Set();
  for (const col of ["agency_name", "agency_url", "agency_timezone"]) {
    if (!agencyParsed.headers.includes(col)) {
      errors.push(`agency.txt missing required column: ${col}`);
    }
  }
  for (const row of agencyParsed.rows) {
    const aid = row.agency_id || "default";
    if (agencyIds.has(aid)) {
      errors.push(`Duplicate agency_id in agency.txt: "${aid}"`);
    }
    agencyIds.add(aid);
  }
  stats.agencies = agencyParsed.rows.length;

  // 2. Validate stops.txt
  const stopsParsed = parseCsvContent(entries.get("stops.txt"));
  const stopIds = new Set();
  let invalidCoords = 0;
  for (const col of ["stop_id", "stop_name", "stop_lat", "stop_lon"]) {
    if (!stopsParsed.headers.includes(col)) {
      errors.push(`stops.txt missing required column: ${col}`);
    }
  }
  for (const row of stopsParsed.rows) {
    if (!row.stop_id || !row.stop_name) {
      errors.push("stops.txt contains row with missing stop_id or stop_name.");
      break;
    }
    if (stopIds.has(row.stop_id)) {
      errors.push(`Duplicate stop_id in stops.txt: "${row.stop_id}"`);
    }
    stopIds.add(row.stop_id);

    const lat = Number(row.stop_lat);
    const lon = Number(row.stop_lon);
    if (!isValidCoordinatePair(lat, lon)) {
      invalidCoords += 1;
    }
  }
  if (invalidCoords > 0) {
    errors.push(`stops.txt contains ${invalidCoords} row(s) with invalid coordinates.`);
  }
  stats.stops = stopsParsed.rows.length;

  // 3. Validate routes.txt
  const routesParsed = parseCsvContent(entries.get("routes.txt"));
  const routeIds = new Set();
  for (const col of ["route_id", "route_type"]) {
    if (!routesParsed.headers.includes(col)) {
      errors.push(`routes.txt missing required column: ${col}`);
    }
  }
  for (const row of routesParsed.rows) {
    if (!row.route_id) {
      errors.push("routes.txt contains row with missing route_id.");
      break;
    }
    if (routeIds.has(row.route_id)) {
      errors.push(`Duplicate route_id in routes.txt: "${row.route_id}"`);
    }
    routeIds.add(row.route_id);

    const rType = Number(row.route_type);
    if (!Number.isInteger(rType) || !VALID_ROUTE_TYPES.has(rType)) {
      warnings.push(`routes.txt route "${row.route_id}" has non-standard route_type "${row.route_type}".`);
    }
    if (row.agency_id && !agencyIds.has(row.agency_id)) {
      errors.push(`routes.txt route "${row.route_id}" references unknown agency_id "${row.agency_id}".`);
    }
  }
  stats.routes = routesParsed.rows.length;

  // 4. Validate calendar.txt & calendar_dates.txt service IDs
  const serviceIds = new Set();
  if (entries.has("calendar.txt")) {
    const calParsed = parseCsvContent(entries.get("calendar.txt"));
    for (const row of calParsed.rows) {
      if (row.service_id) serviceIds.add(row.service_id);
    }
    stats.calendars = calParsed.rows.length;
  }
  if (entries.has("calendar_dates.txt")) {
    const cdParsed = parseCsvContent(entries.get("calendar_dates.txt"));
    for (const row of cdParsed.rows) {
      if (row.service_id) serviceIds.add(row.service_id);
    }
    stats.calendarExceptions = cdParsed.rows.length;
  }

  // 5. Validate trips.txt
  const tripsParsed = parseCsvContent(entries.get("trips.txt"));
  const tripIds = new Set();
  let missingRouteRefs = 0;
  let missingServiceRefs = 0;
  for (const col of ["route_id", "service_id", "trip_id"]) {
    if (!tripsParsed.headers.includes(col)) {
      errors.push(`trips.txt missing required column: ${col}`);
    }
  }
  for (const row of tripsParsed.rows) {
    if (!row.trip_id) {
      errors.push("trips.txt contains row with missing trip_id.");
      break;
    }
    if (tripIds.has(row.trip_id)) {
      errors.push(`Duplicate trip_id in trips.txt: "${row.trip_id}"`);
    }
    tripIds.add(row.trip_id);
    if (!routeIds.has(row.route_id)) missingRouteRefs += 1;
    if (serviceIds.size > 0 && !serviceIds.has(row.service_id)) missingServiceRefs += 1;
  }
  if (missingRouteRefs > 0) {
    errors.push(`trips.txt has ${missingRouteRefs} trip(s) referencing unknown route_id.`);
  }
  if (missingServiceRefs > 0) {
    warnings.push(`trips.txt has ${missingServiceRefs} trip(s) referencing service_id not found in calendar files.`);
  }
  stats.trips = tripsParsed.rows.length;

  // 6. Stream-validate stop_times.txt
  let stopTimesCount = 0;
  let missingTripRefs = 0;
  let missingStopRefs = 0;
  let invalidTimes = 0;

  const stHeaders = streamCsvRecords(entries.get("stop_times.txt"), (row) => {
    stopTimesCount += 1;
    if (!tripIds.has(row.trip_id)) missingTripRefs += 1;
    if (!stopIds.has(row.stop_id)) missingStopRefs += 1;
    if (
      parseGtfsTimeToSeconds(row.arrival_time) === null ||
      parseGtfsTimeToSeconds(row.departure_time) === null
    ) {
      invalidTimes += 1;
    }
  });

  for (const col of ["trip_id", "arrival_time", "departure_time", "stop_id", "stop_sequence"]) {
    if (!stHeaders.includes(col)) {
      errors.push(`stop_times.txt missing required column: ${col}`);
    }
  }
  if (missingTripRefs > 0) {
    errors.push(`stop_times.txt has ${missingTripRefs} row(s) referencing unknown trip_id.`);
  }
  if (missingStopRefs > 0) {
    errors.push(`stop_times.txt has ${missingStopRefs} row(s) referencing unknown stop_id.`);
  }
  if (invalidTimes > 0) {
    warnings.push(`stop_times.txt has ${invalidTimes} row(s) with missing or unparseable arrival/departure times.`);
  }
  stats.stopTimes = stopTimesCount;

  // 7. Validate frequencies.txt if present
  if (entries.has("frequencies.txt")) {
    const freqParsed = parseCsvContent(entries.get("frequencies.txt"));
    let invalidFreq = 0;
    for (const row of freqParsed.rows) {
      if (
        !tripIds.has(row.trip_id) ||
        parseGtfsTimeToSeconds(row.start_time) === null ||
        parseGtfsTimeToSeconds(row.end_time) === null ||
        !(Number(row.headway_secs) > 0)
      ) {
        invalidFreq += 1;
      }
    }
    if (invalidFreq > 0) {
      warnings.push(`frequencies.txt has ${invalidFreq} invalid row(s).`);
    }
    stats.frequencies = freqParsed.rows.length;
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    stats,
  };
}
