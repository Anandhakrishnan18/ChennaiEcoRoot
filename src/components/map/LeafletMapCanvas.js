"use client";

import { useEffect, useState } from "react";
import L from "leaflet";
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import {
  CHENNAI_CENTER,
  DEFAULT_MAP_ZOOM,
  OSM_TILE_URL,
  OSM_ATTRIBUTION,
} from "@/lib/maps";
import { isValidCoordinatePair } from "@/utils/location.utils";
import MapMarker from "@/components/map/MapMarker";
import MapControls from "@/components/map/MapControls";

const UNSELECTED_COLORS = ["#64748B", "#0EA5E9", "#8B5CF6", "#EC4899"];

/**
 * Synchronizes Leaflet viewport when origin, destination, or route polylines change.
 */
function MapViewportSync({ origin, destination, routes, routeCoordinates }) {
  const map = useMap();

  useEffect(() => {
    const allPoints = [];

    if (Array.isArray(routes) && routes.length > 0) {
      for (const r of routes) {
        if (Array.isArray(r.coordinates)) {
          for (const pt of r.coordinates) {
            allPoints.push(pt);
          }
        }
      }
    } else if (Array.isArray(routeCoordinates) && routeCoordinates.length >= 2) {
      for (const pt of routeCoordinates) {
        allPoints.push(pt);
      }
    }

    if (allPoints.length >= 2) {
      const bounds = L.latLngBounds(allPoints);
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 16 });
      return;
    }

    const hasOrigin =
      origin &&
      isValidCoordinatePair(Number(origin.latitude), Number(origin.longitude));
    const hasDestination =
      destination &&
      isValidCoordinatePair(
        Number(destination.latitude),
        Number(destination.longitude)
      );

    if (hasOrigin && hasDestination) {
      const bounds = L.latLngBounds(
        [Number(origin.latitude), Number(origin.longitude)],
        [Number(destination.latitude), Number(destination.longitude)]
      );
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 });
    } else if (hasOrigin) {
      map.flyTo([Number(origin.latitude), Number(origin.longitude)], 14, {
        duration: 0.7,
      });
    } else if (hasDestination) {
      map.flyTo(
        [Number(destination.latitude), Number(destination.longitude)],
        14,
        { duration: 0.7 }
      );
    } else {
      map.setView(CHENNAI_CENTER, DEFAULT_MAP_ZOOM);
    }
  }, [map, origin, destination, routes, routeCoordinates]);

  return null;
}

