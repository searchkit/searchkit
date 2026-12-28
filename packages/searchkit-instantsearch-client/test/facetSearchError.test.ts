import FrontendClient from '../src/index'

describe('failed facet value search of InstantSearch 5', () => {
  it('returns an empty list of facet values', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    const client = FrontendClient({
      handleInstantSearchRequests: jest.fn().mockRejectedValue(new Error('down'))
    } as any)

    const { results } = await client.search([
      { indexName: 'imdb', type: 'facet', facet: 'type', params: { facetQuery: 'mo' } },
      { indexName: 'imdb', params: { query: 'mo' } }
    ] as any)

    // InstantSearch reads `facetHits` without checking that it is there
    expect(results[0]).toHaveProperty('facetHits', [])
    expect(results[1]).not.toHaveProperty('facetHits')
    jest.restoreAllMocks()
  })
})
