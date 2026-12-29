/**
 * Provider-independent traffic provider interface and capability matrix.
 */

export const TRAFFIC_PROVIDER_CAPABILITIES = {
  tomtom: {
    name: "TomTom Traffic API",
    supportsSegmentFlow: true,
    supportsIncidents: true,
    chennaiCoverage: "Good coverage on Chennai arterials and highways",
    authType: "API key query parameter (TRAFFIC_API_KEY)",
    usageNote: "Free tier subject to daily request limits (~2,500 non-tile calls/day).",
  },
  here: {
    name: "HERE Traffic API v7",
    supportsSegmentFlow: true,
    supportsIncidents: true,
    chennaiCoverage: "Good coverage on Chennai major corridors",
    authType: "API key or OAuth2 bearer token",
    usageNote: "Freemium/commercial quota restrictions apply.",
  },
  google_routes: {
    name: "Google Maps Platform Routes API",
    supportsSegmentFlow: false,
    supportsIncidents: false,
    chennaiCoverage: "High Chennai coverage for per-route duration/speed intervals",
    authType: "X-Goog-Api-Key header",
    usageNote: "Designed for route-level ETAs, not bulk citywide OSM segment feeds.",
  },
};

export class BaseTrafficProvider {
  constructor(name) {
    this.name = name;
  }

  isAvailable() {
    return false;
  }

  async fetchFlowObservations(_bbox) {
    throw new Error("fetchFlowObservations() must be implemented by provider.");
  }

  async fetchIncidents(_bbox) {
    throw new Error("fetchIncidents() must be implemented by provider.");
  }
}
