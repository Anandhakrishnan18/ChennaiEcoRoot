"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Leaf,
  Bell,
  User,
  Menu,
  X,
  Compass,
  Route,
  Bus,
  LayoutDashboard,
  Home,
} from "lucide-react";

const NAV_LINKS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/routes", label: "Routes", icon: Route },
  { href: "/buses", label: "Buses", icon: Bus },
];

/**
 * Global top navigation bar with responsive mobile menu and profile access.
 */
export default function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5ECE7] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[#1C2922] transition-opacity hover:opacity-90"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#16834A] text-white shadow-sm">
            <Leaf className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="flex flex-col">
            <span className="text-base font-bold leading-tight tracking-tight text-[#1C2922]">
              Chennai Eco Roots
            </span>
            <span className="hidden text-[11px] font-medium text-[#718078] sm:block">
              Intelligent Urban Mobility
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[#E7F5EC] text-[#116638]"
                    : "text-[#718078] hover:bg-[#F7FAF8] hover:text-[#1C2922]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Notifications"
              aria-expanded={notifOpen}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5ECE7] bg-white text-[#718078] transition-colors hover:bg-[#F7FAF8] hover:text-[#1C2922] cursor-pointer"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only">Notifications</span>
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#E5ECE7] bg-white p-4 shadow-lg">
                <p className="text-xs font-semibold text-[#1C2922]">
                  Traffic &amp; Route Alerts
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#718078]">
                  Live Chennai traffic alerts and road closure notifications
                  will appear here once traffic monitoring is enabled.
                </p>
              </div>
            )}
          </div>

          <Link
            href="/profile"
            className={`hidden items-center gap-2 rounded-xl border px-3 py-1.5 text-sm font-medium transition-colors sm:inline-flex ${
              pathname.startsWith("/profile")
                ? "border-[#16834A] bg-[#E7F5EC] text-[#116638]"
                : "border-[#E5ECE7] bg-white text-[#1C2922] hover:bg-[#F7FAF8]"
            }`}
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E7F5EC] text-[#116638]">
              <User className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span>Profile</span>
          </Link>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5ECE7] bg-white text-[#1C2922] transition-colors hover:bg-[#F7FAF8] md:hidden cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[#E5ECE7] bg-white px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-[#E7F5EC] text-[#116638]"
                      : "text-[#718078] hover:bg-[#F7FAF8] hover:text-[#1C2922]"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <Link
              href="/profile"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                pathname.startsWith("/profile")
                  ? "bg-[#E7F5EC] text-[#116638]"
                  : "text-[#718078] hover:bg-[#F7FAF8] hover:text-[#1C2922]"
              }`}
            >
              <User className="h-4 w-4" aria-hidden="true" />
              <span>Profile &amp; Preferences</span>
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
