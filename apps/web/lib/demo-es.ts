/**
 * The public Searchkit demo Elasticsearch, for pages that call it straight from the browser.
 *
 * DEMO_PUBLIC_API_KEY is meant to be public: it is read-only and limited to the demo indices, and
 * the endpoint only exposes search (POST /_msearch and /movies/_search, with CORS for any origin).
 * It is a different key from ES_API_KEY, which the API routes use, so each can be rotated on its own.
 */
export const DEMO_ES_HOST = 'https://132-145-25-191.sslip.io'
export const DEMO_PUBLIC_API_KEY = 'Qmsxd1RhSUJXREpoNlVfZE1VUlo6Q2VqajlZQTNxN3JjdFFSX1VvX29Ydw=='

export const demoBrowserConnection = { host: DEMO_ES_HOST, apiKey: DEMO_PUBLIC_API_KEY }
