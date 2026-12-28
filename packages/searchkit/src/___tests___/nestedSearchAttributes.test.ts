import { RelevanceQueryMatch } from '../transformRequest'
import type { SearchAttribute } from '../types'

const supplier: SearchAttribute = { field: 'supplier', nestedPath: 'marketplace', weight: 2 }
const market: SearchAttribute = { field: 'market', nestedPath: 'marketplace' }

const nested = (path: string, query: any) => ({ nested: { path, score_mode: 'max', query } })

describe('nested search attributes', () => {
  it('searches the nested fields in a nested query, next to the other fields', () => {
    expect(RelevanceQueryMatch('sony', ['name', supplier, market])).toEqual({
      bool: {
        should: [
          RelevanceQueryMatch('sony', ['name']),
          nested('marketplace', {
            bool: {
              should: [
                {
                  bool: {
                    should: [
                      {
                        multi_match: {
                          query: 'sony',
                          fields: ['marketplace.supplier^2', 'marketplace.market^1'],
                          fuzziness: 'AUTO:4,8'
                        }
                      },
                      {
                        multi_match: {
                          query: 'sony',
                          fields: ['marketplace.supplier^1', 'marketplace.market^0.5'],
                          type: 'bool_prefix'
                        }
                      }
                    ]
                  }
                },
                {
                  multi_match: {
                    query: 'sony',
                    type: 'phrase',
                    fields: ['marketplace.supplier^4', 'marketplace.market^2']
                  }
                }
              ]
            }
          })
        ]
      }
    })
  })

  it('sends one nested query per path', () => {
    const query: any = RelevanceQueryMatch('sony', [
      'name',
      supplier,
      { field: 'sku', nestedPath: 'variants' },
      market
    ])
    expect(query.bool.should.slice(1).map((clause: any) => clause.nested.path)).toEqual([
      'marketplace',
      'variants'
    ])
  })

  it('sends only the nested query when every search attribute is nested', () => {
    expect(RelevanceQueryMatch('sony', [supplier])).toEqual({
      nested: expect.objectContaining({ path: 'marketplace' })
    })
  })

  it('passes the fuzziness on to the nested query', () => {
    const query = RelevanceQueryMatch('sony', ['name', supplier], '0')
    expect(JSON.stringify(query).match(/"fuzziness":"0"/g)).toHaveLength(2)
  })
})
