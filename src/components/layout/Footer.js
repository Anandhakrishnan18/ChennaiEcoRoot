import Link from "next/link";
import { Leaf } from "lucide-react";

const FOOTER_LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/explore", label: "Explore Map" },
  { href: "/routes", label: "Routes" },
  { href: "/buses", label: "MTC Buses" },
  { href: "/profile", label: "Profile" },
];

/**
 * Global application footer with branding, links, and copyright.
 */
export default function Footer() {
  return (
    <footer className="border-t border-[#E5ECE7] bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E7F5EC] text-[#16834A]">
            <Leaf className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-[#1C2922]">
              Chennai Eco Roots
            </p>
            <p className="text-xs text-[#718078]">
              Intelligent Travel &amp; Route Planning for Chennai, Tamil Nadu
            </p>
          </div>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-x-6 gap-y-2"
        >
          {FOOTER_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-xs font-medium text-[#718078] transition-colors hover:text-[#16834A]"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <p className="text-xs text-[#718078]">
          &copy; {new Date().getFullYear()} Chennai Eco Roots. All rights
          reserved.
        </p>
      </div>
    </footer>
  );
}
