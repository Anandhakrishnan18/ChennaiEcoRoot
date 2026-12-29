"use client";

import { useState } from "react";
import { User, Sliders, Shield, Check } from "lucide-react";
import SectionHeader from "@/components/common/SectionHeader";
import Button from "@/components/common/Button";

const TRANSPORT_MODES = [
  { id: "MULTIMODAL", label: "Multimodal (Recommended)" },
  { id: "BUS", label: "MTC Bus" },
  { id: "CAR", label: "Car" },
  { id: "TWO_WHEELER", label: "Two-Wheeler" },
  { id: "WALKING", label: "Walking" },
];

const ROUTE_PRIORITIES = [
  { id: "FASTEST", label: "Fastest Arrival" },
  { id: "SHORTEST", label: "Shortest Distance" },
  { id: "BALANCED", label: "Balanced" },
  { id: "ECO_FRIENDLY", label: "Eco-Friendly" },
];

export default function ProfilePage() {
  const [transportMode, setTransportMode] = useState("MULTIMODAL");
  const [routePriority, setRoutePriority] = useState("FASTEST");
  const [avoidTolls, setAvoidTolls] = useState(false);
  const [avoidRestricted, setAvoidRestricted] = useState(true);
  const [savedNotice, setSavedNotice] = useState(false);

  function handleSavePreview(e) {
    e.preventDefault();
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  }

  return (
    <div className="space-y-8">
      <SectionHeader
        eyebrow="Account &amp; Preferences"
        title="Traveler Profile"
        description="Manage your default travel mode, route priority, and account settings."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* User Profile Information Placeholder */}
        <section className="rounded-2xl border border-[#E5ECE7] bg-white p-6 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E7F5EC] text-[#16834A]">
              <User className="h-7 w-7" aria-hidden="true" />
            </span>
            <div>
              <span className="rounded-full bg-[#F7FAF8] px-2.5 py-0.5 text-[11px] font-medium text-[#718078] border border-[#E5ECE7]">
                Placeholder Profile
              </span>
              <h2 className="mt-1 text-lg font-semibold text-[#1C2922]">
                Chennai Commuter
              </h2>
              <p className="text-xs text-[#718078]">
                Sign-in and account details will connect via Auth.js
              </p>
            </div>
          </div>

          <dl className="mt-6 space-y-3 border-t border-[#E5ECE7] pt-5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-[#718078]">Email</dt>
              <dd className="font-medium text-[#1C2922]">Not signed in</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#718078]">Home City</dt>
              <dd className="font-medium text-[#1C2922]">Chennai, Tamil Nadu</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#718078]">Account Status</dt>
              <dd className="font-medium text-[#116638]">Preview Mode</dd>
            </div>
          </dl>
        </section>

        {/* Travel Preferences Form */}
        <section className="rounded-2xl border border-[#E5ECE7] bg-white p-6 shadow-sm lg:col-span-7">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[#16834A]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#1C2922]">
              Travel Preferences
            </h2>
          </div>

          <form onSubmit={handleSavePreview} className="mt-5 space-y-5">
            <div>
              <label
                htmlFor="preferred-mode"
                className="mb-1.5 block text-sm font-medium text-[#1C2922]"
              >
                Preferred Transport Mode
              </label>
              <select
                id="preferred-mode"
                value={transportMode}
                onChange={(e) => setTransportMode(e.target.value)}
                className="w-full rounded-xl border border-[#E5ECE7] bg-white px-4 py-2.5 text-sm text-[#1C2922] focus:border-[#16834A] focus:outline-none focus:ring-2 focus:ring-[#16834A]/20"
              >
                {TRANSPORT_MODES.map((mode) => (
                  <option key={mode.id} value={mode.id}>
                    {mode.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="route-priority"
                className="mb-1.5 block text-sm font-medium text-[#1C2922]"
              >
                Route Preference
              </label>
              <select
                id="route-priority"
                value={routePriority}
                onChange={(e) => setRoutePriority(e.target.value)}
                className="w-full rounded-xl border border-[#E5ECE7] bg-white px-4 py-2.5 text-sm text-[#1C2922] focus:border-[#16834A] focus:outline-none focus:ring-2 focus:ring-[#16834A]/20"
              >
                {ROUTE_PRIORITIES.map((priority) => (
                  <option key={priority.id} value={priority.id}>
                    {priority.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-3 pt-1">
              <label className="flex items-center gap-3 text-sm text-[#1C2922] cursor-pointer">
                <input
                  type="checkbox"
                  checked={avoidTolls}
                  onChange={(e) => setAvoidTolls(e.target.checked)}
                  className="h-4 w-4 rounded border-[#E5ECE7] accent-[#16834A]"
                />
                <span>Avoid toll roads when possible</span>
              </label>

              <label className="flex items-center gap-3 text-sm text-[#1C2922] cursor-pointer">
                <input
                  type="checkbox"
                  checked={avoidRestricted}
                  onChange={(e) => setAvoidRestricted(e.target.checked)}
                  className="h-4 w-4 rounded border-[#E5ECE7] accent-[#16834A]"
                />
                <span>Avoid restricted or construction-affected roads</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-[#E5ECE7] pt-4">
              <Button type="submit" variant="primary" size="md">
                Save Preferences (Preview)
              </Button>
              {savedNotice && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#116638]">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Updated in local UI preview
                </span>
              )}
            </div>
          </form>
        </section>
      </div>

      {/* Account Settings Placeholder */}
      <section className="rounded-2xl border border-[#E5ECE7] bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[#16834A]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-[#1C2922]">
              Account Settings (Placeholder)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#718078]">
              Password management, saved Chennai locations, and notification
              preferences will be available once authentication is implemented.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
