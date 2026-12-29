import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_GTFS_FEED_KEY,
  DEFAULT_GTFS_FEED_URL,
  DEFAULT_GTFS_ZIP_PATH,
  parseCliArgs,
} from "./config.js";

if (fs.existsSync(".env")) {
  process.loadEnvFile(".env");
}

async function main() {
  const { importGtfsFeed } = await import(
    "../../src/services/gtfs/gtfs-import.service.js"
  );
  const { default: prisma } = await import("../../src/lib/prisma.js");

  const args = parseCliArgs();
  const zipPath = args.in
    ? path.resolve(process.cwd(), args.in)
    : DEFAULT_GTFS_ZIP_PATH;
  const sourceUrl = args.url || DEFAULT_GTFS_FEED_URL;
  const feedKey = args.feed || DEFAULT_GTFS_FEED_KEY;

  console.log(`Importing GTFS feed from ${zipPath}...`);
  const result = await importGtfsFeed({
    zipPath,
    sourceUrl,
    feedKey,
    force: Boolean(args.force),
  });

  console.log("\n=== GTFS Import Summary ===");
  console.log(JSON.stringify(result, null, 2));

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error("GTFS import failed:", err.message);
  process.exit(1);
});
