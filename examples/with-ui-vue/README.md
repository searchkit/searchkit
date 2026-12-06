# Vue Searchkit Example

to download the project and try out, run:

```bash
curl https://codeload.github.com/searchkit/searchkit/tar.gz/main | \
tar -xz --strip=2 searchkit-main/examples/with-ui-vue
```

## Play on Codesandbox

https://codesandbox.io/s/github/searchkit/searchkit/tree/main/examples/with-ui-vue

## Install & Run

```bash
yarn
yarn dev
```

## Elasticsearch connection

The example connects to Elasticsearch straight from the browser. Set `VITE_ES_HOST` (defaults to the Searchkit demo Elasticsearch) and `VITE_ES_API_KEY` in a `.env.local` file. The key is visible to anyone using the page, so only use a read-only API key scoped to your search indices, or put a proxy in front of Elasticsearch (see the express examples).
