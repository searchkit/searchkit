---
'searchkit': patch
---

Return `true` and `false` as the values of a boolean facet, instead of `1` and `0`. Selecting one of those values made Elasticsearch reject the search, and `ToggleRefinement` had no count for its value.
