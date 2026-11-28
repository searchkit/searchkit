import { NextRequest, NextResponse } from 'next/server'
import API from '@searchkit/api'
import { connection } from '@/lib/connection'

// Search for the /marketplace page. Each product in the `marketplace` index is sold by several
// suppliers, stored as a nested `marketplace` field ({ supplier, market, price }), so the facets and
// sort options below filter or sort on the suppliers' offers. The index is not on the demo cluster:
// run it against an Elasticsearch seeded by `node e2e/seed.mjs` (see DEVELOPMENT.md).
// https://www.searchkit.co/docs/guides/facets/string-based-facets#defining-a-facet-attribute-for-a-nested-field
const apiClient = API(
  {
    connection,
    search_settings: {
      search_attributes: ['name'],
      result_attributes: ['name', 'brand', 'marketplace'],
      facet_attributes: [
        { attribute: 'brand', field: 'brand', type: 'string' },
        {
          attribute: 'marketplace.supplier',
          field: 'supplier.keyword',
          nestedPath: 'marketplace',
          type: 'string'
        },
        {
          attribute: 'marketplace.market',
          field: 'market.keyword',
          nestedPath: 'marketplace',
          type: 'string'
        },
        {
          attribute: 'marketplace.price',
          field: 'price',
          nestedPath: 'marketplace',
          type: 'numeric'
        }
      ],
      sorting: {
        // https://www.searchkit.co/docs/components/sort-by#nested-field-sorting
        _price_asc: { field: 'price', order: 'asc', nestedPath: 'marketplace', mode: 'min' },
        _price_desc: { field: 'price', order: 'desc', nestedPath: 'marketplace', mode: 'max' }
      }
    }
  },
  { debug: true }
)

export async function POST(req: NextRequest) {
  const data = await req.json()

  const results = await apiClient.handleRequest(data)
  return NextResponse.json(results)
}
