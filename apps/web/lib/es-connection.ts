import { DEMO_ES_HOST, DEMO_PUBLIC_API_KEY } from './demo-es'

/**
 * Connection to the demo Elasticsearch, for the site's API routes only.
 *
 * Import this from `pages/api/*` and never from a page component. In production ES_API_KEY (set in
 * the Vercel project) is a private read-only key, separate from the public browser key. Without it,
 * e.g. in local development, the public demo key is used.
 */
export const esConnection: { host: string; apiKey?: string } = {
  host: process.env.ES_HOST || DEMO_ES_HOST,
  apiKey: process.env.ES_API_KEY || (process.env.ES_HOST ? undefined : DEMO_PUBLIC_API_KEY)
}
