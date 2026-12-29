"use client";

import { useMemo } from "react";
import L from "leaflet";
import { Marker, Popup } from "react-leaflet";
import { isValidCoordinatePair } from "@/utils/location.utils";

const MARKER_STYLES = {
  origin: {
    bg: "#16834A",
    border: "#116638",
    label: "A",
    roleTitle: "Starting Location",
  },
  destination: {
    bg: "#D97706",
    border: "#B45309",
    label: "B",
    roleTitle: "Destination",
  },
  user: {
    bg: "#2563EB",
    border: "#1D4ED8",
    label: "You",
    roleTitle: "Your Current Position",
  },
};

function createPinIcon(variant) {
  const style = MARKER_STYLES[variant] || MARKER_STYLES.origin;

  if (variant === "user") {
    return L.divIcon({
      className: "cer-user-marker",
      html: `<div style="width:18px;height:18px;border-radius:9999px;background:${style.bg};border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.3);"></div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9],
      popupAnchor: [0, -10],
    });
  }

  return L.divIcon({
    className: `cer-pin-marker-${variant}`,
    html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:${style.bg};border:2.5px solid #ffffff;color:#ffffff;font-weight:700;font-size:12px;box-shadow:0 3px 10px rgba(0,0,0,0.28);">${style.label}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -16],
  });
}

/**
 * Reusable Leaflet marker with visually distinct role styling and popup details.
 */
export default function MapMarker({ location, variant = "origin" }) {
  const icon = useMemo(() => createPinIcon(variant), [variant]);

  if (!location) return null;

  const lat = Number(location.latitude);
  const lng = Number(location.longitude);

  if (!isValidCoordinatePair(lat, lng)) {
    return null;
  }

  const style = MARKER_STYLES[variant] || MARKER_STYLES.origin;

  return (
    <Marker position={[lat, lng]} icon={icon}>
      <Popup>
        <div className="min-w-[180px] space-y-1 text-xs">
          <p
            className="font-semibold uppercase tracking-wide"
            style={{ color: style.bg }}
          >
            {style.roleTitle}
          </p>
          <p className="text-sm font-bold text-[#1C2922]">{location.name}</p>
          {location.address && (
            <p className="text-[#718078] leading-snug">{location.address}</p>
          )}
          <p className="pt-1 font-mono text-[11px] text-[#718078]">
            {lat.toFixed(5)}, {lng.toFixed(5)}
          </p>
        </div>
      </Popup>
    </Marker>
  );
}
