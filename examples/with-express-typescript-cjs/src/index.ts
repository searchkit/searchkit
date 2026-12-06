import express, { Application, Request, Response } from 'express'
import Client, { SearchkitConfig } from '@searchkit/api'
import 'isomorphic-unfetch'

const app: Application = express()

const config: SearchkitConfig = {
  connection: {
    host: 'https://132-145-25-191.sslip.io',
    // if you're using Elastic cloud
    // cloud_id: "<cloud-id-found-on-deployment-page>",
    // if you are authenticating with api key
    // https://www.searchkit.co/docs/guides/setup-elasticsearch#connecting-with-api-key
    apiKey: 'Qmsxd1RhSUJXREpoNlVfZE1VUlo6Q2VqajlZQTNxN3JjdFFSX1VvX29Ydw=='
    // if you are authenticating with username/password
    // https://www.searchkit.co/docs/guides/setup-elasticsearch#connecting-with-usernamepassword
    //auth: {
    //  username: "elastic",
    //  password: "changeme"
    //},
  },
  search_settings: {
    highlight_attributes: ['title'],
    search_attributes: [{ field: 'title', weight: 3 }, 'actors', 'plot'],
    result_attributes: ['title', 'actors', 'poster', 'plot'],
    facet_attributes: [
      'type',
      { attribute: 'actors', field: 'actors.keyword', type: 'string' },
      'rated',
      { attribute: 'imdbrating', type: 'numeric', field: 'imdbrating' },
      { attribute: 'metascore', type: 'numeric', field: 'metascore' }
    ],
    sorting: {
      default: {
        field: '_score',
        order: 'desc'
      },
      _rated_desc: {
        field: 'rated',
        order: 'desc'
      }
    },
    snippet_attributes: ['plot'],
    query_rules: []
  }
}

const apiClient = Client(config)

app.use(express.json())

app.post('/api/search', async function (req: Request, res: Response) {
  const response = await apiClient.handleRequest(req.body)
  res.send(response)
})

app.listen(3002, () => {
  console.log('Server running on port 3002')
})
