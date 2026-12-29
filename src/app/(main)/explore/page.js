import {
  Info,
  Layers,
  AlertTriangle,
  Bus,
} from "lucide-react";
import SectionHeader from "@/components/common/SectionHeader";
import LocationExplorerWorkspace from "@/components/map/LocationExplorerWorkspace";
import CommunityReportsExplorer from "@/components/community/CommunityReportsExplorer";

export default function ExplorePage() {
  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Interactive Map Workspace"
        title="Explore Chennai"
        description="Search Chennai locations, select starting and destination points, and view them on OpenStreetMap."
      />

      <LocationExplorerWorkspace
        mapTitle="Chennai OpenStreetMap Explorer"
        mapHeightClass="h-[420px] sm:h-[520px]"
        showRouteButton
      />

      {/* Map Information & Layer Placeholders */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-[#E5ECE7] bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1C2922]">
            <Layers className="h-4 w-4 text-[#16834A]" aria-hidden="true" />
            <span>Map Layers (Placeholder)</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#718078]">
            Toggleable overlays for road networks, verified local shortcuts,
            and pedestrian paths will appear here once Leaflet is connected.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5ECE7] bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1C2922]">
            <AlertTriangle className="h-4 w-4 text-[#16834A]" aria-hidden="true" />
            <span>Traffic &amp; Closures (Placeholder)</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#718078]">
            Color-coded congestion segments and active road closure markers
            will be rendered over Chennai roads in upcoming tasks.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5ECE7] bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1C2922]">
            <Bus className="h-4 w-4 text-[#16834A]" aria-hidden="true" />
            <span>Transit Stops (Placeholder)</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#718078]">
            Chennai MTC bus stop pins and route shapes from GTFS data will
            display here with interactive stop details.
          </p>
        </div>
      </section>

      <div className="flex items-start gap-3 rounded-2xl border border-[#E5ECE7] bg-white p-4 text-xs text-[#718078]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#16834A]" aria-hidden="true" />
        <p>
          OpenStreetMap tiles and Nominatim geocoding are active for location
          search. Community road reports below start as PENDING until verified.
        </p>
      </div>

      <section className="space-y-4 pt-2">
        <SectionHeader
          eyebrow="Community Road Monitoring"
          title="Report &amp; Monitor Road Conditions"
          description="Submit road hazard reports with map coordinates and confirm active community reports."
        />
        <CommunityReportsExplorer />
      </section>
    </div>
  );
}
