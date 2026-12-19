// US national parks with `location` stored as a [lon, lat] array, the GeoJSON
// order Elasticsearch uses for geo_point arrays. Same parks as ../parks, which
// stores `location` as a "lat,lon" string, so the two indices should put every
// marker in the same place.
//
//   ES_HOST=https://localhost:9200 ES_API_KEY=... pnpm run parks-lon-lat
import { Client } from '@elastic/elasticsearch'

const index = 'us_parks_lon_lat'
const client = new Client({
  node: process.env.ES_HOST || 'http://localhost:9200',
  ...(process.env.ES_API_KEY ? { auth: { apiKey: process.env.ES_API_KEY } } : {})
})
const data = require('./parks.json')

async function run() {
  await client.indices.create({ index, mappings: require('./mapping.json').mappings })

  const operations = data.flatMap((park: any) => [{ index: { _index: index, _id: park.id } }, park])
  const result = await client.bulk({ operations, refresh: true })
  if (result.errors)
    throw new Error(JSON.stringify(result.items.filter((i: any) => i.index?.error)))
  console.log(`indexed ${data.length} parks into ${index}`)
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
