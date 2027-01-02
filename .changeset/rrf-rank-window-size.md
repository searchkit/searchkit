---
'searchkit': patch
---

Fix hybrid search failing on Elasticsearch 8.15+ by sending `rank_window_size` instead of the removed `window_size` field in the RRF rank configuration.
