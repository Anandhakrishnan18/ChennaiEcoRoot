/**
 * GTFS service-day time and Asia/Kolkata calendar utilities.
 * Supports GTFS times >= 24:00:00 (e.g., 24:15:00, 25:30:00) for midnight-crossing trips.
 */

const WEEKDAY_KEYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

/**
 * Parses a GTFS time string ("HH:MM:SS" or "H:MM:SS") into total seconds
 * since service-day start (00:00:00). Allows hours >= 24.
 */
export function parseGtfsTimeToSeconds(timeStr) {
  if (typeof timeStr !== "string") return null;
  const trimmed = timeStr.trim();
  const match = /^(\d{1,3}):([0-5]\d):([0-5]\d)$/.exec(trimmed);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);

  if (!Number.isInteger(hours) || hours < 0) return null;
  return hours * 3600 + minutes * 60 + seconds;
}

export function formatSecondsToGtfsTime(totalSeconds) {
  if (typeof totalSeconds !== "number" || !Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return null;
  }
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Returns YYYYMMDD and weekday key in Asia/Kolkata timezone.
 */
export function getChennaiServiceDateInfo(dateInput) {
  let ymd;
  let dateObj;

  if (typeof dateInput === "string" && /^\d{8}$/.test(dateInput.trim())) {
    ymd = dateInput.trim();
    const y = Number(ymd.slice(0, 4));
    const m = Number(ymd.slice(4, 6)) - 1;
    const d = Number(ymd.slice(6, 8));
    dateObj = new Date(Date.UTC(y, m, d, 12, 0, 0));
  } else if (typeof dateInput === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    const clean = dateInput.trim();
    ymd = clean.replace(/-/g, "");
    const [y, m, d] = clean.split("-").map(Number);
    dateObj = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  } else {
    const now = dateInput instanceof Date ? dateInput : new Date();
    const formatted = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    ymd = formatted.replace(/-/g, "");
    const [y, m, d] = formatted.split("-").map(Number);
    dateObj = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  }

  const weekday = WEEKDAY_KEYS[dateObj.getUTCDay()];
  return { ymd, weekday };
}

/**
 * Determines whether a service_id is active on a given YYYYMMDD + weekday
 * using calendar.txt and calendar_dates.txt exceptions.
 */
export function isServiceActiveOnDate(calendarRow, exceptionRows = [], ymd, weekday) {
  let active = false;

  if (calendarRow) {
    const inRange = ymd >= calendarRow.startDate && ymd <= calendarRow.endDate;
    if (inRange && Boolean(calendarRow[weekday])) {
      active = true;
    }
  }

  for (const ex of exceptionRows) {
    if (ex.date !== ymd) continue;
    if (ex.exceptionType === 1) {
      active = true;
    } else if (ex.exceptionType === 2) {
      active = false;
    }
  }

  return active;
}
