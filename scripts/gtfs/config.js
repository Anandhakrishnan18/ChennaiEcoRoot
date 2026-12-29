import path from "node:path";
import {
  DEFAULT_GTFS_FEED_KEY,
  DEFAULT_GTFS_FEED_URL,
} from "../../src/services/gtfs/gtfs-download.service.js";

export const GTFS_DATA_DIR = path.resolve(process.cwd(), "data", "gtfs");
export const DEFAULT_GTFS_ZIP_PATH = path.join(
  GTFS_DATA_DIR,
  "chennai-unified-gtfs.zip"
);

export { DEFAULT_GTFS_FEED_KEY, DEFAULT_GTFS_FEED_URL };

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
