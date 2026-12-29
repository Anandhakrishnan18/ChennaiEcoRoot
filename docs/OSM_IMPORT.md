# Chennai OpenStreetMap (OSM) Road-Network Import

## Data Source & Licensing

- **Data Source**: OpenStreetMap via the Overpass API (`https://overpass-api.de/api/interpreter`, fallback `https://overpass.kumi.systems/api/interpreter`).
- **License**: Open Database License (ODbL) — `&copy; OpenStreetMap contributors`.
- **Attribution**: Visible attribution is rendered in `InteractiveMap.js` and on Leaflet tile layers (`https://www.openstreetmap.org/copyright`).

## Geographic Boundary

- **Default Bounding Box (`OSM_BBOX`)**: `12.90,80.12,13.20,80.32` (`south,west,north,east`).
- Covers core Chennai (Guindy, Adyar, T. Nagar, Mylapore, Egmore, Anna Nagar, Ambattur, Perambur, Royapuram, Tondiarpet).
- Note: Outer Chennai Metropolitan Area suburbs (e.g., Tambaram south, Chengalpattu, Sriperumbudur, Ennore) lie outside this default box and can be included by passing `--bbox=south,west,north,east` or setting `OSM_BBOX`.

## Pipeline Commands

Run inside `chennai-eco-roots/`:

1. **Download raw OSM data** (skips if a valid file already exists; pass `--force` to re-download):
   ```powershell
   npm run osm:download
   ```
2. **Parse & build road segments** (filters non-routable ways, splits ways at intersections, computes curved Haversine lengths, handles `oneway=yes/no/-1`):
   ```powershell
   npm run osm:parse
   ```
3. **Import into MySQL** (batch upserts `RoadNode` and `Road` via Prisma, skipping duplicates and preserving user records):
   ```powershell
   npm run osm:import
   ```
4. **Validate imported graph**:
   ```powershell
   npm run osm:validate
   ```

## Re-Import Behavior

- `RoadNode.osmNodeId` and `Road(osmWayId, segmentIndex)` have unique constraints.
- `import-osm.js` uses `createMany({ skipDuplicates: true })` so running the import multiple times will not create duplicate nodes or road segments and will not delete user-created shortcuts or locations.

## Known Limitations

- Turn-restriction relations (`type=restriction`) are not imported into `RoadRestriction` yet.
- Public Overpass servers enforce rate limits and query timeouts; for large regional extracts, download an `.osm.json` / `.pbf` extract locally and pass `--in=path/to/file.json` to `parse-osm.js`.
- `roadGraphService` caches the in-memory adjacency list for 60 seconds (`clearCache()` is called after import, and running `next start` / `next dev` picks up fresh database records).
