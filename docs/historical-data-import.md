# Historical data import pipeline

## 1. Maddison Project Database 2023
Official record: https://doi.org/10.34894/INZBF2

- Extract only observations for year 1936.
- Preserve the source country code and original units.
- The dataset provides GDP per capita and population, not a directly interchangeable national-accounts table.
- If total GDP is derived, calculate it explicitly from GDP per capita × population after converting population units to persons. Mark the result as derived and preserve the formula and input record IDs.
- Attribution and the dataset citation are mandatory; consult the source sheet for original references, especially for small country subsets.

## 2. COW National Material Capabilities v7
Official record: https://correlatesofwar.org/data-sets/national-material-capabilities/

- The dataset contains six capability indicators and CINC for 1816–2022.
- Read the v7 codebook before mapping units or interpreting values.
- Preserve COW state identifiers and any quality flags.
- The provider warns that data quality and cross-time comparability vary substantially.
- Do not commit the raw COW archive or redistribute its component data unless the current terms and required written permissions explicitly allow it. The public repository should contain a link, mapping code, and only permitted derived material.

## 3. Historical boundaries
- CShapes 2.0 is a country-border dataset, not a provincial dataset; its CC BY-NC-SA 4.0 terms are not automatically compatible with commercial distribution.
- MPIDR Europe Historical GIS has reference years including 1930, not a ready-made 1936 snapshot. Inspect each archive's terms and metadata.
- Any 1930 baseline must be accompanied by a country-specific 1930–1936 change log and independent historical verification.

## 4. Merge keys
Never join historical records on display names alone. Use the internal entity ID plus source-specific identifiers and validity dates. A modern ISO code is optional metadata, not the primary historical key.

## 5. Release gate
A data record can be marked approved only when its source, units, entity match, date validity, license status, and quality review are documented.
