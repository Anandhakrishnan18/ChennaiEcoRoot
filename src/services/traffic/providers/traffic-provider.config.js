/**
 * Server-side traffic provider configuration.
 * Never import this file in client components.
 */
export function getTrafficProviderConfig() {
  const provider = String(process.env.TRAFFIC_PROVIDER || "").trim().toLowerCase();
  const apiKey = String(process.env.TRAFFIC_API_KEY || "").trim();
  const enabled = String(process.env.TRAFFIC_ENABLED || "false").toLowerCase() === "true";
  const refreshIntervalSeconds = Math.max(
    60,
    Number(process.env.TRAFFIC_REFRESH_INTERVAL_SECONDS || 300) || 300
  );

  return {
    provider,
    hasApiKey: apiKey.length > 0,
    apiKey,
    enabled: enabled && provider.length > 0 && apiKey.length > 0,
    refreshIntervalSeconds,
    chennaiBbox: {
      south: 12.90,
      west: 80.12,
      north: 13.20,
      east: 80.32,
    },
  };
}
