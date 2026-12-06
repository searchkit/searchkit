import Client from '@searchkit/api'
import { NextApiRequest, NextApiResponse } from 'next'
import { esConnection } from '../../lib/es-connection'

// Backs /camping-sites-demo (index: search-camping-sites)
const apiClient = Client({
  connection: esConnection,
  search_settings: {
    highlight_attributes: ['name'],
    search_attributes: ['name'],
    result_attributes: ['name'],
    facet_attributes: [
      { field: 'price', attribute: 'price', type: 'numeric', nestedPath: 'availabilities' },
      { field: 'region.keyword', attribute: 'region', type: 'string' },
      { field: 'categories_lvl1.keyword', attribute: 'categories_lvl1', type: 'string' },
      { field: 'categories_lvl2.keyword', attribute: 'categories_lvl2', type: 'string' }
    ],
    filter_attributes: [
      {
        field: 'start',
        attribute: 'availabilities.start',
        type: 'date',
        nestedPath: 'availabilities'
      },
      { field: 'end', attribute: 'availabilities.end', type: 'date', nestedPath: 'availabilities' }
    ],
    geo_attribute: 'location'
  }
})

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const results = await apiClient.handleRequest(req.body)
  res.send(results)
}
