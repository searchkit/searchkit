import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import Searchkit from 'searchkit'

// Elasticsearch accepts a geo_point in several formats. The same 59 US parks are indexed once per
// format, and every geo feature must give the same answer for each:
// - string: "lat,lon"              (sample-data/parks)
// - array:  [lon, lat], GeoJSON order (sample-data/parks-lon-lat)
// - object: { lat, lon }           (built from the string form here)
// https://www.elastic.co/guide/en/elasticsearch/reference/current/geo-point.html

const host = (process.env.ES_HOST || 'http://localhost:9200').replace(/\/$/, '')
const apiKey = process.env.ES_API_KEY
const sampleData = join(__dirname, '..', '..', 'sample-data')
const readJson = (path: string) => JSON.parse(readFileSync(join(sampleData, path), 'utf8'))

type Park = { id: string; title: string; location: unknown }
const stringParks: Park[] = readJson('parks/parks.json')
const arrayParks: Park[] = readJson('parks-lon-lat/parks.json')

// what every format must produce, from the "lat,lon" string
const expectedGeoloc = Object.fromEntries(
  stringParks.map(({ title, location }) => {
    const [lat, lng] = (location as string).split(',').map(Number)
    return [title, { lat, lng }]
  })
)

const formats = {
  string: stringParks,
  array: arrayParks,
  object: stringParks.map((park) => {
    const { lat, lng } = expectedGeoloc[park.title]
    return { ...park, location: { lat, lon: lng } }
  })
}
const indexFor = (format: string) => `e2e-geo-parks-${format}`

async function es(path: string, init: RequestInit = {}, allow: number[] = []) {
  const res = await fetch(`${host}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey && { Authorization: `ApiKey ${apiKey}` }),
      ...init.headers
    }
  })
  if (!res.ok && !allow.includes(res.status)) {
    throw new Error(`${init.method || 'GET'} ${path} -> ${res.status}: ${await res.text()}`)
  }
}

const searchkit = new Searchkit({
  connection: { host, ...(apiKey && { apiKey }) },
  search_settings: {
    search_attributes: ['title'],
    result_attributes: ['title'],
    geo_attribute: 'location'
  }
})

async function search(format: string, params: Record<string, unknown> = {}) {
  const { results } = await searchkit.handleInstantSearchRequests([
    { indexName: indexFor(format), params: { query: '', hitsPerPage: 100, ...params } }
  ])
  return results[0].hits as { title: string; _geoloc: { lat: number; lng: number } }[]
}
const titles = (hits: { title: string }[]) => hits.map((hit) => hit.title).sort()

test.describe('geo_point formats', () => {
  test.describe.configure({ mode: 'serial' })

  test.beforeAll(async () => {
    for (const [format, parks] of Object.entries(formats)) {
      const index = indexFor(format)
      await es(`/${index}`, { method: 'DELETE' }, [404])
      await es(`/${index}`, {
        method: 'PUT',
        body: JSON.stringify({
          settings: { number_of_replicas: 0 },
          mappings: { properties: { title: { type: 'text' }, location: { type: 'geo_point' } } }
        })
      })
      const body = parks.flatMap(({ id, title, location }) => [
        JSON.stringify({ index: { _id: id } }),
        JSON.stringify({ title, location })
      ])
      await es(`/${index}/_bulk?refresh=true`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-ndjson' },
        body: body.join('\n') + '\n'
      })
    }
  })

  test.afterAll(async () => {
    for (const format of Object.keys(formats)) {
      await es(`/${indexFor(format)}`, { method: 'DELETE' }, [404])
    }
  })

  for (const format of Object.keys(formats)) {
    test(`${format}: _geoloc has the park's lat and lng`, async () => {
      const hits = await search(format)
      expect(hits).toHaveLength(stringParks.length)
      for (const hit of hits) {
        expect(hit._geoloc, hit.title).toEqual(expectedGeoloc[hit.title])
      }
    })

    test(`${format}: aroundLatLng finds the parks near Yosemite`, async () => {
      const hits = await search(format, { aroundLatLng: '37.83,-119.5', aroundRadius: 400000 })
      expect(titles(hits)).toEqual([
        'Death Valley',
        'Kings Canyon',
        'Lassen Volcanic',
        'Pinnacles',
        'Sequoia',
        'Yosemite'
      ])
    })

    test(`${format}: insideBoundingBox finds the parks in Utah`, async () => {
      // north-east lat, lng, then south-west lat, lng
      const hits = await search(format, { insideBoundingBox: '42,-109,37,-114.05' })
      expect(titles(hits)).toEqual([
        'Arches',
        'Bryce Canyon',
        'Canyonlands',
        'Capitol Reef',
        'Zion'
      ])
    })
  }
})
