import fs from "node:fs";
import { expireStaleCommunityReports } from "../../src/services/community/report-expiration.service.js";

if (fs.existsSync(".env")) {
  process.loadEnvFile(".env");
}

async function main() {
  const { default: prisma } = await import("../../src/lib/prisma.js");
  const res = await expireStaleCommunityReports();
  console.log("Community report expiration check:", JSON.stringify(res));
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error("Report expiration job failed:", err.message);
  process.exit(1);
});
