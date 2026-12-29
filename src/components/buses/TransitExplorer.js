"use client";

import { useState, useEffect } from "react";
import { Bus, Search, MapPin, Clock, Loader2, AlertCircle } from "lucide-react";
import Input from "@/components/common/Input";
import Button from "@/components/common/Button";
import InteractiveMap from "@/components/map/InteractiveMap";

const ROUTE_TYPE_LABELS = {
  0: "Tram / Light Rail",
  1: "Metro",
  2: "Suburban Rail",
  3: "Bus",
};

export default function TransitExplorer() {
  const [tab, setTab] = useState("routes"); // "routes" | "stops"
  const [routeQuery, setRouteQuery] = useState("");
  const [stopQuery, setStopQuery] = useState("");

  const [routes, setRoutes] = useState([]);
  const [stops, setStops] = useState([]);
  const [selectedStop, setSelectedStop] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [selectedShape, setSelectedShape] = useState(null);

  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  async function fetchRoutes(q = routeQuery) {
    setLoading(true);
    setErrorMsg("");
    try {
      const params = new URLSearchParams({ limit: "12" });
      if (q.trim()) params.set("shortName", q.trim());
      const res = await fetch(`/api/transit/routes?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to load routes.");
      setRoutes(data.items || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function fetchStops(q = stopQuery) {
    setLoading(true);
    setErrorMsg("");
    try {
      const params = new URLSearchParams({ limit: "15" });
      if (q.trim()) params.set("search", q.trim());
      const res = await fetch(`/api/transit/stops?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to load stops.");
      setStops(data.items || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectStop(stop) {
    setSelectedStop(stop);
    setSelectedShape(null);
    setDetailLoading(true);
    try {
      const [detailRes, schedRes] = await Promise.all([
        fetch(`/api/transit/stops/${stop.id}`),
        fetch(`/api/transit/stops/${stop.id}/schedule?limit=15`),
      ]);
      const detailData = await detailRes.json();
      const schedData = await schedRes.json();
      if (detailData.success) setSelectedStop(detailData.stop);
      if (schedData.success) setSchedule(schedData.schedule);
    } catch {
      // Ignore detail errors silently; stop summary remains visible
    } finally {
      setDetailLoading(false);
    }
  }

  useEffect(() => {
    fetchRoutes("");
    fetchStops("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      {/* Mode Switch & Search */}
      <section className="rounded-2xl border border-[#E5ECE7] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex rounded-xl border border-[#E5ECE7] bg-[#F7FAF8] p-1">
            <button
              type="button"
              onClick={() => setTab("routes")}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                tab === "routes"
                  ? "bg-[#16834A] text-white"
                  : "text-[#718078] hover:text-[#1C2922]"
              }`}
            >
              Transit Routes
            </button>
            <button
              type="button"
              onClick={() => setTab("stops")}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                tab === "stops"
                  ? "bg-[#16834A] text-white"
                  : "text-[#718078] hover:text-[#1C2922]"
              }`}
            >
              Stops &amp; Schedules
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (tab === "routes") fetchRoutes(routeQuery);
              else fetchStops(stopQuery);
            }}
            className="flex flex-1 flex-wrap items-center gap-2 sm:max-w-md"
          >
            <div className="flex-1 min-w-[180px]">
              <Input
                icon={Search}
                placeholder={
                  tab === "routes"
                    ? "Search route number (e.g., 21G, 47A)..."
                    : "Search stop name (e.g., Guindy, Adyar)..."
                }
                value={tab === "routes" ? routeQuery : stopQuery}
                onChange={(e) =>
                  tab === "routes"
                    ? setRouteQuery(e.target.value)
                    : setStopQuery(e.target.value)
                }
              />
            </div>
            <Button type="submit" variant="primary" size="md" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
            </Button>
          </form>
        </div>

        {errorMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Results List */}
        <div className="space-y-3 lg:col-span-5">
          {tab === "routes" && (
            <>
              {routes.length === 0 && !loading && (
                <div className="rounded-2xl border border-[#E5ECE7] bg-white p-6 text-xs text-[#718078]">
                  No transit routes found. Run <code>npm run gtfs:import</code>{" "}
                  if GTFS data has not been imported yet.
                </div>
              )}
              {routes.map((r) => (
                <article
                  key={r.id}
                  className="rounded-2xl border border-[#E5ECE7] bg-white p-4 shadow-sm transition-colors hover:border-[#16834A]/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#E7F5EC] px-2.5 py-1 text-xs font-bold text-[#116638]">
                      <Bus className="h-3.5 w-3.5" aria-hidden="true" />
                      {r.routeShortName || r.routeId}
                    </span>
                    <span className="text-[11px] font-medium text-[#718078]">
                      {r.agencyName} &bull;{" "}
                      {ROUTE_TYPE_LABELS[r.routeType] || `Type ${r.routeType}`}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-[#1C2922]">
                    {r.routeLongName || "Route"}
                  </p>
                  {r.shapeCoordinates?.length >= 2 && (
                    <div className="mt-3">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedShape(r.shapeCoordinates)}
                      >
                        Show Route Shape on Map
                      </Button>
                    </div>
                  )}
                </article>
              ))}
            </>
          )}

          {tab === "stops" && (
            <>
              {stops.length === 0 && !loading && (
                <div className="rounded-2xl border border-[#E5ECE7] bg-white p-6 text-xs text-[#718078]">
                  No transit stops found.
                </div>
              )}
              {stops.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelectStop(s)}
                  className={`flex w-full items-start justify-between rounded-2xl border bg-white p-4 text-left shadow-sm transition-colors cursor-pointer ${
                    selectedStop?.id === s.id
                      ? "border-[#16834A] ring-2 ring-[#16834A]/15"
                      : "border-[#E5ECE7] hover:border-[#16834A]/50"
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-[#1C2922]">
                      {s.stopName}
                    </p>
                    <p className="mt-0.5 text-xs text-[#718078]">
                      Stop ID: {s.stopId}
                    </p>
                  </div>
                  <MapPin className="h-4 w-4 shrink-0 text-[#16834A]" />
                </button>
              ))}
            </>
          )}
        </div>

        {/* Map + Selected Stop Details */}
        <div className="space-y-4 lg:col-span-7">
          <InteractiveMap
            origin={
              selectedStop
                ? {
                    name: selectedStop.stopName,
                    latitude: selectedStop.stopLat,
                    longitude: selectedStop.stopLon,
                  }
                : null
            }
            transitStops={stops}
            transitShape={selectedShape}
            title="Chennai Public Transport Map"
            heightClass="h-80 sm:h-96"
          />

          {selectedStop && (
            <section className="rounded-2xl border border-[#E5ECE7] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#1C2922]">
                  {selectedStop.stopName}
                </h3>
                {detailLoading && (
                  <Loader2 className="h-4 w-4 animate-spin text-[#16834A]" />
                )}
              </div>

              {selectedStop.routes?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {selectedStop.routes.slice(0, 12).map((rt) => (
                    <span
                      key={rt.id}
                      className="rounded-full bg-[#E7F5EC] px-2.5 py-0.5 text-xs font-semibold text-[#116638]"
                    >
                      {rt.routeShortName || rt.routeId}
                    </span>
                  ))}
                </div>
              )}

              {schedule && (
                <div className="mt-4 border-t border-[#E5ECE7] pt-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#1C2922]">
                    <Clock className="h-3.5 w-3.5 text-[#16834A]" />
                    Scheduled Departures ({schedule.serviceDate})
                  </p>
                  {schedule.departures.length === 0 ? (
                    <p className="mt-2 text-xs text-[#718078]">
                      No scheduled departures found for this service date.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-1.5 max-h-56 overflow-y-auto">
                      {schedule.departures.map((dep, i) => (
                        <div
                          key={`${dep.tripId}-${i}`}
                          className="flex items-center justify-between rounded-lg bg-[#F7FAF8] px-3 py-1.5 text-xs"
                        >
                          <span className="font-semibold text-[#1C2922]">
                            {dep.route.routeShortName || dep.route.routeId}
                            {dep.tripHeadsign ? ` → ${dep.tripHeadsign}` : ""}
                          </span>
                          <span className="font-mono text-[#116638]">
                            {dep.departureTime}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
