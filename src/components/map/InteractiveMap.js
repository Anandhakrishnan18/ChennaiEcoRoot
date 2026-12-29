"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Map, Loader2, AlertCircle } from "lucide-react";

const LeafletMapCanvas = dynamic(
  () => import("@/components/map/LeafletMapCanvas"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#F7FAF8] text-xs text-[#718078]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#16834A]" />
        <span>Loading Chennai OpenStreetMap...</span>
      </div>
    ),
  }
);

/**
 * Responsive React Leaflet interactive map wrapper for Chennai Eco Roots.
 */
export default function InteractiveMap({
  origin = null,
  destination = null,
  routes = null,
  selectedRouteId = null,
  routeCoordinates = null,
  routeMode = "road",
  transitStops = null,
  transitShape = null,
  showTrafficOverlay = false,
  trafficConditions = null,
  roadClosures = null,
  showCommunityReports = false,
  communityReports = null,
  onMapClick = null,
  title = "Chennai Interactive Map",
  heightClass = "h-80 sm:h-96",
  showControls = true,
  className = "",
}) {
  const [userPosition, setUserPosition] = useState(null);
  const [geoError, setGeoError] = useState("");

  return (
    <div
      className={`overflow-hidden rounded-2xl border border-[#E5ECE7] bg-white shadow-sm ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5ECE7] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Map className="h-4 w-4 text-[#16834A]" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-[#1C2922]">{title}</h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
          {origin && (
            <span className="rounded-full bg-[#E7F5EC] px-2.5 py-0.5 text-[#116638]">
              A: {origin.name}
            </span>
          )}
          {destination && (
            <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-amber-800">
              B: {destination.name}
            </span>
          )}
          {!origin && !destination && (
            <span className="rounded-full bg-[#F7FAF8] border border-[#E5ECE7] px-2.5 py-0.5 text-[#718078]">
              OpenStreetMap
            </span>
          )}
        </div>
      </div>

      <div className={`relative w-full ${heightClass}`}>
        <LeafletMapCanvas
          origin={origin}
          destination={destination}
          userPosition={userPosition}
          routes={routes}
          selectedRouteId={selectedRouteId}
          routeCoordinates={routeCoordinates}
          routeMode={routeMode}
          transitStops={transitStops}
          transitShape={transitShape}
          showTrafficOverlay={showTrafficOverlay}
          trafficConditions={trafficConditions}
          roadClosures={roadClosures}
          showCommunityReports={showCommunityReports}
          communityReports={communityReports}
          onMapClick={onMapClick}
          onUserLocation={setUserPosition}
          onLocationError={setGeoError}
          showControls={showControls}
        />
      </div>

      <div className="flex items-center justify-between border-t border-[#E5ECE7] bg-[#F7FAF8] px-4 py-1.5 text-[11px] text-[#718078]">
        <span>Map &amp; road data: &copy; OpenStreetMap contributors (ODbL)</span>
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#16834A] hover:underline"
        >
          OpenStreetMap License
        </a>
      </div>

      {geoError && (
        <div className="flex items-center gap-2 border-t border-[#E5ECE7] bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span>{geoError}</span>
        </div>
      )}
    </div>
  );
}
