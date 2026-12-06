import Client from '@searchkit/api'
import { NextApiRequest, NextApiResponse } from 'next'
import { esConnection } from '../../lib/es-connection'

// Backs /geo-search-demo (index: us_parks)
const apiClient = Client({
  connection: esConnection,
  search_settings: {
    result_attributes: ['title', 'description'],
    search_attributes: [],
    facet_attributes: [{ attribute: 'states', field: 'states.keyword', type: 'string' }],
    geo_attribute: 'location'
  }
})

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const results = await apiClient.handleRequest(req.body)
  res.send(results)
}
