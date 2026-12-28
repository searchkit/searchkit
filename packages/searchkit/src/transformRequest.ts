import {
  QueryDslQueryContainer,
  RankContainer,
  RrfRank
} from '@elastic/elasticsearch/lib/api/types'
import {
  ensureUniqueInnerHitsNames,
  transformBaseFilters,
  transformFacetFilters,
  transformGeoFilters,
  transformNumericFilters
} from './filters'
import { QueryRuleActions } from './queryRules'
import { getSorting } from './sorting'
import {
  FacetAttribute,
  FacetValueOrder,
  KnnSearchQuery,
  RequestOptions,
  SearchAttribute,
  SearchAttributeConfig,
  SearchSettingsConfig
} from './types'
import { AlgoliaMultipleQueriesQuery, ElasticsearchSearchRequest, QueryConfig } from './types'
import { createRegexQuery, deepMerge, getFacet, isNestedFacet, NESTED_PARENT_COUNT } from './utils'

const TermAggregation = (
  field: string,
  size: number,
  search: string,
  order?: FacetValueOrder,
  nested = false
) => {
  const searchInclude = search && search.length > 0 ? { include: createRegexQuery(search) } : {}
  // a nested facet counts (and so picks its most common values by) the parent documents
  const bucketOrder =
    order === 'alpha'
      ? { order: { _key: 'asc' as const } }
      : nested
      ? { order: { [NESTED_PARENT_COUNT]: 'desc' as const } }
      : {}
  return {
    terms: {
      field,
      size,
      ...bucketOrder,
      ...searchInclude
    },
    ...(nested && { aggs: { [NESTED_PARENT_COUNT]: { reverse_nested: {} } } })
  }
}

const getTermAggregation = (facet: FacetAttribute, size: number, search: string) => {
  let aggEntries = {}
  const order = typeof facet !== 'string' && 'order' in facet ? facet.order : undefined
  const nested = isNestedFacet(facet)
  const AggregationFn =
    typeof facet !== 'string' && 'facetQuery' in facet
      ? facet.facetQuery
      : (field: string, aggSize: number, aggSearch: string) =>
          TermAggregation(field, aggSize, aggSearch, order, nested)

  const getInnerAggs = (facetName: string, field: string): any => {
    if (typeof facet === 'string' || facet.type === 'string') {
      aggEntries = {
        [facetName]: AggregationFn(field, size, search)
      }
    } else if (facet.type === 'numeric') {
      aggEntries = {
        [facetName + '$_stats']: {
          stats: {
            field: field
          }
        },
        [facetName + '$_entries']: AggregationFn(field, size, search)
      }
    }
    return aggEntries
  }

  if (typeof facet === 'string') {
    return getInnerAggs(facet, facet)
  } else if (isNestedFacet(facet)) {
    return {
      [`${facet.nestedPath}.`]: {
        nested: {
          path: facet.nestedPath
        },
        aggs: getInnerAggs(facet.attribute, `${facet.nestedPath}.${facet.field}`)
      }
    }
  } else {
    return getInnerAggs(facet.attribute, facet.field)
  }
}

export const getAggs = (
  request: AlgoliaMultipleQueriesQuery,
  config: SearchSettingsConfig,
  queryRuleActions: QueryRuleActions
) => {
  const { params = {}, type } = request
  const { facets, maxValuesPerFacet, facetName, facetQuery = '' } = params
  const maxFacetSize = maxValuesPerFacet || 10
  const facetAttributes = config.facet_attributes || []

  if (facetName) {
    const facet = getFacet(facetAttributes, facetName)
    if (!facet) return null
    return getTermAggregation(facet, maxFacetSize, facetQuery)
  } else if (Array.isArray(facets)) {
    let facetAttibutes = config.facet_attributes || []

    if (queryRuleActions.facetAttributesOrder) {
      facetAttibutes = queryRuleActions.facetAttributesOrder
        .map((attribute) => {
          return getFacet(config.facet_attributes || [], attribute)
        })
        .filter((x): x is FacetAttribute => x !== null)
    }

    const facetAttributes: FacetAttribute[] =
      facets[0] === '*'
        ? facetAttibutes
        : facets
            .map((facetAttribute) => {
              return getFacet(config.facet_attributes || [], facetAttribute)
            })
            .filter((x): x is FacetAttribute => x !== null)

    return (
      facetAttributes.reduce((sum, facet) => {
        return deepMerge(sum, getTermAggregation(facet, maxFacetSize, ''))
      }, {}) || {}
    )
  } else if (typeof facets === 'string') {
    const field = getFacet(config.facet_attributes || [], facets)
    if (!field) return {}
    return getTermAggregation(field, maxFacetSize, '')
  }
}

