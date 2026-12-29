"use client";

import { useState } from "react";
import LocationSearch from "@/components/forms/LocationSearch";
import InteractiveMap from "@/components/map/InteractiveMap";

/**
 * Synchronized LocationSearch + InteractiveMap workspace reused across
 * Landing, Dashboard, and Explore pages.
 */
export default function LocationExplorerWorkspace({
  mapTitle = "Chennai Interactive Map",
  mapHeightClass = "h-80 sm:h-96",
  showRouteButton = true,
  className = "",
}) {
  const [origin, setOrigin] = useState(null);
  const [destination, setDestination] = useState(null);

  function handleSwap() {
    setOrigin(destination);
    setDestination(origin);
  }

  return (
    <div className={`space-y-5 ${className}`}>
      <LocationSearch
        origin={origin}
        destination={destination}
        onOriginChange={setOrigin}
        onDestinationChange={setDestination}
        onSwap={handleSwap}
        showRouteButton={showRouteButton}
      />

      <InteractiveMap
        origin={origin}
        destination={destination}
        title={mapTitle}
        heightClass={mapHeightClass}
        showControls
      />
    </div>
  );
}
