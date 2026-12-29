import { getTrafficProviderConfig } from "./traffic-provider.config.js";
import { BaseTrafficProvider } from "./traffic-provider.interface.js";

class DisabledTrafficProvider extends BaseTrafficProvider {
  constructor(reason = "Traffic provider is disabled or unconfigured.") {
    super("disabled");
    this.reason = reason;
  }

  isAvailable() {
    return false;
  }

  async fetchFlowObservations() {
    return { available: false, reason: this.reason, observations: [] };
  }

  async fetchIncidents() {
    return { available: false, reason: this.reason, incidents: [] };
  }
}

class TomTomTrafficProvider extends BaseTrafficProvider {
  constructor(apiKey) {
    super("tomtom");
    this.apiKey = apiKey;
  }

  isAvailable() {
    return Boolean(this.apiKey);
  }

  async fetchFlowObservations(bbox) {
    // TomTom Flow Segment Data requires point queries; bbox corridor sampling
    // can be configured when TRAFFIC_API_KEY is provisioned.
    const centerLat = ((bbox.south + bbox.north) / 2).toFixed(5);
    const centerLng = ((bbox.west + bbox.east) / 2).toFixed(5);
    const url = `https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json?point=${centerLat},${centerLng}&key=${encodeURIComponent(this.apiKey)}`;

    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (res.status === 401 || res.status === 403) {
      throw new Error("TomTom Traffic API authentication failed.");
    }
    if (res.status === 429) {
      throw new Error("TomTom Traffic API rate limit reached.");
    }
    if (!res.ok) {
      throw new Error(`TomTom Traffic API returned HTTP ${res.status}.`);
    }

    const data = await res.json();
    const flow = data?.flowSegmentData;
    if (!flow) return { available: true, observations: [] };

    return {
      available: true,
      observations: [
        {
          latitude: Number(centerLat),
          longitude: Number(centerLng),
          currentSpeedKmh: Number(flow.currentSpeed),
          freeFlowSpeedKmh: Number(flow.freeFlowSpeed),
          confidence: Number(flow.confidence ?? 0.8),
          observedAt: new Date().toISOString(),
        },
      ],
    };
  }

  async fetchIncidents(bbox) {
    const bboxParam = `${bbox.west},${bbox.south},${bbox.east},${bbox.north}`;
    const url = `https://api.tomtom.com/traffic/services/5/incidentDetails?bbox=${bboxParam}&key=${encodeURIComponent(this.apiKey)}`;

    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) {
      throw new Error(`TomTom Incidents API returned HTTP ${res.status}.`);
    }
    const data = await res.json();
    return {
      available: true,
      incidents: Array.isArray(data?.incidents) ? data.incidents : [],
    };
  }
}

class HereTrafficProvider extends BaseTrafficProvider {
  constructor(apiKey) {
    super("here");
    this.apiKey = apiKey;
  }

  isAvailable() {
    return Boolean(this.apiKey);
  }

  async fetchFlowObservations(bbox) {
    const inParam = `bbox:${bbox.west},${bbox.south},${bbox.east},${bbox.north}`;
    const url = `https://data.traffic.hereapi.com/v7/flow?in=${encodeURIComponent(inParam)}&locationReferencing=shape&apiKey=${encodeURIComponent(this.apiKey)}`;

    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (res.status === 401 || res.status === 403) {
      throw new Error("HERE Traffic API authentication failed.");
    }
    if (res.status === 429) {
      throw new Error("HERE Traffic API rate limit reached.");
    }
    if (!res.ok) {
      throw new Error(`HERE Traffic API returned HTTP ${res.status}.`);
    }

    const data = await res.json();
    return {
      available: true,
      observations: Array.isArray(data?.results) ? data.results : [],
    };
  }

  async fetchIncidents(bbox) {
    const inParam = `bbox:${bbox.west},${bbox.south},${bbox.east},${bbox.north}`;
    const url = `https://data.traffic.hereapi.com/v7/incidents?in=${encodeURIComponent(inParam)}&locationReferencing=shape&apiKey=${encodeURIComponent(this.apiKey)}`;

    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) {
      throw new Error(`HERE Incidents API returned HTTP ${res.status}.`);
    }
    const data = await res.json();
    return {
      available: true,
      incidents: Array.isArray(data?.results) ? data.results : [],
    };
  }
}

export function createTrafficProvider(overrideConfig = null) {
  const cfg = overrideConfig || getTrafficProviderConfig();

  if (!cfg.enabled || !cfg.hasApiKey) {
    return new DisabledTrafficProvider(
      "Live traffic is disabled or TRAFFIC_API_KEY is not configured."
    );
  }

  switch (cfg.provider) {
    case "tomtom":
      return new TomTomTrafficProvider(cfg.apiKey);
    case "here":
      return new HereTrafficProvider(cfg.apiKey);
    default:
      return new DisabledTrafficProvider(
        `Unsupported or unconfigured traffic provider: "${cfg.provider || "none"}".`
      );
  }
}
