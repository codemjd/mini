# Historical map-data audit — Europe 1936

## Decision summary

No 1936 province dataset has been imported into the game yet. The map renderer is ready to consume local GeoJSON, but geographic data must pass temporal, administrative-level, provenance, and license checks first.

## Candidate sources

### AtlasPI — historical geopolitical entities

- Repository: https://github.com/Soil911/AtlasPI
- API: https://atlaspi.it/docs
- Repository/core license: Apache-2.0.
- The project documents entities, dated events, source citations, confidence scores, disputed status, and GeoJSON export.
- Imported boundary datasets retain their original licenses. A 1936 endpoint does not guarantee that each polygon is drawn from 1936.
- Its methodology chooses a boundary snapshot close to an entity-lifespan midpoint and explicitly describes AI-assisted metadata.
- Appropriate role: research/reference for country-level polities, names, chronology, citations, and candidate entity records. Inspect boundary_source, source year, precision, confidence, and source chain before considering geometry.
- Not approved as the source of the 1936 map; it does not establish that 150 administrative provinces are available.

### Natural Earth Vector

- Repository: https://github.com/nvkelso/natural-earth-vector
- License: public domain / CC0, as stated by the project.
- Appropriate role: coastlines, physical geography, and small-scale reference layers.
- Limitation: modern political boundaries are not a substitute for European political borders in 1936.

### aourednik/historical-basemaps

- Repository: https://github.com/aourednik/historical-basemaps
- The repository index includes snapshots for 1930 and 1938; it does not list a 1936 snapshot.
- The repository root contains a GPL-3.0 license, while downstream sources have described parts of the data differently. Confirm the exact file/data license before copying.
- Approximate historical snapshots must not be relabeled as exact 1936 borders.

### CShapes 2.0

- Source: https://icr.ethz.ch/data/cshapes/
- License: CC BY-NC-SA 4.0.
- Useful for historical state boundaries and dates, but it is not an internal province dataset and is not automatically compatible with commercial distribution.
- Decision: do not integrate into the distributable game unless a separate compatible permission is obtained.

## Additional source review — 2 January 2027

### HistoGIS

- Project: https://histogis.ac.at/
- HistoGIS exposes digitized historical geography for Central Europe, including time-aware features and downloadable geospatial data.
- Decision: regional research candidate only. Confirm the specific layer's temporal interval and license before importing geometry.

### SUNGEO temporal boundaries

- Project: https://sungeo.de/
- The project describes time-variant historical geographic data with country and subnational administrative levels.
- Decision: candidate only. Coverage, exact 1936 availability, and redistribution license need dataset-level verification.

### Other excluded or limited sources

- BKG VG-Hist: the documented historical administrative series begins in 1945, after the 1936 scenario.
- Euratlas: commercial vectors are a possible licensed lead, but a 1900 map is not a 1936 map; require a license explicitly permitting game redistribution and modifications.
- REGIS / REThM: potentially useful for research on regional historical change, but its source layers have varying licenses and temporal resolution.
- European Peoples Atlas: the reviewed terms include CC BY-NC-SA 4.0; exclude from commercial distribution unless separate permission is obtained.
- geoBoundaries: boundary-level licenses vary; contemporary boundaries are not historical boundaries.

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
- The historical_sources, historical_entities, historical_boundaries, and scenario_releases tables store provenance, temporal validity, license review, and release membership in Supabase/PostGIS.
- The 1936 release trigger rejects non-commercial sources, non-1936 temporal approximations, invalid geometry, and releases with fewer than 150 reviewed provinces.
- No source archive or boundary geometry has been imported. No scenario release has been published.

## Current conclusion

No reviewed source in this round provides a verified, commercially distributable, Europe-wide 1936 administrative layer with at least 150 provinces. The historical data registry must remain empty of approved boundary records until specific layers satisfy the release gates. This is preferable to publishing false historical precision.


## SUNGEO SHGIS — stronger temporal candidate, but not commercially cleared

Official GIS page: https://www.sungeo.org/sungeo-historical-gis-boundaries  
Documentation: https://www.sungeo.org/documentation  
Terms of use: https://www.sungeo.org/about

The SHGIS documentation reports:
- 68 polities globally.
- ADM0, ADM1, ADM2 and ADM3 geographic levels.
- Year availability spanning 1895–1982, varying by polity.
- Downloadable GIS files in GeoJSON format.

This makes SUNGEO a materially stronger temporal research lead than a 1930/1938-only atlas. It may contain 1936 data for some countries, but the project-wide date span does not prove that every European polity has a 1936 polygon or the desired administrative level.

Critical licensing restriction:
- SUNGEO states its archive is shared under ODbL and individual database contents under the Database Contents License.
- The terms say the material is for research/educational purposes and that, unless otherwise indicated, commercial distribution or use requires express permission from SUNGEO leadership; permission may also be needed from the underlying data provider.
- Decision: candidate for source discovery and internal research only. Do not copy polygons into a commercial game until written commercial permission and all upstream provider permissions are obtained.

