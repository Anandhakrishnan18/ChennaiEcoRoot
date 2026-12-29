import path from "node:path";

/**
 * Default Chennai city bounding box: south,west,north,east
 * Covers core Chennai (Guindy, Adyar, T. Nagar, Mylapore, Egmore, Anna Nagar,
 * Ambattur, Perambur, Royapuram, Tondiarpet).
 */
export const DEFAULT_CHENNAI_BBOX = {
  south: 12.90,
  west: 80.12,
  north: 13.20,
  east: 80.32,
};

export const DATA_DIR = path.resolve(process.cwd(), "data", "osm");
export const DEFAULT_RAW_OSM_FILE = path.join(DATA_DIR, "chennai-roads.osm.json");
export const DEFAULT_PARSED_OSM_FILE = path.join(
  DATA_DIR,
  "chennai-roads.parsed.json"
);

export const ROUTABLE_HIGHWAY_TAGS = new Set([
  "motorway",
  "motorway_link",
  "trunk",
  "trunk_link",
  "primary",
  "primary_link",
  "secondary",
  "secondary_link",
  "tertiary",
  "tertiary_link",
  "unclassified",
  "residential",
  "living_street",
  "service",
]);

export const EXCLUDED_ACCESS_VALUES = new Set(["private", "no"]);

export function parseBboxString(bboxStr) {
  if (!bboxStr) return DEFAULT_CHENNAI_BBOX;
  const parts = bboxStr.split(",").map((v) => Number(v.trim()));
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
    throw new Error(
      `Invalid bounding box "${bboxStr}". Expected "south,west,north,east".`
    );
  }
  const [south, west, north, east] = parts;
  if (south >= north || west >= east) {
    throw new Error(`Invalid bounding box bounds: ${bboxStr}`);
  }
  return { south, west, north, east };
}

export function getConfiguredBbox(cliArgs = {}) {
  const raw = cliArgs.bbox || process.env.OSM_BBOX;
  return parseBboxString(raw);
}

export function parseCliArgs(argv = process.argv.slice(2)) {
  const args = {};
  for (const token of argv) {
    if (token === "--force") {
      args.force = true;
    } else if (token.startsWith("--")) {
      const [key, ...rest] = token.slice(2).split("=");
      args[key] = rest.length > 0 ? rest.join("=") : true;
    }
  }
  return args;
}

export function mapHighwayToRoadType(highwayTag) {
  switch (highwayTag) {
    case "motorway":
    case "motorway_link":
    case "trunk":
    case "trunk_link":
      return "HIGHWAY";
    case "primary":
    case "primary_link":
      return "ARTERIAL";
    case "secondary":
    case "secondary_link":
      return "SUB_ARTERIAL";
    case "tertiary":
    case "tertiary_link":
      return "COLLECTOR";
    case "service":
      return "SERVICE_ROAD";
    case "unclassified":
    case "residential":
    case "living_street":
    default:
      return "LOCAL_STREET";
  }
}

export function mapSurfaceToSurfaceType(surfaceTag) {
  if (!surfaceTag) return "UNKNOWN";
  const s = String(surfaceTag).toLowerCase();
  if (s.includes("asphalt") || s.includes("bitumen") || s.includes("tar")) {
    return "ASPHALT";
  }
  if (s.includes("concrete")) return "CONCRETE";
  if (s === "paved") return "PAVED";
  if (s === "unpaved" || s === "dirt" || s === "earth" || s === "sand") {
    return "UNPAVED";
  }
  if (s.includes("gravel") || s.includes("pebblestone")) return "GRAVEL";
  if (s.includes("cobble") || s.includes("sett") || s.includes("paving_stones")) {
    return "COBBLESTONE";
  }
  return "UNKNOWN";
}
