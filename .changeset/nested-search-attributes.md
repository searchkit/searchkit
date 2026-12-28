---
'searchkit': minor
---

Support nested fields in `search_attributes`: `{ field: 'supplier', nestedPath: 'marketplace' }` searches `marketplace.supplier` with a `nested` query. Queries without a `nestedPath` are unchanged ([#1209](https://github.com/searchkit/searchkit/issues/1209))
