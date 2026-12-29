import fs from "node:fs";
import path from "node:path";

export const DEFAULT_GTFS_FEED_KEY = "chennai-unified-gtfs";
export const DEFAULT_GTFS_FEED_URL =
  process.env.GTFS_FEED_URL ||
  "https://raw.githubusercontent.com/ungalsoththu/ChennaiGTFS/main/data/chennai-unified-gtfs.zip";

function isZipBufferValid(buffer) {
  return (
    Buffer.isBuffer(buffer) &&
    buffer.length > 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  );
}

/**
 * Downloads a GTFS ZIP archive atomically, preserving any existing valid file
 * if the download fails, and records download metadata.
 */
export async function downloadGtfsFeed({
  url = DEFAULT_GTFS_FEED_URL,
  outputPath,
  force = false,
} = {}) {
  if (!outputPath) {
    throw new Error("outputPath is required for downloadGtfsFeed.");
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  if (!force && fs.existsSync(outputPath)) {
    const existing = fs.readFileSync(outputPath);
    if (isZipBufferValid(existing)) {
      return {
        downloaded: false,
        skipped: true,
        filePath: outputPath,
        bytes: existing.length,
        sourceUrl: url,
      };
    }
  }

  const response = await fetch(url, {
    method: "GET",
    headers: {
      "User-Agent": "ChennaiEcoRoots/0.1 (GTFS Importer)",
    },
    signal: AbortSignal.timeout(120_000),
  });

  if (!response.ok) {
    throw new Error(
      `GTFS download failed with HTTP ${response.status} from ${url}`
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (!isZipBufferValid(buffer)) {
    throw new Error("Downloaded file is not a valid ZIP archive.");
  }

  const tmpPath = `${outputPath}.tmp`;
  fs.writeFileSync(tmpPath, buffer);
  fs.renameSync(tmpPath, outputPath);

  const metadata = {
    sourceUrl: url,
    filePath: outputPath,
    bytes: buffer.length,
    downloadedAt: new Date().toISOString(),
  };

  fs.writeFileSync(
    `${outputPath}.meta.json`,
    JSON.stringify(metadata, null, 2),
    "utf8"
  );

  return {
    downloaded: true,
    skipped: false,
    ...metadata,
  };
}
