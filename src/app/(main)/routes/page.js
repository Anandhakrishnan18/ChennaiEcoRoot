import SectionHeader from "@/components/common/SectionHeader";
import RoutesComparisonView from "@/components/routes/RoutesComparisonView";

export default async function RoutesPage({ searchParams }) {
  const params = await searchParams;
  const origin = typeof params?.origin === "string" ? params.origin : "";
  const destination =
    typeof params?.destination === "string" ? params.destination : "";

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Route Planner"
        title="Calculate Chennai Routes"
        description="Select a starting location and destination, choose Dijkstra or A*, and view the shortest road-network path on the map."
      />

      <RoutesComparisonView
        initialOrigin={origin}
        initialDestination={destination}
      />
    </div>
  );
}
