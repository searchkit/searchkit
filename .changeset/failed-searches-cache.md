---
'@searchkit/instantsearch-client': patch
---

Stop caching failed searches. After a network error, an error status or an aborted request, the same search returned the cached empty result instead of reaching the server again.