function queryRulesWrapper(organicQuery: any, queryRuleActions: QueryRuleActions) {
  if (queryRuleActions.touched) {
    return {
      function_score: {
        query: {
          pinned: {
            ids: queryRuleActions.pinnedDocs,
            organic: organicQuery
          }
        },
        functions: queryRuleActions.boostFunctions
      }
    }
  }
  return organicQuery
}

function relevanceQuery(query: string, search_attributes: SearchAttribute[], fuzziness: string) {
  const getFieldsMap = (boostMultiplier: number) => {
    return search_attributes.map((attribute) => {
      return typeof attribute === 'string'
        ? attribute
        : `${attribute.nestedPath ? `${attribute.nestedPath}.` : ''}${attribute.field}^${
            (attribute.weight || 1) * boostMultiplier
          }`
    })
  }

  return {
    bool: {
      should: [
        {
          bool: {
            should: [
              {
                multi_match: {
                  query: query,
                  fields: getFieldsMap(1),
                  fuzziness: fuzziness
                }
              },
              {
                multi_match: {
                  query: query,
                  fields: getFieldsMap(0.5),
                  type: 'bool_prefix' as const
                }
              }
            ]
          }
        },
        {
          multi_match: {
            query: query,
            type: 'phrase' as const,
            fields: getFieldsMap(2)
          }
        }
      ]
    }
  }
}

type RootSearchAttribute = string | (SearchAttributeConfig & { nestedPath?: undefined })

export function RelevanceQueryMatch(
  query: string,
  search_attributes: RootSearchAttribute[],
  fuzziness?: string
): ReturnType<typeof relevanceQuery>
export function RelevanceQueryMatch(
  query: string,
  search_attributes: SearchAttribute[],
  fuzziness?: string
): QueryDslQueryContainer
export function RelevanceQueryMatch(
  query: string,
  search_attributes: SearchAttribute[],
  fuzziness: string = 'AUTO:4,8'
): QueryDslQueryContainer {
  const rootAttributes: SearchAttribute[] = []
  const nestedAttributes = new Map<string, SearchAttribute[]>()

  search_attributes.forEach((attribute) => {
    const path = typeof attribute === 'string' ? undefined : attribute.nestedPath
    if (path) {
      nestedAttributes.set(path, [...(nestedAttributes.get(path) || []), attribute])
    } else {
      rootAttributes.push(attribute)
    }
  })

  if (nestedAttributes.size === 0) return relevanceQuery(query, search_attributes, fuzziness)

  // a nested field only matches from a nested query on its path
  const clauses: QueryDslQueryContainer[] = Array.from(nestedAttributes, ([path, attributes]) => ({
    nested: {
      path,
      // the best nested object counts: an average would rank down documents that have many
      score_mode: 'max',
      query: relevanceQuery(query, attributes, fuzziness)
    }
  }))
  if (rootAttributes.length > 0) {
    clauses.unshift(relevanceQuery(query, rootAttributes, fuzziness))
  }

  return clauses.length === 1 ? clauses[0] : { bool: { should: clauses } }
}

const getQuery = (
  request: AlgoliaMultipleQueriesQuery,
  config: SearchSettingsConfig,
  queryRuleActions: QueryRuleActions,
  requestOptions?: RequestOptions
): { query?: QueryDslQueryContainer; knn?: KnnSearchQuery; rank?: RankContainer } => {
  const query = queryRuleActions.query

  const searchAttributes = config.search_attributes
  const queryConfig: QueryConfig = { ...config, request }
  const fuzziness = config.fuzziness ?? 'AUTO:4,8'

  const filters = [
    ...ensureUniqueInnerHitsNames([
      ...transformFacetFilters(request, config),
      ...transformNumericFilters(request, config)
    ]),
    ...transformBaseFilters(request, config),
    ...transformGeoFilters(request, config),
    ...(requestOptions?.getBaseFilters?.() || []),
    ...queryRuleActions.baseFilters
  ]

  let organicQuery =
    typeof query === 'string' && query !== ''
      ? requestOptions?.getQuery
        ? requestOptions.getQuery(query, searchAttributes, queryConfig)
        : RelevanceQueryMatch(query, searchAttributes, fuzziness)
      : {
          match_all: {}
        }

  const hasKnn = typeof requestOptions?.getKnnQuery === 'function'
  const hasNoQuery = requestOptions?.getQuery?.(query, searchAttributes, queryConfig) === false

  if (hasNoQuery || (hasKnn && query === '')) {
    organicQuery = {
      match_all: {}
    }
  }

  const queryDsl = {
    bool: {
      filter: filters,
      must: queryRuleActions.touched
        ? queryRulesWrapper(organicQuery, queryRuleActions)
        : organicQuery
    }
  }

  let knnQueryDsl: KnnSearchQuery | null = null

  if (hasKnn && query !== '') {
    knnQueryDsl = {
      filter: filters,
      ...(requestOptions?.getKnnQuery?.(query, searchAttributes, queryConfig) || {})
    } as KnnSearchQuery
  }

  if (query !== '' && hasNoQuery && hasKnn && knnQueryDsl) {
    return {
      knn: knnQueryDsl
    }
  }

  const size = getHitsPerPage(request)

  return {
    query: queryDsl,
    knn: knnQueryDsl ? knnQueryDsl : undefined,
    // in hybrid mode (knn + keyword query), is displaying results and query is not empty
    rank:
      hasKnn && !hasNoQuery && size > 0 && query !== '' ? { rrf: { window_size: size } } : undefined
  }
}

