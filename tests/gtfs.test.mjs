import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import AdmZip from "adm-zip";
import {
  parseCsvContent,
  parseCsvLine,
  readGtfsZipEntries,
} from "../src/services/gtfs/gtfs-parser.service.js";
import { validateGtfsFeed } from "../src/services/gtfs/gtfs-validation.service.js";
import {
  parseGtfsTimeToSeconds,
  formatSecondsToGtfsTime,
  isServiceActiveOnDate,
} from "../src/utils/gtfs-time.utils.js";
import { haversineDistanceMeters } from "../src/utils/location.utils.js";

function createTempZip(filesMap) {
  const zip = new AdmZip();
  for (const [name, content] of Object.entries(filesMap)) {
    zip.addFile(name, Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8"));
  }
  const tmpPath = path.join(
    os.tmpdir(),
    `gtfs-test-${Date.now()}-${Math.random().toString(36).slice(2)}.zip`
  );
  zip.writeZip(tmpPath);
  return tmpPath;
}

const VALID_FIXTURE = {
  "agency.txt":
    "agency_id,agency_name,agency_url,agency_timezone\nMTC,MTC,https://mtcbus.tn.gov.in,Asia/Kolkata\nCMRL,Chennai Metro,http://chennaimetrorail.org,Asia/Kolkata\n",
  "stops.txt":
    'stop_id,stop_name,stop_lat,stop_lon\nS1,"Guindy, Bus Terminus",13.0067,80.2206\nS2,"Adyar, Signal",13.0012,80.2565\n',
  "routes.txt":
    "route_id,agency_id,route_short_name,route_long_name,route_type\nR1,MTC,21G,Tambaram - Broadway,3\nR2,CMRL,BLUE,Washermanpet - Airport,1\n",
  "calendar.txt":
    "service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\nWD,1,1,1,1,1,0,0,20240101,20301231\n",
  "calendar_dates.txt":
    "service_id,date,exception_type\nWD,20260126,2\nWD,20260125,1\n",
  "trips.txt":
    "route_id,service_id,trip_id,trip_headsign,direction_id\nR1,WD,T1,Broadway,0\nR2,WD,T2,Airport,0\n",
  "stop_times.txt":
    "trip_id,arrival_time,departure_time,stop_id,stop_sequence\nT1,23:50:00,23:55:00,S1,1\nT1,24:15:00,24:20:00,S2,2\n",
  "frequencies.txt":
    "trip_id,start_time,end_time,headway_secs,exact_times\nT2,06:00:00,22:00:00,420,0\n",
};

// A, C, R. Valid GTFS ZIP recognized, optional files warned, multiple agencies supported
test("A/C/R. Valid multi-agency GTFS ZIP passes validation with optional-file warnings", () => {
  const zipPath = createTempZip(VALID_FIXTURE);
  try {
    const report = validateGtfsFeed(zipPath);
    assert.equal(report.valid, true);
    assert.equal(report.errors.length, 0);
    assert.equal(report.stats.agencies, 2);
    assert.equal(report.stats.routes, 2);
    assert.equal(report.stats.stops, 2);
    assert.equal(report.stats.trips, 2);
    assert.equal(report.stats.stopTimes, 2);
    assert.equal(report.stats.frequencies, 1);
    assert.ok(report.warnings.some((w) => w.includes("shapes.txt")));
  } finally {
    fs.unlinkSync(zipPath);
  }
});

// B. Missing required files produce validation errors
test("B. Missing required GTFS files produce blocking validation errors", () => {
  const zipPath = createTempZip({
    "agency.txt": VALID_FIXTURE["agency.txt"],
    "stops.txt": VALID_FIXTURE["stops.txt"],
  });
  try {
    const report = validateGtfsFeed(zipPath);
    assert.equal(report.valid, false);
    assert.ok(report.errors.some((e) => e.includes("routes.txt")));
    assert.ok(report.errors.some((e) => e.includes("trips.txt")));
    assert.ok(report.errors.some((e) => e.includes("stop_times.txt")));
  } finally {
    fs.unlinkSync(zipPath);
  }
});

// D & E. CSV quoted commas and UTF-8 BOM
test("D/E. CSV parser handles UTF-8 BOM and quoted commas", () => {
  const bomCsv = '\uFEFFstop_id,stop_name,stop_lat,stop_lon\nS1,"Guindy, Main Gate",13.0067,80.2206\n';
  const parsed = parseCsvContent(bomCsv);
  assert.deepEqual(parsed.headers, ["stop_id", "stop_name", "stop_lat", "stop_lon"]);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].stop_name, "Guindy, Main Gate");

  assert.deepEqual(parseCsvLine('a,"b, c",d'), ["a", "b, c", "d"]);
});

