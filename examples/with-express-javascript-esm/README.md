### Searchkit Express

Example of using Searchkit with Express.js to proxy frontend search requests to Elasticsearch.

This uses ESM modules and is compatible with Node.js 14+.

### Setup

1. Install dependencies

```
npm install
```

2. Update the Searchkit configuration in `index.js` with the `connection` and `search_settings` for your search experience. The connection reads `ES_HOST` (defaults to the Searchkit demo Elasticsearch) and `ES_API_KEY` (a read-only API key) from the environment, for example `ES_API_KEY=<your-key> npm start`.

3. Start server. This will start the server on port 3001.

```
npm start
```

4. Update the `url` in `@searchkit/instantsearch-client` configuration to point to the server

```
const searchClient = SearchkitInstantSearchClient({
  url: "http://localhost:3001/api/search"
})
```