const getHitsPerPage = (request: AlgoliaMultipleQueriesQuery) => {
  const { params = {} } = request
  return params.hitsPerPage == null ? 20 : params.hitsPerPage
}

const getResultsSize = (request: AlgoliaMultipleQueriesQuery, config: SearchSettingsConfig) => {
  const { params = {} } = request
  const hitsPerPage = getHitsPerPage(request)

  return {
    size: hitsPerPage,
    from: (params.page || 0) * hitsPerPage
  }
}

export const getHitFields = (
  request: AlgoliaMultipleQueriesQuery,
  config: SearchSettingsConfig
) => {
  const { params = {} } = request
  const { attributesToRetrieve } = params
  // ignoring attributesToRetrieve for now

  const sourceFields = new Set([
    ...(config.result_attributes || []),
    ...(config.highlight_attributes || []),
    ...(config.geo_attribute ? [config.geo_attribute] : [])
  ])

  const runtimeFields = Object.keys(config.runtime_mappings || {})
  const fields = runtimeFields.reduce<string[]>((sum, field) => {
    if (config.result_attributes?.includes(field)) {
      return [field, ...sum]
    }
    return sum
  }, [])

  return {
    _source: {
      includes: Array.from(sourceFields)
    },
    ...(fields.length > 0 ? { fields } : {})
  }
}

export const getSnippetFieldLength = (attribute: string) => {
  const defaultMatch = {
    attribute,
    length: 100
  }
  if (!attribute.includes(':')) {
    return defaultMatch
  }
  const match = attribute.match(/(.+)\:(\d+)/)
  if (!match) return defaultMatch
  return {
    attribute: match[1],
    length: parseInt(match[2])
  }
}

export const getHighlightFields = (
  request: AlgoliaMultipleQueriesQuery,
  config: SearchSettingsConfig
) => {
  const { params = {} } = request
  const { attributesToHighlight } = params
  // ignoring attributesToHighlight for now

  const highlightFields =
    config.highlight_attributes?.reduce(
      (sum, field) => ({
        ...sum,
        [field]: {
          number_of_fragments: 0
        }
      }),
      {}
    ) || {}

  const snippetFields =
    config.snippet_attributes?.reduce(
      (sum, attribute) => ({
        ...sum,
        [getSnippetFieldLength(attribute).attribute]: {
          number_of_fragments: 5,
          fragment_size: getSnippetFieldLength(attribute).length
        }
      }),
      {}
    ) || {}

  if (Object.keys(highlightFields).length === 0 && Object.keys(snippetFields).length === 0) {
    return {}
  }

  return {
    highlight: {
      pre_tags: ['<em>'],
      post_tags: ['</em>'],
      fields: {
        ...highlightFields,
        ...snippetFields
      }
    }
  }
}

const getRuntimeMappings = (request: AlgoliaMultipleQueriesQuery, config: SearchSettingsConfig) => {
  if (!config.runtime_mappings) {
    return {}
  }

  return {
    runtime_mappings: config.runtime_mappings
  }
}

export function transformRequest(
  request: AlgoliaMultipleQueriesQuery,
  config: SearchSettingsConfig,
  queryRuleActions: QueryRuleActions,
  requestOptions?: RequestOptions
): ElasticsearchSearchRequest {
  const body: ElasticsearchSearchRequest = {
    aggs: getAggs(request, config, queryRuleActions),
    ...getQuery(request, config, queryRuleActions, requestOptions),
    ...getResultsSize(request, config),
    ...getHitFields(request, config),
    ...getHighlightFields(request, config),
    ...getSorting(request, config),
    ...getRuntimeMappings(request, config)
  }

  return body
}
