---
'searchkit': patch
---

Nested facet counts now count documents, not nested objects. A product with two offers in the same market counted twice for that market, so a facet value's count could be higher than the number of results refining it returns. Each nested facet's terms aggregation now has a `reverse_nested` sub-aggregation, which is used for the counts and to pick the most common values. Custom `facetQuery` aggregations are unchanged.
