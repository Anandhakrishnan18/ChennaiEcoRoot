"use client";

import { useState, useRef } from "react";
import {
  Ruler,
  Clock,
  Layers,
  AlertCircle,
  Loader2,
  Play,
  CheckCircle2,
  GitBranch,
  Award,
  Leaf,
  Footprints,
  Car,
  Sparkles,
} from "lucide-react";
import LocationSearch from "@/components/forms/LocationSearch";
import InteractiveMap from "@/components/map/InteractiveMap";
import Button from "@/components/common/Button";

function getCategoryBadgeClass(category) {
  switch (category) {
    case "Recommended Route":
    case "Recommended Walking Route":
      return "bg-[#16834A] text-white";
    case "Most Eco-Friendly":
    case "Best Pedestrian Infrastructure":
      return "bg-[#E7F5EC] text-[#116638] border border-[#16834A]/30";
    case "Shortest Distance":
    case "Shortest Walking Route":
      return "bg-sky-50 text-sky-800 border border-sky-200";
    case "Fastest Estimated":
      return "bg-amber-50 text-amber-800 border border-amber-200";
    default:
      return "bg-[#F7FAF8] text-[#718078] border border-[#E5ECE7]";
  }
}

/**
 * Interactive multi-route calculation and comparison view supporting
 * Road Routing, Traffic & Closure-Aware Routing, and Walking & Shortcuts.
 */
