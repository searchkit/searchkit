# searchkit

## 4.19.3

### Patch Changes

- [#1488](https://github.com/searchkit/searchkit/pull/1488) [`a6a567e`](https://github.com/searchkit/searchkit/commit/a6a567ebb6b78b366f12ae7c1b47ab752d32fe9c) Thanks [@ofri-peretz](https://github.com/ofri-peretz)! - Facet search is now case insensitive for letters outside ASCII. Typing "Ülke" or "ÉCOLE" did not find the facet values "ülke" or "école", because only a-z were matched in both cases. The facet value regex now pairs every character that has a single-character upper and lower case form.

- [#1490](https://github.com/searchkit/searchkit/pull/1490) [`c5f5ce5`](https://github.com/searchkit/searchkit/commit/c5f5ce5a328bcea3764184a177d4d567f2af4879) Thanks [@bardrop](https://github.com/bardrop)! - `_geoloc` now reads a `geo_point` stored as an array in the right order. Elasticsearch reads an array as `[lon, lat]` (like GeoJSON), but the response used the first value as the latitude, so map markers for these documents had their latitude and longitude swapped.

- [#1494](https://github.com/searchkit/searchkit/pull/1494) [`230c097`](https://github.com/searchkit/searchkit/commit/230c09771e174a827e96727396154fef5859b9c4) Thanks [@Jade-GG](https://github.com/Jade-GG)! - Build facet values in linear time instead of quadratically, saving heaps of time when transforming responses with a lot of facets.

- [#1473](https://github.com/searchkit/searchkit/pull/1473) [`1871b9e`](https://github.com/searchkit/searchkit/commit/1871b9e8ffcf73d1729cbf2f483a4911f998f728) Thanks [@joemcelroy](https://github.com/joemcelroy)! - Nested facet counts now count documents, not nested objects. A product with two offers in the same market counted twice for that market, so a facet value's count could be higher than the number of results refining it returns. Each nested facet's terms aggregation now has a `reverse_nested` sub-aggregation, which is used for the counts and to pick the most common values. Custom `facetQuery` aggregations are unchanged.

## 4.19.2

### Patch Changes

- [#1484](https://github.com/searchkit/searchkit/pull/1484) [`97bd45e`](https://github.com/searchkit/searchkit/commit/97bd45ee69046bbc65cc3b16249402a0947bd5fd) Thanks [@ofri-peretz](https://github.com/ofri-peretz)! - Facet search no longer wraps every character in highlight tags when the facet query is empty.

## 4.19.1

### Patch Changes

- [#1471](https://github.com/searchkit/searchkit/pull/1471) [`3b022b1`](https://github.com/searchkit/searchkit/commit/3b022b1d17b9653122fba3f1adfdc8b48bdf083c) Thanks [@bardrop](https://github.com/bardrop)! - Give each nested filter its own `inner_hits` name. Refining two facets on the same nested path (or a nested facet and a nested numeric filter) made Elasticsearch fail with `[inner_hits] already contains an entry for key [path]`. The first clause keeps the default name (the path); the others are named `path_2`, `path_3`, ... ([#1376](https://github.com/searchkit/searchkit/issues/1376))

## 4.19.0

### Minor Changes

- [#1418](https://github.com/searchkit/searchkit/pull/1418) [`a1f029a`](https://github.com/searchkit/searchkit/commit/a1f029abf02742d38efedd9924d1c22171dc32b1) Thanks [@lukew-cogapp](https://github.com/lukew-cogapp)! - Add an `order` option to string facet attributes, so a facet's values can be
  ordered by term (`order: 'alpha'`) instead of by count.

### Patch Changes

- [#1461](https://github.com/searchkit/searchkit/pull/1461) [`4045594`](https://github.com/searchkit/searchkit/commit/4045594693f5bfde4b6449b52e8ffa0817bd2329) Thanks [@bardrop](https://github.com/bardrop)! - Facet search now matches the start of any word, whatever comes before it. The terms aggregation `include` only allowed plain ASCII-letter words before the match, so `Pedro` did not find `Mendoza, Pedro`, and `Hans` did not find `Müller, Hans`. Words after a comma, an apostrophe, a digit, a non-ASCII letter or a double space are now found too ([#1417](https://github.com/searchkit/searchkit/issues/1417))

- [#1463](https://github.com/searchkit/searchkit/pull/1463) [`05e533a`](https://github.com/searchkit/searchkit/commit/05e533a89d59126236603a35ce330c375be81d24) Thanks [@joemcelroy](https://github.com/joemcelroy)! - Remove the `deepmerge` dependency. Facet aggregations are now merged with a small internal helper that skips prototype-polluting keys, so searchkit no longer pulls in `deepmerge@4.3.1`, which security scanners flagged for GHSA-gcqx-w48m-w2h4 ([#1422](https://github.com/searchkit/searchkit/issues/1422))

## 4.18.1

### Patch Changes

- [#1455](https://github.com/searchkit/searchkit/pull/1455) [`2a92c23`](https://github.com/searchkit/searchkit/commit/2a92c23a55b36fbf3ae3c51c07cbd62d3537fb0a) Thanks [@trackoor](https://github.com/trackoor), [@bardrop](https://github.com/bardrop)! - Fix refining a facet value that starts with `-` returning no hits ([#1425](https://github.com/searchkit/searchkit/issues/1425), reported by @trackoor, with a fix proposed by @bardrop in [#1437](https://github.com/searchkit/searchkit/pull/1437)). InstantSearch escapes a leading `-` as `\-` in `facetFilters`; Searchkit now unescapes it before building the Elasticsearch filter clause.

- [#1452](https://github.com/searchkit/searchkit/pull/1452) [`c9810bc`](https://github.com/searchkit/searchkit/commit/c9810bc66428a47c1e0a6bc4238f297c0c901fe7) Thanks [@joemcelroy](https://github.com/joemcelroy)! - Fix TypeScript errors when `@elastic/elasticsearch` is not installed, or is a version whose package `exports` hide `lib/api/types` (e.g. the latest 8.x). Searchkit only uses the Elasticsearch client for types, so the types it uses are now included in its own declarations instead of being imported from `@elastic/elasticsearch`. Nothing extra needs to be installed, and Elasticsearch 8.x and 9.x clients both work alongside it.

## 4.18.0

### Minor Changes

- [#1448](https://github.com/searchkit/searchkit/pull/1448) [`35f0080`](https://github.com/searchkit/searchkit/commit/35f0080338ddc53b561c2dd42d37e3ea63ec8cdc) Thanks [@joemcelroy](https://github.com/joemcelroy)! - Searchkit's public types no longer import from `@algolia/client-search`, so TypeScript users no longer need it installed. `MultipleQueriesQuery` (and the deprecated `AlgoliaMultipleQueriesQuery` alias) are now defined by Searchkit and accept Algolia v4 requests, and a new `SearchParams` type is exported for the request params.

  `SearchParams` declares the parameters Searchkit reads; other Algolia parameters are still accepted but typed as `unknown`, so code that reads them from a request may need a cast.

## 4.17.0

### Minor Changes

- [#1411](https://github.com/searchkit/searchkit/pull/1411) [`08d73b0`](https://github.com/searchkit/searchkit/commit/08d73b01de41b8e35825acbe7b5e43f4c2f57276) Thanks [@indykoning](https://github.com/indykoning)! - `getQuery` and `getKnnQuery` now receive the InstantSearch request on `config.request` (typed as `QueryConfig`), so custom queries can vary per index, e.g. `config.request.indexName`

### Patch Changes

- [#1408](https://github.com/searchkit/searchkit/pull/1408) [`931ec71`](https://github.com/searchkit/searchkit/commit/931ec719246a2b9a77d706d5deb4dcf5a0a72614) Thanks [@Jade-GG](https://github.com/Jade-GG)! - Export `RelevanceQueryMatch` so the default relevance query can be reused inside a custom `getQuery`

- [#1409](https://github.com/searchkit/searchkit/pull/1409) [`36da972`](https://github.com/searchkit/searchkit/commit/36da9725d97aa36216cf3537f836bed56af2a55c) Thanks [@Jade-GG](https://github.com/Jade-GG)! - Fix the default highlight post tag to be a proper closing tag (`</ais-highlight-0000000000>`) instead of a self-closing tag

## 4.16.3

### Patch Changes

- [#1438](https://github.com/searchkit/searchkit/pull/1438) [`416fe1a`](https://github.com/searchkit/searchkit/commit/416fe1a157a460b3f63259a63de6bcad133f84dc) Thanks [@bardrop](https://github.com/bardrop)! - Escape facet search queries properly. Lucene regex operators (`& # @ ~ < > "`) are now escaped in the terms aggregation `include`, so queries like `R&B`, `C#` or `<tag>` find their values instead of matching nothing or failing with HTTP 400. Facet hit highlighting also treats the query as plain text, so `C++` or `Rock (` no longer throw (#1423, #1424)

## 4.16.2

### Patch Changes

- [#1419](https://github.com/searchkit/searchkit/pull/1419) [`5bd71f6`](https://github.com/searchkit/searchkit/commit/5bd71f6508038e64dc913f8183ecc0c1406322e6) Thanks [@ChrisJr404](https://github.com/ChrisJr404)! - Facet search is now case insensitive for uppercase input (e.g. `Hey`, `MARIO`). Previously only lowercase letters were expanded into case groups in the generated regex.

## 4.16.1

### Patch Changes

- fb58bb4b: Fix `numericFilters` throwing "Cannot read properties of undefined (reading 'path')" when a nested numeric filter follows a non-nested one (#1426)

## 4.16.0

### Minor Changes

- 9b14e004: fixed infinite loader error

## 4.15.0

### Minor Changes

- Nested sorting support

## 4.14.1

### Patch Changes

- fixed issue with build

## 4.14.0

### Minor Changes

- Updated filter splitter and error handling

## 4.13.3

### Patch Changes

- Support colons in facet values

## 4.13.2

### Patch Changes

- a7dc41b7: switch back to content-type application/json

## 4.13.1

### Patch Changes

- support highlighting for nested fields

## 4.13.0

### Minor Changes

- update the content type to ndjson

## 4.12.0

### Minor Changes

- 130e35b1: Add score and add facetResponse function to handle custom facets

## 4.11.2

### Patch Changes

- 11e682fc: Support for decimal numeric filters
- acd9100b: add withCredentials to network connection options

## 4.11.1

### Patch Changes

- 77133782: fix bug with object field highlighting

## 4.11.0

### Minor Changes

- a6218b4b: Runtime fields support

## 4.10.2

### Patch Changes

- 12fffdd8: Cloud id support

## 4.10.1

### Patch Changes

- fix issue where rank is provided when no query

## 4.10.0

### Minor Changes

- 5f05c01a: Do not send highlight options when not detected + use RRF when hybrid search detected

## 4.9.0

### Minor Changes

- e7e61f13: Added \_index attribute to hit

## 4.8.0

### Minor Changes

- 8a2b6ef5: include filters into the KNN search. If query is not present do not use KNN, specify a match_all query to bring back all results. If a filter is selected and no query, rely on query attribute still

## 4.7.2

### Patch Changes

- 3c122925: fix issue with singular facet

## 4.7.1

### Patch Changes

- support for more complex Highlight attribute names

## 4.7.0

### Minor Changes

- a9e75df8: Added 1st class support for KNN search

## 4.6.2

### Patch Changes

- 2af53203: Fix support for negative numbers

## 4.6.1

### Patch Changes

- f781023a: fix custom snippet length

## 4.6.0

### Minor Changes

- 66980d07: Custom snippet length support

## 4.5.0

### Minor Changes

- 6ef6705e: Support for filters to be used with analyzed fields
- 6ef6705e: Added support for custom facets and filter queries

## 4.4.3

### Patch Changes

- publish in case

## 4.4.2

### Patch Changes

- 3943ea60: Better error messaging for auth issues

## 4.4.1

### Patch Changes

- 36af10f5: Fix issue with using auth on the browser

## 4.4.0

### Minor Changes

- c1325587: Update ESM package exports

## 4.3.0

### Minor Changes

- Connection Basic auth support + errors in console

## 4.2.1

### Patch Changes

- 80328bee: Add better error handling when elasticsearch has an exception

## 4.2.0

### Minor Changes

- 4221160a: nested filter support for inner_hits + better grouping of range filters
- 933926dd: Expanded support for geolocation field types

## 4.1.0

### Minor Changes

- 031f790f: Geo Filtering capability

## 4.0.4

### Patch Changes

- 3484bd44: Fix nested facet query

## 4.0.3

### Patch Changes

- Security dependency updates

## 4.0.2

### Patch Changes

- 303d245a: Fix highlighting when field isn't present in source

## 4.0.1

### Patch Changes

- Fix umd publishing
