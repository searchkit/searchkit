---
'searchkit': patch
---

`_geoloc` now reads a `geo_point` stored as an array in the right order. Elasticsearch reads an array as `[lon, lat]` (like GeoJSON), but the response used the first value as the latitude, so map markers for these documents had their latitude and longitude swapped.
