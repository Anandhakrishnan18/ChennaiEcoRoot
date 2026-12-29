import path from "node:path";
import { DEFAULT_GTFS_ZIP_PATH, parseCliArgs } from "./config.js";
import { validateGtfsFeed } from "../../src/services/gtfs/gtfs-validation.service.js";

async function main() {
  const args = parseCliArgs();
  const zipPath = args.in
    ? path.resolve(process.cwd(), args.in)
    : DEFAULT_GTFS_ZIP_PATH;

  console.log(`Validating GTFS archive: ${zipPath}...`);
  const report = validateGtfsFeed(zipPath);
  console.log(JSON.stringify(report, null, 2));

  if (!report.valid) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("GTFS validation failed:", err.message);
  process.exit(1);
});
