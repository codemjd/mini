# France TRF-GIS acquisition brief — 1936

Reviewed: 2027-01-02  
Status: priority source candidate; no source archive downloaded or imported by this review.

## Primary source

Victor Gay's Third-Republic France Geographic Information System (TRF-GIS) documents annual administrative nomenclatures and shapefiles for metropolitan France for 1870–1940. Its general administrative levels include départements, arrondissements and cantons.

- Official data catalogue: https://www.data.gouv.fr/datasets/systeme-dinformation-geographique-de-la-france-de-la-troisieme-republique-1870-1940
- Harvard Dataverse collection: https://dataverse.harvard.edu/dataverse/TRF-GIS
- Reproduction material: https://doi.org/10.7910/DVN/6FCK3W
- Paper: https://doi.org/10.1080/01615440.2021.1937421
- HAL record: https://hal.science/hal-02951461v4

Dataset records identified during source research:
- Départements (1870–1940): https://doi.org/10.7910/DVN/ULQYM5
- Arrondissements (1870–1940): https://doi.org/10.7910/DVN/98ERPB
- Cantons (1870–1940): https://doi.org/10.7910/DVN/U85RSZ

The research record describes annual shapefiles and nomenclatures, so these datasets are a materially stronger lead for a 1936 snapshot than nearest-year map collections. The source archive itself must still be downloaded and inspected before any feature is approved.

## License and attribution

The official data.gouv.fr catalogue lists CC BY 4.0 for the TRF-GIS dataset. Preserve attribution to Victor Gay and cite the 2021 *Historical Methods* article. Inspect each downloaded Dataverse file's own metadata and notices as well; do not assume every linked supplementary archive inherits the same rights without checking.

## Acquisition and validation checklist

1. Download the exact Dataverse release and record its version, files, date and provider metadata.
2. Preserve the original archive unchanged and compute SHA-256 for the archive and each imported source file.
3. Identify the 1936 annual file for each administrative level; do not infer that a file is 1936 from a directory name alone.
4. Confirm the geometry is for metropolitan France and record any excluded territories or special cases.
5. Inspect coordinate reference system, geometry type, topology, identifiers, administrative hierarchy and temporal validity.
6. Reconcile annual geometry against the 1936 nomenclature and contemporary administrative-change evidence.
7. Label the actual precision and any known generalization; do not claim survey-level precision without evidence.
8. Import as candidate only, retaining source ID, source feature key, valid dates, attribution and archive checksum.
9. Review boundaries and parent links before approving any feature.
10. Keep the source out of a published Europe 1936 release until the broader release requirements are met.

## Important limitation

TRF-GIS covers France, not Europe as a whole. Even if the 1936 French polygons pass validation, they do not by themselves satisfy the game's Europe-wide requirement of at least 150 reviewed provinces. The live production database currently has no imported TRF-GIS boundary records.
