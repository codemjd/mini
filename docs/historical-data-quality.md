# Historical data quality rules

1. NULL means unknown or unavailable; it never means zero.
2. Every numeric value must have a source, unit, reference year, and confidence/review status.
3. Derived values must include their formula and input references.
4. Do not copy 1930 administrative boundaries into 1936 without a documented change review.
5. Do not use current ISO country codes as the sole identifier for historical entities.
6. Separate sovereign states, dependent territories, mandates, protectorates, and special-status entities.
7. Do not merge predecessor and successor states without validity dates.
8. Preserve source anomalies and flags; investigate rather than silently deleting them.
9. Do not compare military expenditure or industrial output until source units and definitions are understood.
10. No synthetic province splitting may be labeled historical.
11. Every released data package must include attribution, source versions, license review, and checksums.

## Publication and GIS release gates

12. Every boundary must reference a registered source ID and source feature key; display names are never join keys.
13. Every feature must carry valid_from and valid_to dates. A feature outside the scenario date is excluded.
14. A nearest-year snapshot, modern substitute, or generated polygon cannot be labeled as a 1936 boundary.
15. A dated_snapshot must name the exact vintage year; for this scenario it must be 1936.
16. A documented_change_history must carry evidence for each territorial change needed to reconstruct the scenario date.
17. Only reviewed sources with explicit commercial redistribution permission may enter a commercial scenario release.
18. Record a SHA-256 digest for every archived source package and published release manifest.
19. Use WGS84 GeoJSON; polygons must have closed rings, valid coordinate ranges, and valid PostGIS geometry.
20. The published release is immutable. Corrections create a new release version; do not silently overwrite an approved historical source.
21. The 1936 release gate requires at least 150 independently reviewed provinces and at least one playable country. Counts alone never prove correctness.


22. Project-level temporal coverage is not country-level coverage. A source range such as 1895–1982 must be checked against each requested polity, year and administrative level.
23. Research-only or non-commercial data may inform historical investigation but must not be copied into a commercial release without explicit written permission from the archive and any upstream provider.
24. A temporal dataset must record whether a feature is a direct date snapshot, a documented reconstruction or a nearest-year carry-forward; these methods cannot share one confidence label.
