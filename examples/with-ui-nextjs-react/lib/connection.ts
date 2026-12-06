// The connection comes from environment variables (the e2e tests point ES_HOST at a local
// Elasticsearch). Without ES_HOST the public Searchkit demo Elasticsearch is used, which needs a
// read-only ES_API_KEY.
const DEMO_HOST = 'https://132-145-25-191.sslip.io'

const host = process.env.ES_HOST || DEMO_HOST

export const connection: {
  host: string
  apiKey?: string
  auth?: { username: string; password: string }
} = { host }

if (process.env.ES_API_KEY) {
  connection.apiKey = process.env.ES_API_KEY
} else if (process.env.ES_USERNAME && process.env.ES_PASSWORD) {
  connection.auth = { username: process.env.ES_USERNAME, password: process.env.ES_PASSWORD }
}