function TransitStopsLayer({ transitStops = [] }) {
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());

  useMapEvents({
    zoomend: () => setZoom(map.getZoom()),
  });

  if (!Array.isArray(transitStops) || transitStops.length === 0) {
    return null;
  }

  // Avoid plotting dense stops at low zoom levels unless a small filtered set
  if (zoom < 13 && transitStops.length > 25) {
    return null;
  }

  const stopIcon = L.divIcon({
    className: "cer-transit-stop",
    html: `<div style="width:14px;height:14px;border-radius:9999px;background:#0284C7;border:2px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.3);"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });

  return transitStops.slice(0, 100).map((stop) => (
    <Marker
      key={`stop-${stop.id}`}
      position={[Number(stop.stopLat), Number(stop.stopLon)]}
      icon={stopIcon}
    >
      <Popup>
        <div className="text-xs">
          <p className="font-semibold text-[#0284C7]">Transit Stop</p>
          <p className="font-bold text-[#1C2922]">{stop.stopName}</p>
          <p className="text-[#718078]">ID: {stop.stopId}</p>
        </div>
      </Popup>
    </Marker>
  ));
}

const TRAFFIC_COLORS = {
  FREE_FLOW: "#16834A",
  LIGHT: "#65A30D",
  MODERATE: "#EAB308",
  HEAVY: "#EA580C",
  SEVERE: "#DC2626",
  UNKNOWN: "#94A3B8",
};

function extractGeoCoords(geom) {
  if (!geom || geom.type !== "LineString" || !Array.isArray(geom.coordinates)) {
    return null;
  }
  const pts = geom.coordinates
    .map((pt) =>
      Array.isArray(pt) && pt.length >= 2 ? [Number(pt[1]), Number(pt[0])] : null
    )
    .filter((pt) => pt && isValidCoordinatePair(pt[0], pt[1]));
  return pts.length >= 2 ? pts : null;
}

function TrafficOverlayLayer({
  showTrafficOverlay = false,
  trafficConditions = [],
  roadClosures = [],
}) {
  if (!showTrafficOverlay) return null;

  return (
    <>
      {Array.isArray(trafficConditions) &&
        trafficConditions.slice(0, 100).map((cond) => {
          const pts = extractGeoCoords(cond.road?.geometry);
          if (!pts || cond.classification === "UNKNOWN") return null;
          const color = TRAFFIC_COLORS[cond.classification] || TRAFFIC_COLORS.UNKNOWN;

          return (
            <Polyline
              key={`traffic-${cond.id}`}
              positions={pts}
              pathOptions={{ color, weight: 5, opacity: 0.85 }}
            >
              <Popup>
                <div className="min-w-[180px] space-y-1 text-xs">
                  <p className="font-bold text-[#1C2922]">
                    {cond.road?.name || "Road Segment"}
                  </p>
                  <p className="font-semibold" style={{ color }}>
                    Condition: {cond.classification}
                  </p>
                  {cond.currentSpeedKmh !== null &&
                    cond.currentSpeedKmh !== undefined && (
                      <p className="text-[#718078]">
                        Current Speed: {cond.currentSpeedKmh} km/h
                      </p>
                    )}
                  {cond.freeFlowSpeedKmh !== null &&
                    cond.freeFlowSpeedKmh !== undefined && (
                      <p className="text-[#718078]">
                        Free-Flow Speed: {cond.freeFlowSpeedKmh} km/h
                      </p>
                    )}
                  <p className="text-[#718078]">Source: {cond.source}</p>
                  <p className="text-[#718078]">
                    Observed: {new Date(cond.observedAt).toLocaleString()}
                  </p>
                </div>
              </Popup>
            </Polyline>
          );
        })}

      {Array.isArray(roadClosures) &&
        roadClosures.slice(0, 50).map((cl) => {
          const pts = extractGeoCoords(cl.road?.geometry);
          if (!pts) return null;
          return (
            <Polyline
              key={`closure-${cl.id}`}
              positions={pts}
              pathOptions={{
                color: "#991B1B",
                weight: 6,
                opacity: 0.9,
                dashArray: "6 6",
              }}
            >
              <Popup>
                <div className="text-xs">
                  <p className="font-bold text-red-800">Road Closure</p>
                  <p className="font-semibold text-[#1C2922]">
                    {cl.road?.name || "Closed Segment"}
                  </p>
                  <p className="text-[#718078]">{cl.closureReason}</p>
                </div>
              </Popup>
            </Polyline>
          );
        })}
    </>
  );
}

const COMMUNITY_REPORT_COLORS = {
  POTHOLE: "#EA580C",
  DAMAGED_ROAD: "#EA580C",
  FLOODING: "#0284C7",
  WATERLOGGING: "#0284C7",
  ROAD_CONSTRUCTION: "#EAB308",
  ROAD_OBSTRUCTION: "#DC2626",
  FALLEN_TREE: "#DC2626",
  BROKEN_STREETLIGHT: "#9333EA",
  BLOCKED_FOOTPATH: "#C2410C",
  PEDESTRIAN_HAZARD: "#C2410C",
  OTHER: "#64748B",
};

function MapClickListener({ onMapClick }) {
  useMapEvents({
    click: (e) => {
      if (onMapClick) {
        onMapClick({
          latitude: Number(e.latlng.lat.toFixed(7)),
          longitude: Number(e.latlng.lng.toFixed(7)),
        });
      }
    },
  });
  return null;
}

function CommunityReportsLayer({
  showCommunityReports = false,
  communityReports = [],
}) {
  if (!showCommunityReports || !Array.isArray(communityReports)) {
    return null;
  }

  return communityReports.slice(0, 100).map((rep) => {
    const lat = Number(rep.latitude);
    const lng = Number(rep.longitude);
    if (!isValidCoordinatePair(lat, lng)) return null;

    const color = COMMUNITY_REPORT_COLORS[rep.category] || COMMUNITY_REPORT_COLORS.OTHER;
    const isCritical = rep.severity === "CRITICAL" || rep.severity === "HIGH";
    const size = isCritical ? 20 : 16;

    const icon = L.divIcon({
      className: "cer-community-report",
      html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
    });

    return (
      <Marker key={`rep-${rep.id}`} position={[lat, lng]} icon={icon}>
        <Popup>
          <div className="min-w-[190px] space-y-1 text-xs">
            <p className="font-bold uppercase" style={{ color }}>
              {rep.category.replace(/_/g, " ")} &bull; {rep.severity}
            </p>
            <p className="font-semibold text-[#1C2922]">{rep.title}</p>
            <p className="text-[#718078] leading-snug">{rep.description}</p>
            <p className="text-[#718078]">
              Status: <span className="font-medium">{rep.verificationStatus}</span>
            </p>
            {rep.roadName && (
              <p className="text-[#718078]">Road: {rep.roadName}</p>
            )}
            <p className="text-[#718078]">
              Confirmations: {rep.confirmationCount ?? 0} &bull; Source: {rep.source}
            </p>
            <p className="text-[#718078]">
              Reported: {new Date(rep.createdAt).toLocaleDateString()}
            </p>
          </div>
        </Popup>
      </Marker>
    );
  });
}

export default function LeafletMapCanvas({
  origin = null,
  destination = null,
  userPosition = null,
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
  onUserLocation,
  onLocationError,
  showControls = true,
}) {
  const hasMultiRoutes = Array.isArray(routes) && routes.length > 0;
  const unselectedRoutes = hasMultiRoutes
    ? routes.filter((r) => r.routeId !== selectedRouteId)
    : [];
  const selectedRoute = hasMultiRoutes
    ? routes.find((r) => r.routeId === selectedRouteId) || routes[0]
    : null;

  return (
    <MapContainer
      center={CHENNAI_CENTER}
      zoom={DEFAULT_MAP_ZOOM}
      zoomControl={false}
      scrollWheelZoom
      className="h-full w-full z-0"
    >
      <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} />

      <MapViewportSync
        origin={origin}
        destination={destination}
        routes={routes}
        routeCoordinates={routeCoordinates}
      />

      {/* Render unselected alternative routes first with muted dashed style */}
      {unselectedRoutes.map((route, idx) =>
        Array.isArray(route.coordinates) && route.coordinates.length >= 2 ? (
          <Polyline
            key={route.routeId}
            positions={route.coordinates}
            pathOptions={{
              color: UNSELECTED_COLORS[idx % UNSELECTED_COLORS.length],
              weight: 4,
              opacity: 0.55,
              dashArray: "8 6",
            }}
          />
        ) : null
      )}

      {/* Render selected route prominently on top */}
      {selectedRoute &&
        Array.isArray(selectedRoute.coordinates) &&
        selectedRoute.coordinates.length >= 2 && (
          <Polyline
            key={`selected-${selectedRoute.routeId}-${routeMode}`}
            positions={selectedRoute.coordinates}
            pathOptions={
              routeMode === "walking"
                ? {
                    color: "#0D9488",
                    weight: 6,
                    opacity: 0.95,
                    dashArray: "4 8",
                  }
                : {
                    color: "#16834A",
                    weight: 6,
                    opacity: 0.95,
                  }
            }
          />
        )}

      {/* Fallback single-route polyline prop */}
      {!hasMultiRoutes &&
        Array.isArray(routeCoordinates) &&
        routeCoordinates.length >= 2 && (
          <Polyline
            positions={routeCoordinates}
            pathOptions={{
              color: "#16834A",
              weight: 5,
              opacity: 0.9,
            }}
          />
        )}

      {/* Transit shape polyline when inspecting a GTFS route */}
      {Array.isArray(transitShape) && transitShape.length >= 2 && (
        <Polyline
          positions={transitShape}
          pathOptions={{
            color: "#0284C7",
            weight: 5,
            opacity: 0.85,
          }}
        />
      )}

      <TransitStopsLayer transitStops={transitStops} />

      <TrafficOverlayLayer
        showTrafficOverlay={showTrafficOverlay}
        trafficConditions={trafficConditions}
        roadClosures={roadClosures}
      />

      <CommunityReportsLayer
        showCommunityReports={showCommunityReports}
        communityReports={communityReports}
      />

      {onMapClick && <MapClickListener onMapClick={onMapClick} />}

      {showControls && (
        <MapControls
          onUserLocation={onUserLocation}
          onLocationError={onLocationError}
        />
      )}

      <MapMarker location={origin} variant="origin" />
      <MapMarker location={destination} variant="destination" />
      <MapMarker location={userPosition} variant="user" />
    </MapContainer>
  );
}