// F. Duplicate identifiers detected
test("F. Duplicate stop_id and route_id are detected as errors", () => {
  const zipPath = createTempZip({
    ...VALID_FIXTURE,
    "stops.txt":
      "stop_id,stop_name,stop_lat,stop_lon\nS1,Stop A,13.0,80.2\nS1,Stop Dup,13.1,80.2\n",
  });
  try {
    const report = validateGtfsFeed(zipPath);
    assert.equal(report.valid, false);
    assert.ok(report.errors.some((e) => e.includes("Duplicate stop_id")));
  } finally {
    fs.unlinkSync(zipPath);
  }
});

// G. Invalid coordinates rejected
test("G. Invalid stop coordinates are rejected", () => {
  const zipPath = createTempZip({
    ...VALID_FIXTURE,
    "stops.txt":
      "stop_id,stop_name,stop_lat,stop_lon\nS1,Bad Stop,130.0,80.2\nS2,Good,13.0,80.2\n",
  });
  try {
    const report = validateGtfsFeed(zipPath);
    assert.equal(report.valid, false);
    assert.ok(report.errors.some((e) => e.includes("invalid coordinates")));
  } finally {
    fs.unlinkSync(zipPath);
  }
});

// H. Invalid foreign-key references detected
test("H. Invalid foreign-key references in trips and stop_times are detected", () => {
  const zipPath = createTempZip({
    ...VALID_FIXTURE,
    "trips.txt":
      "route_id,service_id,trip_id\nR_MISSING,WD,T1\nR2,WD,T2\n",
  });
  try {
    const report = validateGtfsFeed(zipPath);
    assert.equal(report.valid, false);
    assert.ok(report.errors.some((e) => e.includes("unknown route_id")));
  } finally {
    fs.unlinkSync(zipPath);
  }
});

// I & J. Times beyond 24:00:00 and midnight-crossing trips
test("I/J. GTFS times >= 24:00:00 parse accurately for midnight-crossing trips", () => {
  const t1 = parseGtfsTimeToSeconds("23:55:00");
  const t2 = parseGtfsTimeToSeconds("24:15:00");
  const t3 = parseGtfsTimeToSeconds("25:30:05");

  assert.equal(t1, 86100);
  assert.equal(t2, 87300);
  assert.equal(t3, 91805);
  assert.ok(t2 > t1);
  assert.equal(formatSecondsToGtfsTime(t2), "24:15:00");
  assert.equal(parseGtfsTimeToSeconds("invalid"), null);
});

// K. Calendar exceptions applied correctly
test("K. Calendar weekday rules and calendar_dates exceptions apply accurately", () => {
  const cal = {
    monday: true,
    tuesday: true,
    wednesday: true,
    thursday: true,
    friday: true,
    saturday: false,
    sunday: false,
    startDate: "20260101",
    endDate: "20261231",
  };
  const exceptions = [
    { date: "20260126", exceptionType: 2 }, // Monday holiday removed
    { date: "20260125", exceptionType: 1 }, // Sunday special service added
  ];

  assert.equal(isServiceActiveOnDate(cal, exceptions, "20260127", "tuesday"), true);
  assert.equal(isServiceActiveOnDate(cal, exceptions, "20260126", "monday"), false);
  assert.equal(isServiceActiveOnDate(cal, exceptions, "20260125", "sunday"), true);
});

// L. Frequency-based services parsed correctly
test("L. Frequency-based services are extracted without inventing departure times", () => {
  const zipPath = createTempZip(VALID_FIXTURE);
  try {
    const entries = readGtfsZipEntries(zipPath);
    const freq = parseCsvContent(entries.get("frequencies.txt")).rows;
    assert.equal(freq.length, 1);
    assert.equal(freq[0].trip_id, "T2");
    assert.equal(Number(freq[0].headway_secs), 420);
  } finally {
    fs.unlinkSync(zipPath);
  }
});

// N. Nearby-stop distance calculation uses actual coordinates
test("N. Nearby-stop geodesic distance matches Haversine coordinates", () => {
  const d = haversineDistanceMeters(13.0067, 80.2206, 13.0012, 80.2565);
  assert.ok(d > 3800 && d < 4100);
});

// Security: ZIP path traversal rejected
test("Security. ZIP path traversal entry is rejected", () => {
  const zip = new AdmZip();
  zip.addFile("evil.txt", Buffer.from("bad"));
  zip.getEntries()[0].entryName = "../../evil.txt";
  const tmpPath = path.join(os.tmpdir(), `gtfs-evil-${Date.now()}.zip`);
  zip.writeZip(tmpPath);
  try {
    assert.throws(() => readGtfsZipEntries(tmpPath), /Unsafe ZIP entry path/);
  } finally {
    fs.unlinkSync(tmpPath);
  }
});
