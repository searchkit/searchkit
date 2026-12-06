/**
 * Connection to the demo Elasticsearch, for the site's API routes only.
 *
 * Import this from `pages/api/*` and never from a page component, so the API key stays out of
 * the browser bundle. Pages talk to the API routes with `Client({ url: '/api/...' })`.
 *
 * Set ES_API_KEY (a read-only key for the demo indices), and optionally ES_HOST, in the
 * environment: in the Vercel project settings, or in apps/web/.env.local for local development.
 */
export const DEMO_ES_HOST = 'https://132-145-25-191.sslip.io'

export const esConnection: { host: string; apiKey?: string } = {
  host: process.env.ES_HOST || DEMO_ES_HOST,
  apiKey: process.env.ES_API_KEY
}
