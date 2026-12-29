import fs from "node:fs";
import path from "node:path";
import {
  DATA_DIR,
  DEFAULT_RAW_OSM_FILE,
  getConfiguredBbox,
  parseCliArgs,
  ROUTABLE_HIGHWAY_TAGS,
} from "./config.js";

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

function buildOverpassQuery(bbox) {
  const highwayRegex = Array.from(ROUTABLE_HIGHWAY_TAGS).join("|");
  const bboxStr = `${bbox.south},${bbox.west},${bbox.north},${bbox.east}`;
  return `
[out:json][timeout:180];
(
  way["highway"~"^(${highwayRegex})$"](${bboxStr});
);
(._;>;);
out body;
`.trim();
}

function isValidExistingOsmFile(filePath) {
  if (!fs.existsSync(filePath)) return false;
  try {
    const stat = fs.statSync(filePath);
    if (stat.size < 1024) return false;
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.elements) && parsed.elements.length > 0;
  } catch {
    return false;
  }
}

async function fetchFromOverpass(query) {
  let lastError = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    console.log(`Requesting Chennai road data from ${endpoint}...`);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          "User-Agent": "ChennaiEcoRoots/0.1 (OSM Road Importer)",
        },
        body: new URLSearchParams({ data: query }).toString(),
        signal: AbortSignal.timeout(190_000),
      });

      if (response.status === 429) {
        lastError = new Error(`Overpass rate limit (429) at ${endpoint}`);
        continue;
      }

      if (!response.ok) {
        lastError = new Error(
          `Overpass HTTP ${response.status} from ${endpoint}`
        );
        continue;
      }

      const text = await response.text();
      const json = JSON.parse(text);

      if (!Array.isArray(json?.elements) || json.elements.length === 0) {
        lastError = new Error(`Empty elements array returned by ${endpoint}`);
        continue;
      }

      return { endpoint, text, elementCount: json.elements.length };
    } catch (err) {
      lastError = err;
      console.warn(`Overpass attempt failed (${endpoint}): ${err.message}`);
    }
  }

  throw lastError || new Error("All Overpass endpoints failed.");
}

async function main() {
  const args = parseCliArgs();
  const bbox = getConfiguredBbox(args);
  const outputPath = args.out
    ? path.resolve(process.cwd(), args.out)
    : DEFAULT_RAW_OSM_FILE;

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.mkdirSync(DATA_DIR, { recursive: true });

  if (!args.force && isValidExistingOsmFile(outputPath)) {
    console.log(
      `Valid OSM source file already exists at ${outputPath}. Skipping download (pass --force to re-download).`
    );
    return;
  }

  console.log(
    `Downloading OSM road network for Chennai bbox: [${bbox.south}, ${bbox.west}, ${bbox.north}, ${bbox.east}]`
  );

  const query = buildOverpassQuery(bbox);
  const { endpoint, text, elementCount } = await fetchFromOverpass(query);

  // Atomic write so incomplete downloads never overwrite valid files
  const tmpPath = `${outputPath}.tmp`;
  fs.writeFileSync(tmpPath, text, "utf8");
  fs.renameSync(tmpPath, outputPath);

  console.log(
    `Saved ${elementCount} OSM elements from ${endpoint} to ${outputPath}`
  );
}

main().catch((err) => {
  console.error("OSM download failed:", err.message);
  process.exit(1);
});