The source list should be queried country by country for 1936 and ADM1/ADM2/ADM3. A global range alone is not sufficient.

## MPIDR German Empire annual series

The CensusMosaic catalogue identifies a German Empire administrative series for 1871–1945, with geographic detail varying by state and time. This is a promising source for a country-specific annual 1936 reconstruction. However, the wider collection's public terms are limited to non-commercial scientific research. It remains a research-only lead unless suitable redistribution permissions are obtained. The archive's internal citations and underlying EuroGeographics rights must be inspected before any derivative use.


## New source review — 2 January 2027

### France — TRF-GIS (priority candidate)

Official catalog: https://www.data.gouv.fr/datasets/systeme-dinformation-geographique-de-la-france-de-la-troisieme-republique-1870-1940

TRF-GIS states that it provides annual nomenclatures and shapefiles for metropolitan France from 1870 to 1940, including departments, arrondissements, and cantons. The official catalog marks the data as CC BY 4.0 and says the files are downloadable without registration. This is the strongest candidate found so far for a genuinely date-specific 1936 internal administrative layer.

Citation: Gay, Victor (2021), “Mapping the Third Republic: A Geographic Information System of France (1870–1940),” *Historical Methods* 54(4), 189–207, DOI 10.1080/01615440.2021.1937421.

Decision: high-priority candidate, not yet imported. The actual year-1936 files at the relevant administrative level still need to be downloaded, checked for provenance and geometry, hashed, and reviewed independently.

### Italy — Istat 1936 census geography (priority reconstructed candidate)

Official page: https://www.istat.it/notizia/confini-statistico-amministrativi-analisi-storica/

Istat provides a 1936 census-date ZIP and says provincial shapefiles are available for the 1931–1981 census years. The published page also explicitly warns that municipal boundaries before 1991 were reconstructed by translating 2011 municipal geography into historical administrative/statistical partitions, so some approximation may remain. Istat says these boundaries are valid for statistical purposes.

The Istat legal notice states that, unless a specific file says otherwise, published site content is CC BY 4.0 and may be reused and adapted commercially with attribution. The archive's own metadata and component-source notices still need inspection before importing the geometry.

Decision: high-priority reconstructed statistical candidate. Store it as reconstructed geometry, retain the 1936 census validity, and do not imply survey-level precision.

### Poland — circa-1934 voivodeships

Official GeoNode layer: https://data.atlasfontium.pl/layers/geonode:a__1934_rp_wojewodztwa

The layer is CC BY 4.0 and represents Second Polish Republic voivodeships circa 1934, derived from a 1:1,000,000 map. It is not a 1936 snapshot.

Decision: candidate for a documented 1934–1936 change review only. The coarser scale and two-year temporal offset must be retained in metadata; no automatic relabeling as a 1936 map.

### Spain — mapSpainHist

Project: https://pauvallprat.github.io/mapSpainHist/

The 2026 dataset provides province and municipal boundaries at census dates, including 1930 and 1940. It also provides separate electoral constituencies for 1936, but these must not be confused with provincial administrative boundaries. The project warns that most historical municipal geometries are approximate reconstructions. The Zenodo data deposit is CC BY 4.0; the R package code is MIT.

Decision: reference only for 1936 provincial mapping unless an independently defensible reconstruction is produced from dated administrative-change evidence. Preserve the approximation warning.

### Yugoslavia — SERBIE20

Project: https://serbie20.rs/en/mapping/

The project describes a high-precision GIS based on digitized administrative maps and the 1921/1931 census, with county boundaries and associated historical attributes. The project page does not state a data redistribution license or prove an exact 1936 geometry.

Decision: research lead only; seek the data license and reconstruct 1936 changes before any commercial reuse.

### Germany — MPIDR and Histriphy candidates

- The MPIDR German Empire series advertises annual administrative divisions 1871–1945, but geographic detail varies by state and year. The MPIDR collection is expressly limited to non-commercial scientific use, so it remains research-only.
- Histriphy lists one 1936 German Reich national boundary in several GIS formats. Its download terms permit use in commercial creative work with credit but explicitly prohibit redistributing the downloaded file; its source citation is still awaiting editorial completion. It is not a province layer and is not approved for bundling in the game.
- BKG VG-Hist starts in 1945, so it does not cover the scenario.

## Updated conclusion

France now has a strong annual, commercial-license candidate for 1936 departments/arrondissements/cantons. Italy has a 1936 census-date provincial layer with a clear reconstruction/approximation warning and a default CC BY 4.0 reuse basis, subject to file-level verification. These improve the prospects for regional coverage but do not yet establish a complete, commercially cleared, Europe-wide 1936 administrative layer with 150 verified provinces.

No source has been imported into the production GIS tables in this review round. All candidates remain outside the approved release until their actual data files, hashes, source lineage, temporal validity, and geometry pass review.
