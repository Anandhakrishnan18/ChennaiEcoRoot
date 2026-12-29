"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Compass,
  Route,
  Bus,
  User,
  Leaf,
} from "lucide-react";

const SIDEBAR_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/explore", label: "Explore Map", icon: Compass },
  { href: "/routes", label: "Route Planner", icon: Route },
  { href: "/buses", label: "MTC Bus Finder", icon: Bus },
  { href: "/profile", label: "Profile & Preferences", icon: User },
];

/**
 * Desktop sidebar navigation for the main application workspace.
 */
export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside
      aria-label="Workspace navigation"
      className="hidden w-64 shrink-0 border-r border-[#E5ECE7] bg-white lg:flex lg:flex-col lg:justify-between"
    >
      <div className="p-4">
        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-[#718078]">
          Navigation
        </p>
        <nav className="flex flex-col gap-1">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[#E7F5EC] text-[#116638]"
                    : "text-[#718078] hover:bg-[#F7FAF8] hover:text-[#1C2922]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? "text-[#16834A]" : "text-[#718078]"
                  }`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-4">
        <div className="rounded-2xl border border-[#E5ECE7] bg-[#F7FAF8] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#116638]">
            <Leaf className="h-4 w-4 text-[#16834A]" aria-hidden="true" />
            <span>Chennai Eco Roots</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#718078]">
            UI preview mode. Live routing, GTFS bus data, and traffic feeds
            will connect in upcoming tasks.
          </p>
        </div>
      </div>
    </aside>
  );
}
