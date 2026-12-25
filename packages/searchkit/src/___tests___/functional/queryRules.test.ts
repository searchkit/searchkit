import Client from '../../'
import { DisjunctiveExampleRequest } from '../mocks/AlgoliaRequests'
import type { AlgoliaMultipleQueriesQuery } from '../../types'

import nock from 'nock'
import { HitsResponseWithFacetFilter } from '../mocks/ElasticsearchResponses'

describe('Integration tests for query rules', () => {
  const client = new Client({
    connection: {
      host: 'http://localhost:9200',
      apiKey: 'a2Rha1VJTUJMcGU4ajA3Tm9fZ0Y6MjAzX2pLbURTXy1hNm9SUGZGRlhJdw=='
    },
    search_settings: {
      highlight_attributes: ['title', 'actors'],
      search_attributes: ['title', 'actors', 'query'],
      result_attributes: ['title', 'actors', 'query'],
      facet_attributes: [
        'type',
        { field: 'actors.keyword', attribute: 'actors', type: 'string' },
        'rated'
      ],
      query_rules: [
        {
          id: '1',
          conditions: [
            [
              {
                context: 'query',
                match_type: 'exact',
                value: 'shawshank'
              }
            ]
          ],
          actions: [
            {
              action: 'PinnedResult',
              documentIds: ['1']
            },
            {
              action: 'RenderUserData',
              userData: '{"title":"Movies"}'
            },
            {
              action: 'RenderFacetsOrder',
              facetAttributesOrder: ['type', 'actors']
            }
          ]
        },
        {
          id: '2',
          conditions: [
            [
              {
                context: 'query',
                match_type: 'exact',
                value: 'movie'
              }
            ]
          ],
          actions: [
            {
              action: 'QueryRewrite',
              query: 'one'
            }
          ]
        },
        {
          id: '3',
          conditions: [
            [
              {
                context: 'query',
                match_type: 'exact',
                value: 'testQuery'
              }
            ]
          ],
          actions: [
            {
              action: 'QueryFilter',
              query: 'actors:Actor1 OR rated:[4 TO *]'
            }
          ]
        }
      ]
    }
  })

  it('call with one filter and query applied', async () => {
    nock('http://localhost:9200')
      .post('/_msearch', (requestBody: any) => {
        expect(requestBody).toMatchSnapshot('ES Request')
        return true
      })
      .reply(200, HitsResponseWithFacetFilter)

    const response = await client.handleInstantSearchRequests(
      DisjunctiveExampleRequest as AlgoliaMultipleQueriesQuery[]
    )

    expect(response).toMatchSnapshot()
  })

  it('query rewrite', async () => {
    nock('http://localhost:9200')
      .post('/_msearch', (requestBody: any) => {
        const x = JSON.parse(requestBody.split('\n')[1])
        expect(x.query.bool.must).toMatchInlineSnapshot(`
          {
            "function_score": {
              "functions": [],
              "query": {
                "bool": {
                  "should": [
                    {
                      "bool": {
                        "should": [
                          {
                            "multi_match": {
                              "fields": [
                                "title",
                                "actors",
                                "query",
                              ],
                              "fuzziness": "AUTO:4,8",
                              "query": "one",
                            },
                          },
                          {
                            "multi_match": {
                              "fields": [
                                "title",
                                "actors",
                                "query",
                              ],
                              "query": "one",
                              "type": "bool_prefix",
                            },
                          },
                        ],
                      },
                    },
                    {
                      "multi_match": {
                        "fields": [
                          "title",
                          "actors",
                          "query",
                        ],
                        "query": "one",
                        "type": "phrase",
                      },
                    },
                  ],
                },
              },
            },
          }
        `)
        return true
      })
      .reply(200, HitsResponseWithFacetFilter)

    await client.handleInstantSearchRequests(
      DisjunctiveExampleRequest.map((x) => {
        return {
          ...x,
          params: {
            ...x.params,
            query: 'movie'
          }
        }
      }) as AlgoliaMultipleQueriesQuery[]
    )
  })

  it('only sends a pinned query when a rule pins documents', async () => {
    const mustQueries: any[] = []
    nock('http://localhost:9200')
      .post('/_msearch', (requestBody: any) => {
        mustQueries.push(JSON.parse(requestBody.split('\n')[1]).query.bool.must)
        return true
      })
      .times(2)
      .reply(200, HitsResponseWithFacetFilter)

    // 'testQuery' matches the QueryFilter rule, 'shawshank' the PinnedResult rule
    for (const query of ['testQuery', 'shawshank']) {
      await client.handleInstantSearchRequests(
        DisjunctiveExampleRequest.map((x) => ({
          ...x,
          params: { ...x.params, query }
        })) as AlgoliaMultipleQueriesQuery[]
      )
    }

    const [filterRule, pinnedRule] = mustQueries
    expect(filterRule.function_score.query).toHaveProperty('bool')
    expect(filterRule.function_score.query).not.toHaveProperty('pinned')
    expect(pinnedRule.function_score.query.pinned.ids).toEqual(['1'])
  })

  it('Query Filters', async () => {
    nock('http://localhost:9200')
      .post('/_msearch', (requestBody: any) => {
        const x = JSON.parse(requestBody.split('\n')[1])
        expect(x.query.bool.filter).toMatchInlineSnapshot(`
          [
            {
              "bool": {
                "should": [
                  {
                    "term": {
                      "type": "movie",
                    },
                  },
                ],
              },
            },
            {
              "query_string": {
                "query": "actors.keyword:Actor1 OR rated:[4 TO *]",
              },
            },
          ]
        `)
        return true
      })
      .reply(200, HitsResponseWithFacetFilter)

    await client.handleInstantSearchRequests(
      DisjunctiveExampleRequest.map((x) => {
        return {
          ...x,
          params: {
            ...x.params,
            query: 'testQuery'
          }
        }
      }) as AlgoliaMultipleQueriesQuery[]
    )
  })
})
