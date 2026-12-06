// The connection can be overridden with environment variables (used by the e2e tests
// to point at a local Elasticsearch). Without them the public demo cluster is used.
const DEMO_HOST = 'https://132-145-25-191.sslip.io'
const DEMO_API_KEY = 'Qmsxd1RhSUJXREpoNlVfZE1VUlo6Q2VqajlZQTNxN3JjdFFSX1VvX29Ydw=='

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
} else if (!process.env.ES_HOST) {
  // only the demo cluster needs the bundled api key; a custom ES_HOST may have no auth
  connection.apiKey = DEMO_API_KEY
}
