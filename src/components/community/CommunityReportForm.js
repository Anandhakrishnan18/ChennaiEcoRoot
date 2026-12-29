"use client";

import { useState } from "react";
import { AlertTriangle, LocateFixed, CheckCircle2, Loader2 } from "lucide-react";
import Input from "@/components/common/Input";
import Button from "@/components/common/Button";

const CATEGORIES = [
  { value: "POTHOLE", label: "Pothole" },
  { value: "DAMAGED_ROAD", label: "Damaged Road" },
  { value: "WATERLOGGING", label: "Waterlogging" },
  { value: "FLOODING", label: "Flooded Street" },
  { value: "ROAD_CONSTRUCTION", label: "Road Construction" },
  { value: "FALLEN_TREE", label: "Fallen Tree" },
  { value: "ROAD_OBSTRUCTION", label: "Road Obstruction" },
  { value: "BROKEN_STREETLIGHT", label: "Broken Streetlight" },
  { value: "BLOCKED_FOOTPATH", label: "Blocked Footpath" },
  { value: "PEDESTRIAN_HAZARD", label: "Pedestrian Hazard" },
  { value: "OTHER", label: "Other" },
];

const SEVERITIES = ["LOW", "MODERATE", "HIGH", "CRITICAL"];

export default function CommunityReportForm({
  selectedCoords = null,
  onCoordsChange,
  onSubmitted,
}) {
  const [category, setCategory] = useState("POTHOLE");
  const [severity, setSeverity] = useState("MODERATE");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [photoFile, setPhotoFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  function handleUseCurrentLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setErrorMsg("Geolocation is not supported by your browser.");
      return;
    }
    setErrorMsg("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onCoordsChange?.({
          latitude: Number(pos.coords.latitude.toFixed(7)),
          longitude: Number(pos.coords.longitude.toFixed(7)),
        });
      },
      () => {
        setErrorMsg("Unable to access device location. Click the map to set coordinates.");
      }
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!selectedCoords) {
      setErrorMsg("Please select a location on the map or use your device location.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("category", category);
      formData.append("severity", severity);
      formData.append("title", title.trim());
      formData.append("description", description.trim());
      formData.append("latitude", String(selectedCoords.latitude));
      formData.append("longitude", String(selectedCoords.longitude));
      if (photoFile) {
        formData.append("photo", photoFile);
      }

      const res = await fetch("/api/community/reports", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to submit report.");
      }

      setSuccessMsg(
        `Report ${data.report.reportNumber} submitted (status: PENDING verification).`
      );
      setTitle("");
      setDescription("");
      setPhotoFile(null);
      onSubmitted?.(data.report);
    } catch (err) {
      setErrorMsg(err.message || "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#E5ECE7] bg-white p-5 shadow-sm space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-bold text-[#1C2922]">
          Report a Road Condition
        </h3>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleUseCurrentLocation}
        >
          <LocateFixed className="h-3.5 w-3.5 text-[#16834A]" />
          <span>Use Device Location</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#1C2922]">
            Hazard Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl border border-[#E5ECE7] bg-white px-3.5 py-2.5 text-sm text-[#1C2922] focus:border-[#16834A] focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#1C2922]">
            Severity
          </label>
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            className="w-full rounded-xl border border-[#E5ECE7] bg-white px-3.5 py-2.5 text-sm text-[#1C2922] focus:border-[#16834A] focus:outline-none"
          >
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Input
        label="Short Title"
        placeholder="e.g., Waterlogging near Guindy signal"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        required
      />

      <div>
        <label className="mb-1.5 block text-sm font-medium text-[#1C2922]">
          Description
        </label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe the road hazard or pedestrian obstruction..."
          required
          className="w-full rounded-xl border border-[#E5ECE7] bg-white px-3.5 py-2.5 text-sm text-[#1C2922] placeholder:text-[#718078] focus:border-[#16834A] focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-center">
        <div>
          <label className="mb-1 block text-xs font-medium text-[#718078]">
            Selected Coordinates (Click map to update)
          </label>
          <p className="font-mono text-xs text-[#1C2922]">
            {selectedCoords
              ? `${selectedCoords.latitude}, ${selectedCoords.longitude}`
              : "No location selected yet"}
          </p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#718078]">
            Optional Photo (JPEG/PNG/WebP, max 5MB)
          </label>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
            className="text-xs text-[#718078]"
          />
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-[#16834A]/30 bg-[#E7F5EC] p-3 text-xs text-[#116638]">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16834A]" />
          <span>{successMsg}</span>
        </div>
      )}

      <Button type="submit" variant="primary" size="md" disabled={submitting}>
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        <span>{submitting ? "Submitting..." : "Submit Community Report"}</span>
      </Button>
    </form>
  );
}
