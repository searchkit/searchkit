import transformResponse, { transformFacetValuesResponse } from '../transformResponse'
import type { SearchSettingsConfig } from '../types'

const config: SearchSettingsConfig = {
  search_attributes: ['name'],
  result_attributes: ['name'],
  facet_attributes: [{ attribute: 'in_stock', field: 'in_stock', type: 'string' }]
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

// How Elasticsearch returns a terms aggregation on a boolean field
const response = {
  took: 1,
  hits: { total: { value: 5, relation: 'eq' }, hits: [] },
  aggregations: {
    in_stock: {
      buckets: [
        { key: 1, key_as_string: 'true', doc_count: 3 },
        { key: 0, key_as_string: 'false', doc_count: 2 }
      ]
    }
  }
} as any

describe('boolean facets', () => {
  it('returns true and false as the facet values', () => {
    const { facets } = transformResponse(
      response,
      { indexName: 'products', params: { facets: ['*'] } },
      config,
      emptyActions
    ) as any

    expect(facets).toEqual({ in_stock: { true: 3, false: 2 } })
  })

  it('returns true and false when searching the facet values', () => {
    const { facetHits } = transformFacetValuesResponse(response, {
      indexName: 'products',
      params: { facetName: 'in_stock', facetQuery: '' }
    } as any)

    expect(facetHits.map(({ value, count }: any) => [value, count])).toEqual([
      ['true', 3],
      ['false', 2]
    ])
  })
})
