import FrontendClient from '../src/index'
import nock from 'nock'
import { HitsResponseWithFacetFilter } from '../../searchkit/src/___tests___/mocks/ElasticsearchResponses'
import 'cross-fetch/polyfill'

const requests = [{ indexName: 'imdb', params: { query: 'shawshank' } }]
const results = { results: [{ hits: [], nbHits: 3 }] }

const nbHits = async (search: Promise<any>) => (await search).results[0].nbHits

describe('failed searches', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  afterEach(() => {
    jest.restoreAllMocks()
    nock.cleanAll()
  })

  it('sends the request again after Searchkit threw', async () => {
    const handleInstantSearchRequests = jest
      .fn()
      .mockRejectedValueOnce(new Error('aborted'))
      .mockResolvedValue(results)
    const client = FrontendClient({ handleInstantSearchRequests } as any)

    expect(await nbHits(client.search(requests))).toBe(0)
    expect(await client.search(requests)).toEqual(results)
    expect(await client.search(requests)).toEqual(results)
    // the successful response is still cached
    expect(handleInstantSearchRequests).toHaveBeenCalledTimes(2)
  })

  it('sends the request again after an API error status', async () => {
    const client = FrontendClient({ url: 'http://localhost:3000/api/search' })
    nock('http://localhost:3000').post('/api/search').reply(503)
    nock('http://localhost:3000').post('/api/search').reply(200, HitsResponseWithFacetFilter)

    expect(await nbHits(client.search(requests))).toBe(0)
    expect(await client.search(requests)).toEqual(HitsResponseWithFacetFilter)
  })

  it('sends the request again after a network error', async () => {
    const client = FrontendClient({ url: 'http://localhost:3000/api/search' })
    nock('http://localhost:3000').post('/api/search').replyWithError('network down')
    nock('http://localhost:3000').post('/api/search').reply(200, HitsResponseWithFacetFilter)

    expect(await nbHits(client.search(requests))).toBe(0)
    expect(await client.search(requests)).toEqual(HitsResponseWithFacetFilter)
  })
})
