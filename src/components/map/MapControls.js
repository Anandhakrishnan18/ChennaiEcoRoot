"use client";

import { useState } from "react";
import { useMap } from "react-leaflet";
import { Plus, Minus, LocateFixed, RotateCcw } from "lucide-react";
import { CHENNAI_CENTER, DEFAULT_MAP_ZOOM } from "@/lib/maps";

/**
 * Accessible map zoom, reset, and explicit user-triggered geolocation controls.
 */
export default function MapControls({ onUserLocation, onLocationError }) {
  const map = useMap();
  const [locating, setLocating] = useState(false);

  function handleLocateUser() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      onLocationError?.("Geolocation is not supported by your browser.");
      return;
    }

    setLocating(true);
    onLocationError?.("");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        const coords = {
          name: "Your Current Position",
          address: "Detected via browser Geolocation API",
          latitude: Number(position.coords.latitude.toFixed(7)),
          longitude: Number(position.coords.longitude.toFixed(7)),
        };
        onUserLocation?.(coords);
        map.flyTo([coords.latitude, coords.longitude], 15, { duration: 0.75 });
      },
      (error) => {
        setLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          onLocationError?.(
            "Location permission was denied. You can still search for a starting location manually."
          );
        } else {
          onLocationError?.(
            "Unable to retrieve your current position. Please search manually."
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 60000,
      }
    );
  }

  return (
    <div className="leaflet-top leaflet-right pointer-events-auto z-[400] m-3 flex flex-col gap-1.5">
      <button
        type="button"
        onClick={() => map.zoomIn()}
        aria-label="Zoom in"
        title="Zoom in"
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5ECE7] bg-white text-[#1C2922] shadow-sm transition-colors hover:bg-[#E7F5EC] cursor-pointer"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={() => map.zoomOut()}
        aria-label="Zoom out"
        title="Zoom out"
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5ECE7] bg-white text-[#1C2922] shadow-sm transition-colors hover:bg-[#E7F5EC] cursor-pointer"
      >
        <Minus className="h-4 w-4" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={() =>
          map.setView(CHENNAI_CENTER, DEFAULT_MAP_ZOOM, { animate: true })
        }
        aria-label="Reset view to Chennai"
        title="Reset view to Chennai"
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5ECE7] bg-white text-[#718078] shadow-sm transition-colors hover:bg-[#E7F5EC] hover:text-[#1C2922] cursor-pointer"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={handleLocateUser}
        disabled={locating}
        aria-label="Center on my current position"
        title="Center on my current position"
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5ECE7] bg-white text-[#16834A] shadow-sm transition-colors hover:bg-[#E7F5EC] disabled:opacity-50 cursor-pointer"
      >
        <LocateFixed
          className={`h-4 w-4 ${locating ? "animate-pulse" : ""}`}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
