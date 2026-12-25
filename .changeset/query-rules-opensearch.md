---
'searchkit': patch
---

Query rules now work with OpenSearch. Any rule that matched wrapped the query in a `pinned` query, even when no documents were pinned, and OpenSearch rejects the search with `unknown query [pinned]`. The `pinned` query is now only sent when a `PinnedResult` action is part of the matching rules. Pinning results still requires Elasticsearch.
