import SectionHeader from "@/components/common/SectionHeader";
import TransitExplorer from "@/components/buses/TransitExplorer";

export default function BusesPage() {
  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Chennai Public Transport (GTFS)"
        title="Transit Routes, Stops &amp; Schedules"
        description="Explore Chennai MTC bus, Metro (CMRL), and Suburban Rail routes, stops, and scheduled departures."
      />

      <TransitExplorer />
    </div>
  );
}