export default function RoutesComparisonView({
  initialOrigin = "",
  initialDestination = "",
}) {
  const [origin, setOrigin] = useState(null);
  const [destination, setDestination] = useState(null);
  const [travelMode, setTravelMode] = useState("road"); // "road" | "walking"
  const [algorithm, setAlgorithm] = useState("astar");
  const [trafficAware, setTrafficAware] = useState(true);
  const [showTrafficOverlay, setShowTrafficOverlay] = useState(false);
  const [trafficStatus, setTrafficStatus] = useState(null);
  const [trafficConditions, setTrafficConditions] = useState([]);
  const [roadClosures, setRoadClosures] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const requestIdRef = useRef(0);

  function clearResults() {
    requestIdRef.current += 1;
    setRoutes([]);
    setSelectedRouteId(null);
    setErrorMsg("");
  }

  function handleModeChange(nextMode) {
    setTravelMode(nextMode);
    clearResults();
  }

  function handleOriginChange(next) {
    setOrigin(next);
    clearResults();
  }

  function handleDestinationChange(next) {
    setDestination(next);
    clearResults();
  }

  function handleSwap() {
    const nextOrigin = destination;
    const nextDest = origin;
    setOrigin(nextOrigin);
    setDestination(nextDest);
    clearResults();
  }

  async function handleCalculateRoute() {
    clearResults();

    if (!origin || !destination) {
      setErrorMsg(
        "Please select valid Starting Location and Destination suggestions before calculating routes."
      );
      return;
    }

    const currentReqId = requestIdRef.current;
    setLoading(true);

    const endpoint =
      travelMode === "walking"
        ? "/api/routes/walking"
        : trafficAware
          ? "/api/routes/traffic"
          : "/api/routes/calculate";

    const payload =
      travelMode === "walking"
        ? {
            origin: {
              name: origin.name,
              latitude: origin.latitude,
              longitude: origin.longitude,
            },
            destination: {
              name: destination.name,
              latitude: destination.latitude,
              longitude: destination.longitude,
            },
            k: 3,
          }
        : {
            origin: {
              name: origin.name,
              latitude: origin.latitude,
              longitude: origin.longitude,
            },
            destination: {
              name: destination.name,
              latitude: destination.latitude,
              longitude: destination.longitude,
            },
            algorithm,
            k: 3,
            ...(trafficAware ? { trafficAware: true, avoidClosures: true } : {}),
          };

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (currentReqId !== requestIdRef.current) {
        return;
      }

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Unable to calculate routes.");
      }

      const calculatedRoutes = Array.isArray(data.routes) ? data.routes : [];
      setRoutes(calculatedRoutes);
      setTrafficStatus(data.dataFreshness || null);
      setSelectedRouteId(
        data.recommendedRoute?.routeId || calculatedRoutes[0]?.routeId || null
      );

      if (showTrafficOverlay) {
        try {
          const [condRes, clRes] = await Promise.all([
            fetch("/api/traffic/conditions?limit=50"),
            fetch("/api/traffic/closures"),
          ]);
          const condData = await condRes.json();
          const clData = await clRes.json();
          if (condData.success) setTrafficConditions(condData.items || []);
          if (clData.success) setRoadClosures(clData.items || []);
        } catch {
          // Non-fatal overlay fetch
        }
      }
    } catch (err) {
      if (currentReqId === requestIdRef.current) {
        setErrorMsg(err.message || "Route calculation failed.");
      }
    } finally {
      if (currentReqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }

  return (
    <div className="space-y-6">
      <LocationSearch
        origin={origin}
        destination={destination}
        onOriginChange={handleOriginChange}
        onDestinationChange={handleDestinationChange}
        onSwap={handleSwap}
        showRouteButton={false}
      />

      {/* Mode & Algorithm Selector + Calculate Action */}
      <section className="rounded-2xl border border-[#E5ECE7] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            {/* Travel Mode Switch */}
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-[#1C2922]">Mode:</span>
              <div className="inline-flex rounded-xl border border-[#E5ECE7] bg-[#F7FAF8] p-1">
                <button
                  type="button"
                  onClick={() => handleModeChange("road")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    travelMode === "road"
                      ? "bg-[#16834A] text-white shadow-sm"
                      : "text-[#718078] hover:text-[#1C2922]"
                  }`}
                >
                  <Car className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Road</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleModeChange("walking")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    travelMode === "walking"
                      ? "bg-[#0D9488] text-white shadow-sm"
                      : "text-[#718078] hover:text-[#1C2922]"
                  }`}
                >
                  <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Walking &amp; Shortcuts</span>
                </button>
              </div>
            </div>

            {travelMode === "road" && (
              <>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-[#1C2922]">
                    Algorithm:
                  </span>
                  <div className="inline-flex rounded-xl border border-[#E5ECE7] bg-[#F7FAF8] p-1">
                    <button
                      type="button"
                      onClick={() => setAlgorithm("astar")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        algorithm === "astar"
                          ? "bg-[#16834A] text-white shadow-sm"
                          : "text-[#718078] hover:text-[#1C2922]"
                      }`}
                    >
                      A* Search
                    </button>
                    <button
                      type="button"
                      onClick={() => setAlgorithm("dijkstra")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        algorithm === "dijkstra"
                          ? "bg-[#16834A] text-white shadow-sm"
                          : "text-[#718078] hover:text-[#1C2922]"
                      }`}
                    >
                      Dijkstra
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1C2922] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={trafficAware}
                      onChange={(e) => {
                        setTrafficAware(e.target.checked);
                        clearResults();
                      }}
                      className="h-3.5 w-3.5 accent-[#16834A]"
                    />
                    <span>Traffic &amp; Closure-Aware</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#718078] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showTrafficOverlay}
                      onChange={(e) => setShowTrafficOverlay(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#16834A]"
                    />
                    <span>Map Traffic Layer</span>
                  </label>
                </div>
              </>
            )}
          </div>

          <Button
            variant="primary"
            size="md"
            onClick={handleCalculateRoute}
            disabled={loading}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {loading
                ? "Calculating..."
                : travelMode === "walking"
                  ? "Find Walking Routes"
                  : "Calculate Routes"}
            </span>
          </Button>
        </div>

        {(initialOrigin || initialDestination) && (!origin || !destination) && (
          <p className="mt-3 text-xs text-[#718078]">
            Pre-filled query: {initialOrigin || "—"} &rarr;{" "}
            {initialDestination || "—"}. Select exact suggestions above to load
            verified coordinates.
          </p>
        )}

        {errorMsg && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
              aria-hidden="true"
            />
            <p>{errorMsg}</p>
          </div>
        )}
      </section>

      {/* Ranked Route Comparison Cards */}
      {routes.length > 0 && (
        <section aria-label="Ranked route alternatives" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#1C2922]">
              {routes.length} Ranked{" "}
              {travelMode === "walking" ? "Walking " : ""}
              {routes.length === 1 ? "Route" : "Alternatives"}
            </h2>
            <p className="text-xs text-[#718078]">
              {travelMode === "walking"
                ? "Static walking estimates (~5 km/h). Scores reflect distance, infrastructure, surface metadata, and suitability."
                : trafficAware
                  ? "Traffic-aware ranking profile (25% Distance, 35% Time, 20% Road Quality, 20% Eco)."
                  : "Weighted score: Distance (30%), Est. Time (25%), Road Quality (20%), Eco Suitability (25%)."}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {routes.map((route) => {
              const isSelected = route.routeId === selectedRouteId;
              const overlapPct = Math.round((route.similarityScore ?? 0) * 100);
              const categories = Array.isArray(route.recommendationCategories)
                ? route.recommendationCategories
                : [route.label];
              const savedMeters = route.shortcutSummary?.totalSavedMeters || 0;
              const shortcutCount = route.shortcutSummary?.shortcuts?.length || 0;

              return (
                <article
                  key={route.routeId}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm transition-all ${
                    isSelected
                      ? "border-[#16834A] ring-2 ring-[#16834A]/20"
                      : route.isRecommended
                        ? "border-[#16834A]/50 hover:border-[#16834A]"
                        : "border-[#E5ECE7] hover:border-[#cfdcd4]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1C2922]">
                        {route.isRecommended && (
                          <Award
                            className="h-4 w-4 text-[#16834A]"
                            aria-hidden="true"
                          />
                        )}
                        Rank #{route.rank ?? "—"}
                      </span>

                      <span className="rounded-lg bg-[#E7F5EC] px-2.5 py-1 text-xs font-bold text-[#116638]">
                        Score: {route.totalScore ?? "—"}/100
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {categories.map((cat) => (
                        <span
                          key={cat}
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getCategoryBadgeClass(
                            cat
                          )}`}
                        >
                          {cat}
                        </span>
                      ))}
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <dt className="flex items-center gap-1 text-xs text-[#718078]">
                          <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                          Distance
                        </dt>
                        <dd className="mt-0.5 font-bold text-[#1C2922]">
                          {route.distanceKm} km
                        </dd>
                        <dd className="text-[11px] text-[#718078]">
                          {route.distanceMeters} m
                        </dd>
                      </div>

                      <div>
                        <dt className="flex items-center gap-1 text-xs text-[#718078]">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {travelMode === "walking" ? "Walk Time" : "Est. Time"}
                        </dt>
                        <dd className="mt-0.5 font-bold text-[#1C2922]">
                          ~
                          {travelMode === "road" && route.hasLiveTraffic
                            ? route.trafficAdjustedTimeMinutes
                            : route.estimatedTimeMinutes}{" "}
                          min
                        </dd>
                        <dd className="text-[11px] text-[#718078]">
                          {travelMode === "walking"
                            ? `~${route.walkingSpeedKmh || 5} km/h`
                            : route.hasLiveTraffic
                              ? "Traffic-adjusted"
                              : "Static estimate"}
                        </dd>
                      </div>
                    </dl>

                    {travelMode === "walking" &&
                      (shortcutCount > 0 || savedMeters > 0) && (
                        <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#16834A]/25 bg-[#E7F5EC]/70 px-3 py-2 text-[11px] font-medium text-[#116638]">
                          <Sparkles className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {shortcutCount} shortcut segment(s)
                            {savedMeters > 0
                              ? ` • Saves ${savedMeters} m (${route.shortcutSummary.totalSavedPercent}%)`
                              : ""}
                          </span>
                        </div>
                      )}

                    {travelMode === "walking" ? (
                      <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-[#E5ECE7] bg-[#F7FAF8] p-3 text-[11px]">
                        <div className="flex justify-between">
                          <span className="text-[#718078]">Distance</span>
                          <span className="font-semibold text-[#1C2922]">
                            {route.distanceScore}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#718078]">Infra</span>
                          <span className="font-semibold text-[#1C2922]">
                            {route.infrastructureScore}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#718078]">Surface</span>
                          <span className="font-semibold text-[#1C2922]">
                            {route.surfaceScore}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#718078]">Suitability</span>
                          <span className="font-semibold text-[#116638]">
                            {route.pedestrianSuitabilityScore}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-[#E5ECE7] bg-[#F7FAF8] p-3 text-[11px]">
                        <div className="flex justify-between">
                          <span className="text-[#718078]">Distance</span>
                          <span className="font-semibold text-[#1C2922]">
                            {route.distanceScore}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#718078]">Est. Time</span>
                          <span className="font-semibold text-[#1C2922]">
                            {route.travelTimeScore}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#718078]">Road Quality</span>
                          <span className="font-semibold text-[#1C2922]">
                            {route.roadQualityScore}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="inline-flex items-center gap-0.5 text-[#718078]">
                            <Leaf
                              className="h-3 w-3 text-[#16834A]"
                              aria-hidden="true"
                            />
                            Eco
                          </span>
                          <span className="font-semibold text-[#116638]">
                            {route.ecoScore}
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="mt-3 flex items-center justify-between text-xs text-[#718078]">
                      <span className="inline-flex items-center gap-1.5">
                        <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                        {route.segmentCount} segments
                      </span>
                      {travelMode === "road" && route.routeId !== "route-1" && (
                        <span className="inline-flex items-center gap-1">
                          <GitBranch className="h-3 w-3" aria-hidden="true" />
                          {overlapPct}% overlap
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 border-t border-[#E5ECE7] pt-3">
                    <Button
                      variant={isSelected ? "primary" : "outline"}
                      size="sm"
                      className="w-full"
                      onClick={() => setSelectedRouteId(route.routeId)}
                    >
                      {isSelected && (
                        <CheckCircle2
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      )}
                      <span>{isSelected ? "Selected Route" : "Select Route"}</span>
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {trafficStatus && travelMode === "road" && trafficAware && (
        <p className="text-xs text-[#718078]">
          Traffic status:{" "}
          {trafficStatus.available
            ? `Live (${trafficStatus.provider})`
            : "Live traffic feed disabled/unavailable — using static road speeds and verified closures."}
        </p>
      )}

      <InteractiveMap
        origin={origin}
        destination={destination}
        routes={routes}
        selectedRouteId={selectedRouteId}
        routeMode={travelMode}
        showTrafficOverlay={showTrafficOverlay}
        trafficConditions={trafficConditions}
        roadClosures={roadClosures}
        title={
          travelMode === "walking"
            ? "Chennai Walking & Shortcut Map"
            : "Chennai Alternative Routes Map"
        }
        heightClass="h-96 sm:h-[480px]"
        showControls
      />
    </div>
  );
}
