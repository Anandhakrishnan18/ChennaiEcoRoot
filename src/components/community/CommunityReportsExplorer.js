"use client";

import { useState, useEffect, useCallback } from "react";
import { ThumbsUp, Check, XCircle, Loader2, ShieldAlert } from "lucide-react";
import InteractiveMap from "@/components/map/InteractiveMap";
import CommunityReportForm from "@/components/community/CommunityReportForm";
import Button from "@/components/common/Button";

export default function CommunityReportsExplorer() {
  const [reports, setReports] = useState([]);
  const [statusFilter, setStatusFilter] = useState("VERIFIED");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [showLayer, setShowLayer] = useState(true);
  const [selectedCoords, setSelectedCoords] = useState(null);
  const [loading, setLoading] = useState(false);
  const [confirmFeedback, setConfirmFeedback] = useState("");

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "25" });
      if (statusFilter) params.set("verificationStatus", statusFilter);
      if (categoryFilter) params.set("category", categoryFilter);
      if (severityFilter) params.set("severity", severityFilter);

      const res = await fetch(`/api/community/reports?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setReports(data.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter, severityFilter]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  async function handleConfirm(reportId, confirmationType) {
    setConfirmFeedback("");
    try {
      const res = await fetch(`/api/community/reports/${reportId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: "browser-session-guest",
          confirmationType,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setConfirmFeedback(data.error || "Confirmation failed.");
        return;
      }
      setConfirmFeedback("Confirmation recorded.");
      loadReports();
    } catch {
      setConfirmFeedback("Unable to submit confirmation.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5ECE7] bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by verification status"
                className="rounded-xl border border-[#E5ECE7] bg-white px-3 py-1.5 text-xs text-[#1C2922]"
              >
                <option value="VERIFIED">Verified Only</option>
                <option value="PENDING">Pending Review</option>
                <option value="">All Statuses</option>
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="rounded-xl border border-[#E5ECE7] bg-white px-3 py-1.5 text-xs text-[#1C2922]"
              >
                <option value="">All Categories</option>
                <option value="POTHOLE">Pothole</option>
                <option value="FLOODING">Flooding</option>
                <option value="WATERLOGGING">Waterlogging</option>
                <option value="ROAD_CONSTRUCTION">Construction</option>
                <option value="ROAD_OBSTRUCTION">Obstruction</option>
                <option value="PEDESTRIAN_HAZARD">Pedestrian Hazard</option>
              </select>

              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                aria-label="Filter by severity"
                className="rounded-xl border border-[#E5ECE7] bg-white px-3 py-1.5 text-xs text-[#1C2922]"
              >
                <option value="">All Severities</option>
                <option value="LOW">LOW</option>
                <option value="MODERATE">MODERATE</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1C2922] cursor-pointer">
              <input
                type="checkbox"
                checked={showLayer}
                onChange={(e) => setShowLayer(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#16834A]"
              />
              <span>Show Report Markers</span>
            </label>
          </div>

          <InteractiveMap
            origin={
              selectedCoords
                ? {
                    name: "Report Pin",
                    latitude: selectedCoords.latitude,
                    longitude: selectedCoords.longitude,
                  }
                : null
            }
            showCommunityReports={showLayer}
            communityReports={reports}
            onMapClick={setSelectedCoords}
            title="Community Road Conditions Map (Click to pin location)"
            heightClass="h-80 sm:h-96"
          />
        </div>

        <div className="lg:col-span-5">
          <CommunityReportForm
            selectedCoords={selectedCoords}
            onCoordsChange={setSelectedCoords}
            onSubmitted={() => {
              setStatusFilter("PENDING");
              loadReports();
            }}
          />
        </div>
      </div>

      {/* Reports List */}
      <section className="rounded-2xl border border-[#E5ECE7] bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#1C2922]">
            Community Road Reports ({reports.length})
          </h3>
          {loading && <Loader2 className="h-4 w-4 animate-spin text-[#16834A]" />}
        </div>

        {confirmFeedback && (
          <p className="mt-2 text-xs font-medium text-[#116638]">
            {confirmFeedback}
          </p>
        )}

        {reports.length === 0 ? (
          <div className="mt-4 flex items-center gap-2 text-xs text-[#718078]">
            <ShieldAlert className="h-4 w-4 text-[#16834A]" />
            <span>No community road reports match the current filters.</span>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {reports.map((rep) => (
              <article
                key={rep.id}
                className="rounded-xl border border-[#E5ECE7] bg-[#F7FAF8] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1C2922]">
                    {rep.category.replace(/_/g, " ")} &bull; {rep.severity}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      rep.verificationStatus === "VERIFIED"
                        ? "bg-[#E7F5EC] text-[#116638]"
                        : "bg-amber-50 text-amber-800 border border-amber-200"
                    }`}
                  >
                    {rep.verificationStatus}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[#1C2922]">
                  {rep.title}
                </p>
                <p className="mt-1 text-xs text-[#718078]">{rep.description}</p>
                {rep.roadName && (
                  <p className="mt-1.5 text-[11px] text-[#718078]">
                    Matched Road: {rep.roadName}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleConfirm(rep.id, "STILL_PRESENT")}
                  >
                    <ThumbsUp className="h-3 w-3" />
                    <span>Still Present ({rep.confirmationCount})</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleConfirm(rep.id, "RESOLVED")}
                  >
                    <Check className="h-3 w-3" />
                    <span>Resolved</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleConfirm(rep.id, "INCORRECT")}
                  >
                    <XCircle className="h-3 w-3" />
                    <span>Incorrect</span>
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
