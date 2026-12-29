import { MapPin } from "lucide-react";

/**
 * Dashboard welcome banner with Chennai location badge.
 */
export default function WelcomeSection() {
  return (
    <section className="rounded-2xl border border-[#E5ECE7] bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#E7F5EC] px-3 py-1 text-xs font-semibold text-[#116638]">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chennai, Tamil Nadu</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C2922] sm:text-3xl">
            Welcome to Chennai Eco Roots
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#718078]">
            Plan smarter journeys across Chennai with multimodal routes, MTC bus
            connections, traffic insights, and local shortcuts.
          </p>
        </div>

        <div className="shrink-0 rounded-xl border border-[#E5ECE7] bg-[#F7FAF8] px-4 py-3 text-xs text-[#718078]">
          <p className="font-semibold text-[#1C2922]">Status: UI Preview</p>
          <p className="mt-0.5">Live routing engine coming soon</p>
        </div>
      </div>
    </section>
  );
}
