import { transformRequest } from '../transformRequest'
import transformResponse, { transformFacetValuesResponse } from '../transformResponse'
import type { SearchSettingsConfig } from '../types'

// Products sold by several suppliers: `marketplace` is a nested field of offers.
const config: SearchSettingsConfig = {
  search_attributes: ['name'],
  result_attributes: ['name'],
  facet_attributes: [
    { attribute: 'brand', field: 'brand', type: 'string' },
    {
      attribute: 'marketplace.market',
      field: 'market.keyword',
      nestedPath: 'marketplace',
      type: 'string'
    },
    {
      attribute: 'marketplace.supplier',
      field: 'supplier.keyword',
      nestedPath: 'marketplace',
      type: 'string',
      order: 'alpha'
    },
    { attribute: 'marketplace.price', field: 'price', nestedPath: 'marketplace', type: 'numeric' }
  ]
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

const parentCount = { parent_doc_count: { reverse_nested: {} } }

describe('nested facet counts', () => {
  it('counts the parent documents of each nested facet value', () => {
    const { aggs } = transformRequest(
      { indexName: 'marketplace', params: { facets: ['*'] } },
      config,
      emptyActions
    ) as any

    expect(aggs).toEqual({
      'brand': { terms: { field: 'brand', size: 10 } },
      'marketplace.': {
        nested: { path: 'marketplace' },
        aggs: {
          // the most common values are the ones most documents have
          'marketplace.market': {
            terms: {
              field: 'marketplace.market.keyword',
              size: 10,
              order: { parent_doc_count: 'desc' }
            },
            aggs: parentCount
          },
          'marketplace.supplier': {
            terms: { field: 'marketplace.supplier.keyword', size: 10, order: { _key: 'asc' } },
            aggs: parentCount
          },
          'marketplace.price$_stats': { stats: { field: 'marketplace.price' } },
          'marketplace.price$_entries': {
            terms: { field: 'marketplace.price', size: 10, order: { parent_doc_count: 'desc' } },
            aggs: parentCount
          }
        }
      }
    })
  })

  it('leaves a custom facetQuery as it is', () => {
    const customAggregation = { terms: { field: 'marketplace.market.keyword', size: 3 } }
    const { aggs } = transformRequest(
      { indexName: 'marketplace', params: { facets: ['marketplace.market'] } },
      {
        ...config,
        facet_attributes: [
          {
            attribute: 'marketplace.market',
            field: 'market.keyword',
            nestedPath: 'marketplace',
            type: 'string',
            facetQuery: () => customAggregation,
            filterQuery: (field: string, value: string) => ({ term: { [field]: value } }),
            facetResponse: () => ({})
          }
        ]
      },
      emptyActions
    ) as any

    expect(aggs['marketplace.'].aggs['marketplace.market']).toEqual(customAggregation)
  })

  it('reports the parent document counts', () => {
    // a product with two offers in GB (Currys and John Lewis) is one GB product
    const response = {
      took: 1,
      hits: { total: { value: 12, relation: 'eq' }, hits: [] },
      aggregations: {
        'brand': { buckets: [{ key: 'Apple', doc_count: 4 }] },
        'marketplace.': {
          'doc_count': 36,
          'marketplace.market': {
            buckets: [
              { key: 'Worldwide', doc_count: 14, parent_doc_count: { doc_count: 11 } },
              { key: 'GB', doc_count: 11, parent_doc_count: { doc_count: 9 } }
            ]
          },
          'marketplace.supplier': {
            buckets: [{ key: 'Amazon', doc_count: 10, parent_doc_count: { doc_count: 10 } }]
          },
          'marketplace.price$_stats': { min: 89, max: 1099, avg: 480, sum: 17294 },
          'marketplace.price$_entries': {
            buckets: [{ key: 319, doc_count: 2, parent_doc_count: { doc_count: 1 } }]
          }
        }
      }
    }

    const result = transformResponse(
      response as any,
      { indexName: 'marketplace', params: { facets: ['*'] } },
      config,
      emptyActions
    ) as any

    expect(result.facets).toEqual({
      'brand': { Apple: 4 },
      'marketplace.market': { Worldwide: 11, GB: 9 },
      'marketplace.supplier': { Amazon: 10 },
      'marketplace.price': { 319: 1 }
    })
  })

  it('reports the parent document counts when searching a facet', () => {
    const result = transformFacetValuesResponse(
      {
        took: 1,
        aggregations: {
          'marketplace.': {
            'doc_count': 36,
            'marketplace.market': {
              buckets: [{ key: 'GB', doc_count: 11, parent_doc_count: { doc_count: 9 } }]
            }
          }
        }
      } as any,
      { indexName: 'marketplace', params: { facetName: 'marketplace.market', facetQuery: 'g' } }
    )

    expect(result.facetHits).toEqual([expect.objectContaining({ value: 'GB', count: 9 })])
  })
})
