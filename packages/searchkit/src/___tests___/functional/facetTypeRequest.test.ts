import Client from '../../index'
import type { MultipleQueriesQuery, SearchRequest } from '../../index'

const createClient = () => {
  const msearch = jest.fn(async (requests: SearchRequest[]) =>
    requests.map(() => ({
      took: 1,
      timed_out: false,
      _shards: { total: 1, successful: 1, skipped: 0, failed: 0 },
      hits: { total: { value: 3, relation: 'eq' }, max_score: null, hits: [] },
      aggregations: { type: { buckets: [{ key: 'movie', doc_count: 3 }] } }
    }))
  )
  const client = new Client({
    connection: { msearch } as any,
    search_settings: {
      search_attributes: ['title'],
      result_attributes: ['title'],
      facet_attributes: [{ attribute: 'type', field: 'type.keyword', type: 'string' }]
    }
  })
  return { client, msearch }
}

const params = { facetQuery: 'mo', facets: ['type'], maxFacetHits: 10, hitsPerPage: 24, query: '' }

// InstantSearch 4 sends the facet in `params.facetName`
const facetNameRequest: MultipleQueriesQuery[] = [
  { indexName: 'imdb', params: { ...params, hitsPerPage: 0, facetName: 'type' } }
]

// InstantSearch 5 sends a `type: 'facet'` request through `client.search`
const facetTypeRequest: MultipleQueriesQuery[] = [
  { indexName: 'imdb', type: 'facet', facet: 'type', params }
]

describe('facet value search sent as a `type: "facet"` request', () => {
  it('returns the matching facet values', async () => {
    const { client } = createClient()
    const { results } = await client.handleInstantSearchRequests(facetTypeRequest)

    expect((results[0] as any).facetHits).toEqual([
      expect.objectContaining({ value: 'movie', count: 3 })
    ])
  })

  it('sends the same Elasticsearch query as a `facetName` request', async () => {
    const v4 = createClient()
    const v5 = createClient()
    await v4.client.handleInstantSearchRequests(facetNameRequest)
    await v5.client.handleInstantSearchRequests(facetTypeRequest)

    expect(v5.msearch.mock.calls[0][0][0].body).toEqual(v4.msearch.mock.calls[0][0][0].body)
  })

  it('leaves the other requests of the batch untouched', async () => {
    const { client } = createClient()
    const { results } = await client.handleInstantSearchRequests([
      { indexName: 'imdb', type: 'default', params: { query: '', facets: ['type'] } },
      ...facetTypeRequest
    ])

    expect(results[0]).toHaveProperty('nbHits', 3)
    expect(results[1]).toHaveProperty('facetHits')
  })

  it('returns up to `maxFacetHits` values', async () => {
    const { client, msearch } = createClient()
    const size = async (extra: Record<string, number | undefined>) => {
      msearch.mockClear()
      await client.handleInstantSearchRequests([
        { ...facetTypeRequest[0], params: { ...params, ...extra } }
      ])
      return (msearch.mock.calls[0][0][0].body as any).aggs.type.terms.size
    }

    expect(await size({ maxFacetHits: 40 })).toBe(40)
    expect(await size({ maxFacetHits: 5, maxValuesPerFacet: 100 })).toBe(5)
    expect(await size({ maxFacetHits: undefined, maxValuesPerFacet: 100 })).toBe(100)
    expect(await size({ maxFacetHits: undefined })).toBe(10)
  })

  it('returns no value for a facet that is not configured, and keeps the other results', async () => {
    const { client, msearch } = createClient()
    msearch.mockImplementation(
      async (requests) =>
        requests.map(({ body }: any) => ({
          took: 1,
          hits: { total: { value: 3, relation: 'eq' }, max_score: null, hits: [] },
          ...(body.aggs && {
            aggregations: { type: { buckets: [{ key: 'movie', doc_count: 3 }] } }
          })
        })) as any
    )
    const { results } = await client.handleInstantSearchRequests([
      { indexName: 'imdb', params: { query: '', facets: ['type'] } },
      { indexName: 'imdb', type: 'facet', facet: 'unknown', params }
    ])

    expect(results[0]).toHaveProperty('nbHits', 3)
    expect((results[1] as any).facetHits).toEqual([])
  })

  it.each([
    ['numeric', 'price', undefined, (aggs: any): any => aggs],
    [
      'nested numeric',
      'price',
      'offers',
      (aggs: any): any => ({ 'offers.': { doc_count: 5, ...aggs } })
    ],
    [
      'nested `doc_count` numeric',
      'doc_count',
      'offers',
      (aggs: any): any => ({ 'offers.': { doc_count: 5, ...aggs } })
    ]
  ])('returns the values of a %s facet', async (_, attribute, nestedPath, wrap) => {
    const aggregations = wrap({
      [`${attribute}$_stats`]: { count: 5, min: 10, max: 20, avg: 14, sum: 70 },
      [`${attribute}$_entries`]: { buckets: [{ key: 10, doc_count: 3 }] }
    })
    const msearch = jest.fn(async () => [{ took: 1, hits: { hits: [] }, aggregations }])
    const client = new Client({
      connection: { msearch } as any,
      search_settings: {
        search_attributes: ['title'],
        result_attributes: ['title'],
        facet_attributes: [{ attribute, field: 'price', type: 'numeric', nestedPath }]
      }
    })
    const { results } = await client.handleInstantSearchRequests([
      { indexName: 'imdb', type: 'facet', facet: attribute, params: { facetQuery: '' } }
    ])

    expect((results[0] as any).facetHits).toEqual([{ value: '10', highlighted: '10', count: 3 }])
  })

  it('fails when Elasticsearch refused the facet search', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    const { client, msearch } = createClient()
    msearch.mockResolvedValue([{ status: 403, error: { type: 'security_exception' } }] as any)

    await expect(client.handleInstantSearchRequests(facetTypeRequest)).rejects.toThrow()
    jest.restoreAllMocks()
  })
})
