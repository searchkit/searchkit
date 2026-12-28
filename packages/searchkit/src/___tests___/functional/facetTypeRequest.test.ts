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
})
