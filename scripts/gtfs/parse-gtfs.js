import path from "node:path";
import { DEFAULT_GTFS_ZIP_PATH, parseCliArgs } from "./config.js";
import {
  readGtfsZipEntries,
  parseCsvContent,
} from "../../src/services/gtfs/gtfs-parser.service.js";

async function main() {
  const args = parseCliArgs();
  const zipPath = args.in
    ? path.resolve(process.cwd(), args.in)
    : DEFAULT_GTFS_ZIP_PATH;

  const entries = readGtfsZipEntries(zipPath);
  const summary = {};

  for (const [name, buf] of entries.entries()) {
    if (name === "stop_times.txt") {
      summary[name] = { bytes: buf.length, note: "streamed during import" };
    } else {
      const parsed = parseCsvContent(buf);
      summary[name] = {
        columns: parsed.headers,
        rows: parsed.rows.length,
      };
    }
  }

  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error("GTFS parse failed:", err.message);
  process.exit(1);
});
