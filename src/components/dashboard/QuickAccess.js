import Link from "next/link";
import { Route, Bus, Activity, Sparkles, ArrowUpRight } from "lucide-react";

const QUICK_ACCESS_ITEMS = [
  {
    title: "Find Routes",
    description: "Compare multiple travel paths across Chennai by time and distance.",
    href: "/routes",
    icon: Route,
  },
  {
    title: "Bus Finder",
    description: "Search Chennai MTC bus routes, stops, and transfer options.",
    href: "/buses",
    icon: Bus,
  },
  {
    title: "Traffic Updates",
    description: "View congestion zones and road closure advisories on the map.",
    href: "/explore",
    icon: Activity,
  },
  {
    title: "Explore Shortcuts",
    description: "Discover verified local roads and community-reviewed bypasses.",
    href: "/explore",
    icon: Sparkles,
  },
];

/**
 * Quick access navigation grid for core Chennai Eco Roots workflows.
 */
export default function QuickAccess() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {QUICK_ACCESS_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.title}
            href={item.href}
            className="group rounded-2xl border border-[#E5ECE7] bg-white p-5 shadow-sm transition-all duration-150 hover:border-[#16834A]/40 hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E7F5EC] text-[#16834A] transition-colors group-hover:bg-[#16834A] group-hover:text-white">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <ArrowUpRight
                className="h-4 w-4 text-[#718078] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#16834A]"
                aria-hidden="true"
              />
            </div>
            <h3 className="mt-4 text-base font-semibold text-[#1C2922]">
              {item.title}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#718078]">
              {item.description}
            </p>
          </Link>
        );
      })}
    </div>
  );
}
