"use client";

import { useState, useEffect, useId } from "react";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Navigation,
  ArrowUpDown,
  X,
  Loader2,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import Button from "@/components/common/Button";
import { normalizeSelectedLocation } from "@/utils/location.utils";

/**
 * Reusable Starting Location & Destination search component backed by
 * /api/geocoding/search with debounced suggestions, swap, and clear controls.
 */
export default function LocationSearch({
  origin = null,
  destination = null,
  onOriginChange,
  onDestinationChange,
  onSwap,
  showRouteButton = true,
  className = "",
}) {
  const router = useRouter();
  const originInputId = useId();
  const destInputId = useId();

  const [originText, setOriginText] = useState(origin?.name || "");
  const [destText, setDestText] = useState(destination?.name || "");
  const [activeField, setActiveField] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [selectionWarning, setSelectionWarning] = useState("");

  useEffect(() => {
    setOriginText(origin?.name || "");
  }, [origin]);

  useEffect(() => {
    setDestText(destination?.name || "");
  }, [destination]);

  const activeQuery =
    activeField === "origin"
      ? originText.trim()
      : activeField === "destination"
        ? destText.trim()
        : "";

  useEffect(() => {
    if (!activeField || activeQuery.length < 2) {
      setSuggestions([]);
      setErrorMsg("");
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const res = await fetch(
          `/api/geocoding/search?q=${encodeURIComponent(activeQuery)}&limit=5`,
          { signal: controller.signal }
        );
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Unable to search locations.");
        }
        setSuggestions(Array.isArray(data.items) ? data.items : []);
      } catch (err) {
        if (err.name !== "AbortError") {
          setSuggestions([]);
          setErrorMsg(err.message || "Failed to fetch location suggestions.");
        }
      } finally {
        setLoading(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [activeField, activeQuery]);

  function handleInputChange(field, value) {
    setSelectionWarning("");
    if (field === "origin") {
      setOriginText(value);
      if (origin && value.trim() !== origin.name) {
        onOriginChange?.(null);
      }
    } else {
      setDestText(value);
      if (destination && value.trim() !== destination.name) {
        onDestinationChange?.(null);
      }
    }
  }

  function handleSelect(rawItem) {
    const valid = normalizeSelectedLocation(rawItem);
    if (!valid) {
      setErrorMsg("Selected location has invalid coordinates.");
      return;
    }

    setSelectionWarning("");
    if (activeField === "origin") {
      setOriginText(valid.name);
      onOriginChange?.(valid);
    } else if (activeField === "destination") {
      setDestText(valid.name);
      onDestinationChange?.(valid);
    }

    setActiveField(null);
    setSuggestions([]);
  }

  function handleClear(field) {
    setSelectionWarning("");
    setErrorMsg("");
    if (field === "origin") {
      setOriginText("");
      onOriginChange?.(null);
    } else {
      setDestText("");
      onDestinationChange?.(null);
    }
    if (activeField === field) {
      setSuggestions([]);
    }
  }

  function handleSwap() {
    setSelectionWarning("");
    if (onSwap) {
      onSwap();
      return;
    }
    const nextOrigin = destination;
    const nextDest = origin;
    onOriginChange?.(nextOrigin);
    onDestinationChange?.(nextDest);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!origin || !destination) {
      setSelectionWarning(
        "Please select valid Starting Location and Destination suggestions from the list."
      );
      return;
    }
    const params = new URLSearchParams({
      origin: origin.name,
      destination: destination.name,
    });
    router.push(`/routes?${params.toString()}`);
  }

  function renderDropdown(field) {
    if (activeField !== field || activeQuery.length < 2) return null;

    return (
      <div
        role="listbox"
        aria-label={`${field} suggestions`}
        className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-[#E5ECE7] bg-white p-1.5 shadow-lg"
      >
        {loading && (
          <div className="flex items-center gap-2 px-3 py-2.5 text-xs text-[#718078]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#16834A]" />
            <span>Searching Chennai locations...</span>
          </div>
        )}

        {!loading && errorMsg && (
          <p className="px-3 py-2.5 text-xs text-red-600">{errorMsg}</p>
        )}

        {!loading && !errorMsg && suggestions.length === 0 && (
          <p className="px-3 py-2.5 text-xs text-[#718078]">
            No matching Chennai locations found. Try a more specific place name.
          </p>
        )}

        {!loading &&
          !errorMsg &&
          suggestions.map((item) => (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={false}
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelect(item);
              }}
              className="flex w-full flex-col gap-0.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-[#E7F5EC] cursor-pointer"
            >
              <span className="text-xs font-semibold text-[#1C2922]">
                {item.name}
              </span>
              <span className="line-clamp-1 text-[11px] text-[#718078]">
                {item.address || item.area}
              </span>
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
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        {/* Starting Location */}
        <div className="relative flex-1">
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor={originInputId}
              className="block text-sm font-medium text-[#1C2922]"
            >
              Starting Location
            </label>
            {origin && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#16834A]">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Selected
              </span>
            )}
          </div>
          <div className="relative">
            <MapPin
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#16834A]"
            />
            <input
              id={originInputId}
              type="text"
              value={originText}
              onFocus={() => setActiveField("origin")}
              onBlur={() => setTimeout(() => setActiveField(null), 150)}
              onChange={(e) => handleInputChange("origin", e.target.value)}
              placeholder="Search starting point in Chennai..."
              autoComplete="off"
              className="w-full rounded-xl border border-[#E5ECE7] bg-white py-2.5 pl-10 pr-9 text-sm text-[#1C2922] placeholder:text-[#718078] transition-colors focus:border-[#16834A] focus:outline-none focus:ring-2 focus:ring-[#16834A]/20"
            />
            {originText && (
              <button
                type="button"
                onClick={() => handleClear("origin")}
                aria-label="Clear starting location"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#718078] hover:bg-[#F7FAF8] hover:text-[#1C2922] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          {renderDropdown("origin")}
        </div>

        {/* Swap Button */}
        <div className="flex justify-center md:pb-0.5">
          <button
            type="button"
            onClick={handleSwap}
            aria-label="Swap starting location and destination"
            title="Swap locations"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5ECE7] bg-[#F7FAF8] text-[#1C2922] transition-colors hover:border-[#16834A] hover:bg-[#E7F5EC] hover:text-[#116638] cursor-pointer"
          >
            <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Destination */}
        <div className="relative flex-1">
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor={destInputId}
              className="block text-sm font-medium text-[#1C2922]"
            >
              Destination
            </label>
            {destination && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Selected
              </span>
            )}
          </div>
          <div className="relative">
            <Navigation
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-600"
            />
            <input
              id={destInputId}
              type="text"
              value={destText}
              onFocus={() => setActiveField("destination")}
              onBlur={() => setTimeout(() => setActiveField(null), 150)}
              onChange={(e) => handleInputChange("destination", e.target.value)}
              placeholder="Search destination in Chennai..."
              autoComplete="off"
              className="w-full rounded-xl border border-[#E5ECE7] bg-white py-2.5 pl-10 pr-9 text-sm text-[#1C2922] placeholder:text-[#718078] transition-colors focus:border-[#16834A] focus:outline-none focus:ring-2 focus:ring-[#16834A]/20"
            />
            {destText && (
              <button
                type="button"
                onClick={() => handleClear("destination")}
                aria-label="Clear destination"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#718078] hover:bg-[#F7FAF8] hover:text-[#1C2922] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          {renderDropdown("destination")}
        </div>

        {showRouteButton && (
          <div className="md:shrink-0">
            <Button type="submit" size="md" className="w-full py-2.5 md:w-auto">
              <span>Find Best Routes</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>

      {selectionWarning && (
        <p className="mt-3 text-xs font-medium text-amber-700">
          {selectionWarning}
        </p>
      )}
    </form>
  );
}
