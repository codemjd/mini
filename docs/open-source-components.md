# Open-source components for Strategy 1936

This register records code dependencies reviewed for the map-rendering foundation.
It does not certify any third-party geographic dataset as historically accurate.

| Project | Planned role | Version reviewed | License | Source |
|---|---|---:|---|---|
| PixiJS | WebGL renderer for map polygons, layers, selection and camera interaction | 8.24.0 | MIT | https://github.com/pixijs/pixijs |
| d3-geo | Geographic projections and GeoJSON geometry calculations | 3.1.2 | ISC | https://github.com/d3/d3-geo |

## Historical data research

See docs/historical-map-data-audit.md for the separate audit of AtlasPI, Natural Earth, historical-basemaps, and CShapes. The data license is not inherited from the renderer license, and no historical polygons have been imported yet.

## Integration boundary

- src/map/geoProjection.ts contains the projection and geometry adapter.
- src/map/pixiGeoRenderer.ts mounts projected polygon rings into a PixiJS scene.
- The renderer accepts local GeoJSON features; it does not fetch data or invent borders.
- The current project still needs a separately audited 1936 political/administrative dataset.
- Dataset licensing is reviewed independently from renderer licensing. A permissive code license does not make map data permissively licensed.
- Do not use modern country borders as a substitute for 1936 borders. Missing historical geometry must remain explicitly missing until a compatible source is verified.

## Attribution and notices

PixiJS is distributed under the MIT License. d3-geo is distributed under the ISC License. Their upstream license texts must be retained in the distributed application when these packages are bundled. This register is not a replacement for the complete license texts in the upstream packages.
