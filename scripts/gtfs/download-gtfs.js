import path from "node:path";
import {
  DEFAULT_GTFS_FEED_URL,
  DEFAULT_GTFS_ZIP_PATH,
  parseCliArgs,
} from "./config.js";
import { downloadGtfsFeed } from "../../src/services/gtfs/gtfs-download.service.js";

async function main() {
  const args = parseCliArgs();
  const url = args.url || DEFAULT_GTFS_FEED_URL;
  const outputPath = args.out
    ? path.resolve(process.cwd(), args.out)
    : DEFAULT_GTFS_ZIP_PATH;

  console.log(`Downloading GTFS feed from ${url}...`);
  const result = await downloadGtfsFeed({
    url,
    outputPath,
    force: Boolean(args.force),
  });

  console.log("GTFS download result:", JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error("GTFS download failed:", err.message);
  process.exit(1);
});
