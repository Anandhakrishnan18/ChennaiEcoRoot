import Link from "next/link";
import { Leaf } from "lucide-react";

/**
 * Reusable placeholder view for routes that are scheduled for upcoming tasks.
 */
export default function PlaceholderPage({ title, description }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7FAF8] px-6 py-16">
      <div className="w-full max-w-lg rounded-2xl border border-[#E5ECE7] bg-white p-8 shadow-sm">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#116638]">
          <Leaf className="h-4 w-4 text-[#16834A]" aria-hidden="true" />
          <span>Chennai Eco Roots</span>
        </div>
        <h1 className="mt-3 text-2xl font-bold text-[#1C2922]">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#718078]">
          {description}
        </p>
        <div className="mt-6 rounded-xl border border-[#E5ECE7] bg-[#F7FAF8] px-4 py-3 text-xs text-[#718078]">
          This section is under development.
        </div>
        <div className="mt-5">
          <Link
            href="/"
            className="text-xs font-medium text-[#16834A] hover:text-[#116638]"
          >
            &larr; Back to Home
          </Link>
        </div>
      </div>
    </main>
  );
}
