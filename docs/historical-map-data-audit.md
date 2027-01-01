# Historical map-data audit — Europe 1936

## Decision summary

No 1936 province dataset has been imported into the game yet. The map renderer is ready to consume local GeoJSON, but geographic data must pass temporal, administrative-level, provenance, and license checks first.

## Candidate sources

### AtlasPI — historical geopolitical entities

- Repository: https://github.com/Soil911/AtlasPI
- API: https://atlaspi.it/docs
- Repository/core license: Apache-2.0.
- The project documents entities, dated events, source citations, confidence scores, disputed status, and GeoJSON export.
- Its documentation says imported boundary datasets retain their original licenses. It identifies Natural Earth as public domain and aourednik historical-basemaps as CC BY 4.0.
- The documented API includes a year snapshot endpoint, but its methodology chooses a boundary snapshot closest to the midpoint of each entity's lifespan. It does not promise that a request for 1936 returns polygons drawn specifically for 1936.
- The methodology explicitly says AtlasPI is not a primary historical source and that records are AI-assisted; individual records are not systematically reviewed by professional historians.
- Boundary tiers include modern Natural Earth matches, nearest-period historical-map matches, and generated fallback polygons. Generated polygons are explicitly unsuitable for spatial analysis.
- Appropriate role: research/reference for country-level polities, names, chronology, citations, and candidate entity records. If geometry is ever used, retain and inspect boundary_source, boundary_aourednik_year, precision, confidence, and each record's source chain.
- Not approved as the source of the 1936 map. It does not establish that 150 administrative provinces are available, and nearest-period geometry can be anachronistic for the fast-changing 1930s.

### Natural Earth Vector

- Repository: https://github.com/nvkelso/natural-earth-vector
- License: public domain, as stated by the project README.
- Appropriate role: coastlines, physical geography, and small-scale reference layers.
- Limitation: its country boundaries are modern, not a substitute for European political borders in 1936.

### aourednik/historical-basemaps

- Repository: https://github.com/aourednik/historical-basemaps
- The repository index includes snapshots for 1930 and 1938; it does not list a 1936 snapshot.
- The repository root contains a GPL-3.0 license, while downstream documentation (including AtlasPI) describes the historical boundary data as CC BY 4.0. This needs file-level/data-specific license confirmation before any data is copied.
- Approximate historical snapshots must not be relabeled as exact 1936 borders.

### CShapes 2.0

- Source: https://icr.ethz.ch/data/cshapes/
- License: CC BY-NC-SA 4.0.
- Useful for historical state boundaries and dates, but the non-commercial condition conflicts with the project's potential commercial distribution.
- Decision: do not integrate into the distributable game unless a separate compatible permission is obtained.

## Acceptance criteria for a 1936 geography source

1. The source must explicitly cover 1936 or provide defensible dated boundary events that allow a reproducible 1936 reconstruction.
2. Country/polity borders and internal administrative provinces must be represented as distinct layers.
3. Every feature needs a stable identifier, owner/entity reference, source citation, temporal validity, and a confidence/uncertainty field where applicable.
4. Unknown geometry stays unknown; modern borders, approximate circles, and nearest-year snapshots must not be presented as exact 1936 geometry.
5. The license must permit the intended distribution model, including potential commercial use, with attribution obligations recorded.
6. All source files and transformations must be versioned so the map can be reproduced.

## Current implementation

- PixiJS renders the scene and polygon layers.
- d3-geo projects GeoJSON coordinates into the map viewport.
- The renderer consumes caller-supplied local features only; it does not silently download or invent borders.
- The current seven-shape MagicPath map is explicitly a UI interaction prototype, not historical geography.
