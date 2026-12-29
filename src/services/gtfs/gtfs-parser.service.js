import path from "node:path";
import AdmZip from "adm-zip";

const MAX_ZIP_ENTRIES = 64;
const MAX_ENTRY_BYTES = 250 * 1024 * 1024; // 250 MB safety limit

export function stripUtf8Bom(text) {
  if (typeof text !== "string") return "";
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/**
 * Parses a single CSV line handling double-quoted fields and escaped "" quotes.
 */
export function parseCsvLine(line) {
  const fields = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }

  fields.push(current.trim());
  return fields;
}

/**
 * Iterates CSV rows from a string or Buffer without duplicating the full row array
 * when a callback is provided.
 */
export function streamCsvRecords(content, onRow) {
  const text = stripUtf8Bom(
    Buffer.isBuffer(content) ? content.toString("utf8") : String(content || "")
  );

  let headers = null;
  let start = 0;
  const len = text.length;

  while (start < len) {
    let end = text.indexOf("\n", start);
    if (end === -1) end = len;

    let line = text.slice(start, end);
    if (line.endsWith("\r")) {
      line = line.slice(0, -1);
    }
    start = end + 1;

    if (!line || !line.trim()) continue;

    const cols = parseCsvLine(line);
    if (!headers) {
      headers = cols.map((h) => h.trim());
      continue;
    }

    const row = {};
    for (let i = 0; i < headers.length; i += 1) {
      row[headers[i]] = cols[i] ?? "";
    }
    onRow(row, headers);
  }

  return headers || [];
}

export function parseCsvContent(content) {
  const rows = [];
  const headers = streamCsvRecords(content, (row) => rows.push(row));
  return { headers, rows };
}

/**
 * Safely reads GTFS .txt entries from a ZIP archive while preventing
 * path traversal and enforcing size/entry limits.
 */
export function readGtfsZipEntries(zipPath) {
  const zip = new AdmZip(zipPath);
  const entries = zip.getEntries();

  if (entries.length > MAX_ZIP_ENTRIES) {
    throw new Error(
      `GTFS ZIP exceeds maximum entry limit (${entries.length} > ${MAX_ZIP_ENTRIES}).`
    );
  }

  const fileBuffers = new Map();

  for (const entry of entries) {
    if (entry.isDirectory) continue;

    const rawName = entry.entryName.replace(/\\/g, "/");
    if (
      rawName.startsWith("/") ||
      rawName.includes("..") ||
      path.isAbsolute(rawName)
    ) {
      throw new Error(`Unsafe ZIP entry path detected: "${entry.entryName}"`);
    }

    if (entry.header.size > MAX_ENTRY_BYTES) {
      throw new Error(
        `GTFS entry "${rawName}" exceeds maximum size limit (${entry.header.size} bytes).`
      );
    }

    const baseName = path.posix.basename(rawName);
    if (!baseName.endsWith(".txt")) continue;

    fileBuffers.set(baseName, entry.getData());
  }

  return fileBuffers;
}
