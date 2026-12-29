"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Navigation, ArrowRight, Loader2 } from "lucide-react";
import Input from "@/components/common/Input";
import Button from "@/components/common/Button";

/**
 * Reusable origin & destination search form connected to /api/locations
 * for live Chennai location suggestions.
 */
export default function QuickSearch({
  initialOrigin = "",
  initialDestination = "",
  buttonLabel = "Find Best Routes",
  className = "",
}) {
  const router = useRouter();
  const [origin, setOrigin] = useState(initialOrigin);
  const [destination, setDestination] = useState(initialDestination);
  const [activeField, setActiveField] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState("");

  const activeQuery =
    activeField === "origin"
      ? origin.trim()
      : activeField === "destination"
        ? destination.trim()
        : "";

  useEffect(() => {
    if (!activeField || activeQuery.length < 2) {
      setSuggestions([]);
      setFetchError("");
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setFetchError("");
      try {
        const res = await fetch(
          `/api/locations?search=${encodeURIComponent(activeQuery)}&limit=5`,
          { signal: controller.signal }
        );
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Unable to load locations.");
        }
        setSuggestions(Array.isArray(data.items) ? data.items : []);
      } catch (err) {
        if (err.name !== "AbortError") {
          setSuggestions([]);
          setFetchError(err.message || "Failed to fetch locations.");
        }
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [activeField, activeQuery]);

  function handleSelectSuggestion(name) {
    if (activeField === "origin") {
      setOrigin(name);
    } else if (activeField === "destination") {
      setDestination(name);
    }
    setActiveField(null);
    setSuggestions([]);
  }

  function handleSubmit(e) {
    e.preventDefault();
    setActiveField(null);
    const params = new URLSearchParams();
    if (origin.trim()) params.set("origin", origin.trim());
    if (destination.trim()) params.set("destination", destination.trim());
    const query = params.toString();
    router.push(query ? `/routes?${query}` : "/routes");
  }

  function renderSuggestions(field) {
    if (activeField !== field || activeQuery.length < 2) return null;

    return (
      <div className="absolute left-0 right-0 top-full z-30 mt-1.5 rounded-xl border border-[#E5ECE7] bg-white p-1.5 shadow-lg">
        {loading && (
          <div className="flex items-center gap-2 px-3 py-2 text-xs text-[#718078]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#16834A]" />
            <span>Searching Chennai locations...</span>
          </div>
        )}

        {!loading && fetchError && (
          <p className="px-3 py-2 text-xs text-red-600">{fetchError}</p>
        )}

        {!loading && !fetchError && suggestions.length === 0 && (
          <p className="px-3 py-2 text-xs text-[#718078]">
            No matching locations found in database.
          </p>
        )}

        {!loading &&
          !fetchError &&
          suggestions.map((loc) => (
            <button
              key={loc.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelectSuggestion(loc.name);
              }}
              className="flex w-full items-start justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors hover:bg-[#E7F5EC] cursor-pointer"
            >
              <span className="font-medium text-[#1C2922]">{loc.name}</span>
              <span className="ml-2 shrink-0 text-[#718078]">{loc.area}</span>
            </button>
          ))}
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-2xl border border-[#E5ECE7] bg-white p-5 shadow-sm sm:p-6 ${className}`}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
        <div className="relative md:col-span-4">
          <Input
            label="Current Location"
            icon={MapPin}
            placeholder="e.g., T. Nagar, Guindy, Adyar..."
            value={origin}
            onFocus={() => setActiveField("origin")}
            onBlur={() => setTimeout(() => setActiveField(null), 150)}
            onChange={(e) => setOrigin(e.target.value)}
            autoComplete="off"
          />
          {renderSuggestions("origin")}
        </div>

        <div className="relative md:col-span-5">
          <Input
            label="Destination"
            icon={Navigation}
            placeholder="e.g., Chennai Central, Marina Beach, OMR..."
            value={destination}
            onFocus={() => setActiveField("destination")}
            onBlur={() => setTimeout(() => setActiveField(null), 150)}
            onChange={(e) => setDestination(e.target.value)}
            autoComplete="off"
          />
          {renderSuggestions("destination")}
        </div>

        <div className="md:col-span-3">
          <Button type="submit" size="md" className="w-full py-2.5">
            <span>{buttonLabel}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </form>
  );
}
