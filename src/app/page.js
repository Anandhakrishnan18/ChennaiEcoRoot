import {
  Route,
  Bus,
  Activity,
  Sparkles,
  GitBranch,
  MapPin,
  ArrowRight,
  Leaf,
  Compass,
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import LocationExplorerWorkspace from "@/components/map/LocationExplorerWorkspace";
import SectionHeader from "@/components/common/SectionHeader";
import Button from "@/components/common/Button";

const FEATURES = [
  {
    title: "Smart Route Planning",
    description:
      "Compare multiple paths across Chennai neighborhoods based on distance, estimated travel time, and preferred transport mode.",
    icon: Route,
  },
  {
    title: "Chennai Bus Finder",
    description:
      "Discover suitable Chennai MTC bus routes, nearby stops, and convenient transfer points for public transit journeys.",
    icon: Bus,
  },
  {
    title: "Traffic Intelligence",
    description:
      "Stay informed about road congestion levels, bottlenecks, and active road closures before you head out.",
    icon: Activity,
  },
  {
    title: "Hidden Shortcut Discovery",
    description:
      "Explore verified local streets and community-reviewed bypasses to navigate around busy arterial junctions.",
    icon: Sparkles,
  },
  {
    title: "Alternative Route Suggestions",
    description:
      "Receive ranked alternative routes automatically when primary corridors experience heavy traffic or closures.",
    icon: GitBranch,
  },
];

const CHENNAI_DESTINATIONS = [
  {
    name: "Marina Beach & Mylapore",
    area: "Coastal Corridor",
    note: "Placeholder destination card — live route & bus data will be connected in upcoming tasks.",
  },
  {
    name: "T. Nagar & Guindy",
    area: "Central Commercial Hub",
    note: "Placeholder destination card — live route & bus data will be connected in upcoming tasks.",
  },
  {
    name: "Anna Nagar & Koyambedu",
    area: "West Transit Gateway",
    note: "Placeholder destination card — live route & bus data will be connected in upcoming tasks.",
  },
  {
    name: "Adyar & OMR IT Corridor",
    area: "South Tech Belt",
    note: "Placeholder destination card — live route & bus data will be connected in upcoming tasks.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F7FAF8] text-[#1C2922]">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-[#E5ECE7] bg-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#E5ECE7] bg-[#E7F5EC] px-3.5 py-1.5 text-xs font-semibold text-[#116638]">
                  <Leaf className="h-3.5 w-3.5 text-[#16834A]" aria-hidden="true" />
                  <span>Chennai Eco Roots &bull; Chennai, Tamil Nadu</span>
                </div>

                <h1 className="mt-5 text-3xl font-bold tracking-tight text-[#1C2922] sm:text-5xl">
                  Explore Chennai.{" "}
                  <span className="text-[#16834A]">Travel Smarter.</span>
                </h1>

                <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#718078] sm:text-lg">
                  An intelligent travel planning and route recommendation
                  platform built for Chennai. Plan multimodal trips, explore MTC
                  bus connections, monitor road conditions, and discover verified
                  local shortcuts.
                </p>

                <div className="mt-8">
                  <LocationExplorerWorkspace
                    mapTitle="Chennai Map Explorer"
                    mapHeightClass="h-72 sm:h-80"
                    showRouteButton
                  />
                  <p className="mt-2.5 text-xs text-[#718078]">
                    Live OpenStreetMap &amp; Nominatim location search active.
                    Route calculation and traffic monitoring will be added in
                    upcoming phases.
                  </p>
                </div>
              </div>

              {/* Chennai-inspired Visual Summary Card */}
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-[#E5ECE7] bg-[#F7FAF8] p-6 shadow-sm">
                  <div className="flex items-center justify-between border-b border-[#E5ECE7] pb-4">
                    <div className="flex items-center gap-2">
                      <Compass className="h-4 w-4 text-[#16834A]" aria-hidden="true" />
                      <span className="text-sm font-semibold text-[#1C2922]">
                        Chennai Mobility Overview
                      </span>
                    </div>
                    <span className="rounded-full bg-[#E7F5EC] px-2.5 py-0.5 text-[11px] font-medium text-[#116638]">
                      Preview
                    </span>
                  </div>

                  <div className="mt-4 space-y-3">
                    <div className="rounded-xl border border-[#E5ECE7] bg-white p-4">
                      <p className="text-xs font-medium text-[#718078]">
                        Multimodal Planning
                      </p>
                      <p className="mt-1 text-sm font-semibold text-[#1C2922]">
                        Road + MTC Bus + Walking Segments
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E5ECE7] bg-white p-4">
                      <p className="text-xs font-medium text-[#718078]">
                        Local Knowledge
                      </p>
                      <p className="mt-1 text-sm font-semibold text-[#1C2922]">
                        Verified Chennai Shortcuts &amp; Bypasses
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E5ECE7] bg-white p-4">
                      <p className="text-xs font-medium text-[#718078]">
                        Traffic &amp; Closure Awareness
                      </p>
                      <p className="mt-1 text-sm font-semibold text-[#1C2922]">
                        Congestion Alerts &amp; Alternative Paths
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow="Platform Capabilities"
            title="Designed for everyday Chennai commuting"
            description="Every module is structured to help commuters navigate Chennai efficiently with cleaner, smarter route choices."
          />

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.title}
                  className="rounded-2xl border border-[#E5ECE7] bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E7F5EC] text-[#16834A]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-[#1C2922]">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#718078]">
                    {feature.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Explore Chennai Section */}
        <section className="border-y border-[#E5ECE7] bg-white">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <SectionHeader
              eyebrow="Explore Chennai"
              title="Key city corridors &amp; destinations"
              description="Preview cards representing major Chennai hubs. Real-time route and transit data will populate here in upcoming releases."
              action={
                <Button href="/explore" variant="outline" size="sm">
                  <span>Open Map Workspace</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              }
            />

            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {CHENNAI_DESTINATIONS.map((place) => (
                <div
                  key={place.name}
                  className="flex flex-col justify-between rounded-2xl border border-[#E5ECE7] bg-[#F7FAF8] p-5 transition-colors hover:border-[#16834A]/40"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#116638]">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        {place.area}
                      </span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-[#718078] border border-[#E5ECE7]">
                        Placeholder
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-semibold text-[#1C2922]">
                      {place.name}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#718078]">
                      {place.note}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Call-to-Action Section */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[#E5ECE7] bg-[#E7F5EC]/60 p-8 sm:p-10">
            <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <h2 className="text-2xl font-bold tracking-tight text-[#1C2922]">
                  Explore the Chennai Eco Roots workspace
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#718078]">
                  Preview the travel dashboard, interactive map layout, route
                  comparison interface, and MTC bus finder while core routing
                  engines are being integrated.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button href="/dashboard" variant="primary" size="md">
                  <span>Go to Dashboard</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button href="/explore" variant="outline" size="md">
                  <span>Explore Map</span>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
