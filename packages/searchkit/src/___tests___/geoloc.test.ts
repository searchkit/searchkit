import transformResponse from '../transformResponse'
import type { SearchSettingsConfig } from '../types'

const config: SearchSettingsConfig = {
  search_attributes: ['name'],
  result_attributes: ['name'],
  geo_attribute: 'location'
}

const emptyActions = {
  touched: false,
  query: '',
  baseFilters: [],
  pinnedDocs: [],
  userData: [],
  ruleIds: [],
  facetAttributesOrder: undefined
} as any

const geolocOf = (location: unknown) => {
  const response = transformResponse(
    {
      took: 1,
      timed_out: false,
      _shards: { total: 1, successful: 1, skipped: 0, failed: 0 },
      hits: {
        total: { value: 1, relation: 'eq' },
        max_score: 1,
        hits: [{ _index: 'places', _id: '1', _score: 1, _source: { name: 'Bar Harbor', location } }]
      }
    },
    { indexName: 'places', params: {} },
    config,
    emptyActions
  ) as any
  return response.hits[0]._geoloc
}

describe('_geoloc', () => {
  // https://www.elastic.co/guide/en/elasticsearch/reference/current/geo-point.html
  it('reads every geo_point format with the same lat and lng', () => {
    const expected = { lat: 44.35, lng: -68.21 }

    expect(geolocOf('44.35,-68.21')).toEqual(expected)
    expect(geolocOf({ lat: 44.35, lon: -68.21 })).toEqual(expected)
    // an array is [lon, lat], like GeoJSON
    expect(geolocOf([-68.21, 44.35])).toEqual(expected)
  })
})
