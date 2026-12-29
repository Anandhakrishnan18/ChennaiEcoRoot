import { Clock, Activity, Sparkles } from "lucide-react";
import WelcomeSection from "@/components/dashboard/WelcomeSection";
import QuickAccess from "@/components/dashboard/QuickAccess";
import LocationExplorerWorkspace from "@/components/map/LocationExplorerWorkspace";
import SectionHeader from "@/components/common/SectionHeader";
import Button from "@/components/common/Button";

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <WelcomeSection />

      <section aria-label="Location search and interactive Chennai map">
        <LocationExplorerWorkspace
          mapTitle="Chennai Overview Map"
          mapHeightClass="h-80 sm:h-96"
          showRouteButton
        />
      </section>

      <section aria-label="Quick access">
        <SectionHeader
          title="Quick Access"
          description="Jump directly into route planning, MTC bus lookup, or map exploration."
        />
        <div className="mt-4">
          <QuickAccess />
        </div>
      </section>

      <section aria-label="Activity overview" className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-3 grid grid-cols-1 gap-6 md:grid-cols-3">
          {/* Recent Journeys Placeholder */}
          <div className="rounded-2xl border border-[#E5ECE7] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#16834A]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#1C2922]">
                  Recent Journeys
                </h2>
              </div>
              <span className="rounded-full bg-[#F7FAF8] px-2.5 py-0.5 text-[11px] font-medium text-[#718078] border border-[#E5ECE7]">
                Placeholder
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#718078]">
              Your saved and recent Chennai trips will appear here once journey
              history and authentication are connected.
            </p>
            <div className="mt-4">
              <Button href="/routes" variant="secondary" size="sm">
                Open Route Planner
              </Button>
            </div>
          </div>

          {/* Traffic Overview Placeholder */}
          <div className="rounded-2xl border border-[#E5ECE7] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#16834A]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#1C2922]">
                  Traffic Overview
                </h2>
              </div>
              <span className="rounded-full bg-[#F7FAF8] px-2.5 py-0.5 text-[11px] font-medium text-[#718078] border border-[#E5ECE7]">
                Placeholder
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#718078]">
              Real-time congestion levels and active road closure advisories
              across Chennai corridors will display here in a future release.
            </p>
          </div>

          {/* Shortcut Discovery Placeholder */}
          <div className="rounded-2xl border border-[#E5ECE7] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#16834A]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#1C2922]">
                  Shortcut Discovery
                </h2>
              </div>
              <span className="rounded-full bg-[#E7F5EC] px-2.5 py-0.5 text-[11px] font-medium text-[#116638]">
                Preview
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#718078]">
              Verified local shortcuts and community-reviewed bypass roads
              will be highlighted here when road-network routing is enabled.
            </p>
            <div className="mt-4">
              <Button href="/explore" variant="outline" size="sm">
                Explore Map Layers
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
