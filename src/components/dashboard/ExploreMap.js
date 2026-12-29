import { Map, Plus, Minus, LocateFixed, Layers } from "lucide-react";

/**
 * Reusable React Leaflet / OpenStreetMap placeholder container.
 * Prepared for future Leaflet map integration centered on Chennai.
 */
export default function ExploreMap({
  heightClass = "h-72 sm:h-80",
  showControls = true,
  title = "Chennai Interactive Map",
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#E5ECE7] bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-[#E5ECE7] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Map className="h-4 w-4 text-[#16834A]" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-[#1C2922]">{title}</h3>
        </div>
        <span className="rounded-full bg-[#E7F5EC] px-2.5 py-0.5 text-[11px] font-medium text-[#116638]">
          React Leaflet Ready
        </span>
      </div>

      <div
        className={`relative flex w-full flex-col items-center justify-center bg-[#F7FAF8] px-6 text-center ${heightClass}`}
      >
        {/* Subtle map grid pattern */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "linear-gradient(to right, #E5ECE7 1px, transparent 1px), linear-gradient(to bottom, #E5ECE7 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />

        {/* Map Controls Placeholder */}
        {showControls && (
          <div className="absolute right-4 top-4 z-10 flex flex-col gap-1.5">
            <button
              type="button"
              aria-label="Zoom in placeholder"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5ECE7] bg-white text-[#1C2922] shadow-sm transition-colors hover:bg-[#E7F5EC]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Zoom out placeholder"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5ECE7] bg-white text-[#1C2922] shadow-sm transition-colors hover:bg-[#E7F5EC]"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Center on current location placeholder"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5ECE7] bg-white text-[#16834A] shadow-sm transition-colors hover:bg-[#E7F5EC]"
            >
              <LocateFixed className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Map layers placeholder"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5ECE7] bg-white text-[#718078] shadow-sm transition-colors hover:bg-[#E7F5EC]"
            >
              <Layers className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="relative z-10 max-w-md rounded-2xl border border-[#E5ECE7] bg-white/95 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#16834A]">
            Map Placeholder
          </p>
          <p className="mt-1 text-sm font-semibold text-[#1C2922]">
            OpenStreetMap &amp; React Leaflet Container
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#718078]">
            Centered on Chennai (13.0827&deg; N, 80.2707&deg; E). Live map
            tiles, route polylines, bus stops, and traffic overlays will be
            connected in the map integration task.
          </p>
        </div>
      </div>
    </div>
  );
}
