### Indexing sample data used for Demos

The sample data used for the demos is available in the `sample-data` directory.

To index the sample data, follow the steps below:

1. go to the folder dataset. For example `mrp-products`
2. update the `index.ts` file with the correct credentials to index
3. The script will add a new index with the mappings in `mappings.json` and index the data in `data.json`

### `parks-lon-lat`

The same US national parks as `parks`, but with `location` stored as a `[lon, lat]` array instead of a `"lat,lon"` string. Elasticsearch reads `geo_point` arrays in GeoJSON order (longitude first), so this index checks that Searchkit returns the same `_geoloc` (map marker) for both formats.

```sh
cd sample-data
ES_HOST=http://localhost:9200 ES_API_KEY=... pnpm run parks-lon-lat
```
