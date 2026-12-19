import { MatchFilter, TermFilter } from './filterUtils'
import type {
  AlgoliaMultipleQueriesQuery,
  FacetAttribute,
  SearchSettingsConfig,
  ElasticsearchQuery,
  FilterAttribute,
  FacetFieldConfig
} from './types'
import { getFacet, getFacetAttribute, isNestedFacet } from './utils'

export const transformNumericFilters = (
  request: AlgoliaMultipleQueriesQuery,
  config: SearchSettingsConfig
): ElasticsearchQuery[] => {
  const { params = {} } = request
  const { numericFilters } = params

  if (!Array.isArray(numericFilters)) {
    return []
  }

  return numericFilters.reduce((sum, filter: string) => {
    let match,
      field,
      operator,
      value,
      maxValue = ''
    let groups = filter.match(
      /([\w\.\_\-]+)\s*(\=|\!\=|\>|\>\=|\<|\<\=)\s*(-?(?:\d+(?:\.\d*)?|\.\d+))/
    )

    if (groups) {
      ;[match, field, operator, value] = groups
    } else {
      // Alternative syntax: 'attribute:lower_value TO higher_value'
      groups = filter.match(
        /([\w\.\_\-]+):\s*(-?(?:\d+(?:\.\d*)?|\.\d+))\s*([Tt][Oo])\s*(-?(?:\d+(?:\.\d*)?|\.\d+))/
      )

      if (!groups) {
        throw new Error(
          `Numeric filter "${filter}" could not be parsed. It should either be in the format "attributeName operator operand" or "attributeName: lowerBound TO upperBound"`
        )
      }

      ;[match, field, value, operator, maxValue] = groups
    }

    const facetFilterMap = getFacetFilterMap(
      config.facet_attributes || [],
      config.filter_attributes || []
    )
    const facetFilterConfig = facetFilterMap[field]

    const getFilter = (field: string, operator: string, value: string) => {
      if (operator === '=') {
        return {
          term: {
            [field]: value
          }
        }
      } else if (operator === '!=') {
        return {
          bool: {
            must_not: {
              term: {
                [field]: value
              }
            }
          }
        }
      } else if (operator === '>') {
        return {
          range: {
            [field]: {
              gt: value
            }
          }
        }
      } else if (operator === '>=') {
        return {
          range: {
            [field]: {
              gte: value
            }
          }
        }
      } else if (operator === '<') {
        return {
          range: {
            [field]: {
              lt: value
            }
          }
        }
      } else if (operator === '<=') {
        return {
          range: {
            [field]: {
              lte: value
            }
          }
        }
      } else if (operator.toUpperCase() === 'TO') {
        return {
          range: {
            [field]: {
              gte: value,
              lte: maxValue
            }
          }
        }
      }
    }

    const esFilter = []

    if (facetFilterConfig.nestedPath) {
      const nestedPathPresent = sum.find((filter: any) => {
        return filter.nested && filter.nested.path === facetFilterConfig.nestedPath
      })

      if (nestedPathPresent) {
        nestedPathPresent.nested.query.bool.filter.push(
          getFilter(facetFilterConfig.nestedPath + '.' + facetFilterConfig.field, operator, value)
        )
      } else {
        esFilter.push({
          nested: {
            path: facetFilterConfig.nestedPath,
            inner_hits: {},
            query: {
              bool: {
                filter: [
                  getFilter(
                    facetFilterConfig.nestedPath + '.' + facetFilterConfig.field,
                    operator,
                    value
                  )
                ]
              }
            }
          }
        })
      }
    } else {
      esFilter.push(getFilter(facetFilterConfig.field, operator, value))
    }

    return [...sum, ...esFilter]
  }, [])
}

/**
 * InstantSearch (via algoliasearch-helper's `escapeFacetValue`) escapes a leading
 * `-` in a facet value as `\-` so it is not read as a facet exclusion. Reverse
 * that so the original value reaches the Elasticsearch filter clause and query rules.
 */
const unescapeFacetValue = (value: string) => value.replace(/^\\-/, '-')

/** Splits an InstantSearch `facetFilters` entry (`attribute:value`) into its parts. */
export const parseFacetFilter = (filter: string): [string, string] => {
  const [facet, value] = filter.split(/:(.*)/)
  return [facet, value && unescapeFacetValue(value)]
}

const getFacetFilterMap = (facets: FacetAttribute[], filters: FilterAttribute[]) => {
  return [...filters, ...facets].reduce<Record<string, FacetFieldConfig | FilterAttribute>>(
    (sum, filter) => {
      let f: FacetFieldConfig | FilterAttribute =
        typeof filter === 'string' ? { attribute: filter, field: filter, type: 'string' } : filter

      return {
        ...sum,
        [f.attribute]: f
      }
    },
    {}
  )
}

export const transformFacetFilters = (
  request: AlgoliaMultipleQueriesQuery,
  config: SearchSettingsConfig
): ElasticsearchQuery[] => {
  const { params = {} } = request
  const { facetFilters } = params

  if (!Array.isArray(facetFilters)) {
    return []
  }

  const facetFilterMap = getFacetFilterMap(
    config.facet_attributes || [],
    config.filter_attributes || []
  )

  return facetFilters.reduce((sum, filter) => {
    if (Array.isArray(filter)) {
      return [
        ...sum,
        {
          bool: {
            should: filter.reduce((sum, filter) => {
              const [facet, value] = parseFacetFilter(filter)
              const facetFilterConfig = facetFilterMap[facet]
              if (!facetFilterConfig)
                throw new Error(
                  `Facet "${facet}" not found in configuration. Add configuration to either facet_attributes or filter_attributes.`
                )
              const field = facetFilterConfig.field
              const filterClauseFn =
                'filterQuery' in facetFilterConfig && facetFilterConfig.filterQuery
                  ? facetFilterConfig.filterQuery
                  : TermFilter

              if (isNestedFacet(facetFilterConfig)) {
                // detect if there is a nested filter in sum
                // if one doesn't exist, add one
                // if one does exist, add to it
                const nestedFilter = sum.find((filter: any) => {
                  return filter.nested && filter.nested.path === facetFilterConfig.nestedPath
                })

                if (nestedFilter) {
                  nestedFilter.nested.query.bool.should.push(
                    filterClauseFn(
                      `${facetFilterConfig.nestedPath}.${facetFilterConfig.field}`,
                      value
                    )
                  )
                  return sum
                } else {
                  return [
                    ...sum,
                    {
                      nested: {
                        inner_hits: {},
                        path: facetFilterConfig.nestedPath,
                        query: {
                          bool: {
                            should: [
                              filterClauseFn(
                                `${facetFilterConfig.nestedPath}.${facetFilterConfig.field}`,
                                value
                              )
                            ]
                          }
                        }
                      }
                    }
                  ]
                }
              }
              return [...sum, filterClauseFn(field, value)]
            }, [])
          }
        }
      ]
    } else if (typeof filter === 'string') {
      const [facet, value] = parseFacetFilter(filter)

      const facetFilterConfig = facetFilterMap[facet]
      if (!facetFilterConfig)
        throw new Error(
          `Facet "${facet}" not found in configuration. Add configuration to either facet_attributes or filter_attributes.`
        )

      const filterClauseFn =
        'filterQuery' in facetFilterConfig && facetFilterConfig.filterQuery
          ? facetFilterConfig.filterQuery
          : TermFilter

      if (isNestedFacet(facetFilterConfig) && facetFilterConfig.nestedPath) {
        // detect if there is a nested filter in sum
        // if one doesn't exist, add one
        // if one does exist, add to it
        const nestedFilter = sum.find((filter: any) => {
          return filter.nested && filter.nested.path === facetFilterConfig.nestedPath + '.'
        })

        if (nestedFilter) {
          nestedFilter.nested.query.bool.should.push(
            filterClauseFn(`${facetFilterConfig.nestedPath}.${facetFilterConfig.field}`, value)
          )
          return sum
        } else {
          return [
            ...sum,
            {
              nested: {
                inner_hits: {},
                path: facetFilterConfig.nestedPath,
                query: {
                  bool: {
                    should: [
                      filterClauseFn(
                        `${facetFilterConfig.nestedPath}.${facetFilterConfig.field}`,
                        value
                      )
                    ]
                  }
                }
              }
            }
          ]
        }
      }
      return [...sum, filterClauseFn(facetFilterConfig.field, value)]
    }
  }, [])
}

/**
 * Elasticsearch names an inner_hits after its nested path when no name is set, and
 * rejects a query where two inner_hits share a name. Two nested filters on the same
 * path (two facets of one nested object, or a facet and a numeric filter) would
 * both be called `path`. Keep the first name and call the others `path_2`, `path_3`...
 */
export const ensureUniqueInnerHitsNames = (filters: ElasticsearchQuery[]) => {
  const innerHits: any[] = []

  const collect = (filter: any) => {
    if (filter?.nested?.inner_hits) innerHits.push(filter.nested)
    if (Array.isArray(filter?.bool?.should)) filter.bool.should.forEach(collect)
  }
  filters.forEach(collect)

  const nameOf = (nested: any) => nested.inner_hits.name ?? nested.path
  // a path can itself look like `path_2`, so never give out a name that is already used
  const used = new Set<string>(innerHits.map(nameOf))
  const seen = new Set<string>()

  innerHits.forEach((nested) => {
    const name = nameOf(nested)
    if (!seen.has(name)) {
      seen.add(name)
      return
    }
    let n = 2
    while (used.has(`${name}_${n}`)) n++
    used.add(`${name}_${n}`)
    nested.inner_hits = { ...nested.inner_hits, name: `${name}_${n}` }
  })

  return filters
}

// Elasticsearch reads quoted values ("Star Wars: A New Hope") and ranges
// ([2015-01-01T10:00:00 TO *]) as plain text, so a ":" inside them is not an attribute.
// Returns the start and end index of each one. Returns undefined when the query has
// syntax that this simple scan can't follow the same way as Elasticsearch: escapes,
// regular expressions (/.../), a quote inside a range, or a quote or range that is not
// closed. Then every name followed by ":" is checked as an attribute.
const findQuotedValuesAndRanges = (queryString: string): Array<[number, number]> | undefined => {
  if (queryString.includes('\\')) return undefined

  const parts: Array<[number, number]> = []
  for (let start = 0; start < queryString.length; start++) {
    const char = queryString[start]
    if (char === '/') return undefined
    if (char !== '"' && char !== '[' && char !== '{') continue

    let end = start + 1
    if (char === '"') {
      end = queryString.indexOf('"', end)
      if (end === -1) return undefined
    } else {
      while (queryString[end] !== ']' && queryString[end] !== '}') {
        if (end === queryString.length || queryString[end] === '"') return undefined
        end++
      }
    }

    parts.push([start, end])
    start = end
  }
  return parts
}

export const transformQueryString = (
  facets: FacetAttribute[] = [],
  filters: FilterAttribute[] = [],
  queryString: string
) => {
  const regex = /([\w\.\-]+)\:/gi
  const quotedValuesAndRanges = findQuotedValuesAndRanges(queryString) ?? []
  const filterMap = getFacetFilterMap(facets, filters)
  let part = 0
  return queryString.replace(regex, (match: string, name: string, offset: number) => {
    // matches come in order, so skip the parts that end before this one
    while (part < quotedValuesAndRanges.length && quotedValuesAndRanges[part][1] < offset) part++
    if (part < quotedValuesAndRanges.length && offset > quotedValuesAndRanges[part][0]) {
      return match
    }

    // A "-" at the start of a word (at the start, after a space or after "(") is the NOT
    // operator (-author:John), not part of the name.
    const atWordStart = offset === 0 || /[ \t\n\r\u3000(]/.test(queryString[offset - 1])
    const not = atWordStart ? name.match(/^-*/)![0] : ''
    const word = name.slice(not.length)

    if (!filterMap[word]) {
      throw new Error(
        `Attribute "${word}" is not defined as an attribute in the facet or filter search settings`
      )
    }

    if (!!filterMap[word].nestedPath) {
      throw new Error(
        `Attribute "${word}" is a nested field and cannot be used as a filter. Nested fields are supported in facetFilers or numericFilters.`
      )
    }

    return not + filterMap[word].field + ':'
  })
}

export const transformBaseFilters = (
  request: AlgoliaMultipleQueriesQuery,
  config: SearchSettingsConfig
) => {
  const { params = {} } = request
  const { filters } = params

  if (!filters || filters === '') {
    return []
  }

  const queryString = transformQueryString(
    config.facet_attributes,
    config.filter_attributes,
    filters
  )

  return [
    {
      query_string: {
        query: queryString
      }
    }
  ]
}

export const transformGeoFilters = (
  request: AlgoliaMultipleQueriesQuery,
  config: SearchSettingsConfig
) => {
  if (!config.geo_attribute) {
    return []
  }
  const { params = {} } = request
  const { aroundLatLng, aroundRadius, insideBoundingBox } = params

  if (insideBoundingBox) {
    return [insideBoundingBoxFilter(insideBoundingBox, config.geo_attribute)]
  }

  if (aroundLatLng) {
    const geoPoint = aroundLatLng.split(',')

    return [
      {
        geo_distance: {
          distance: aroundRadius || '1000m',
          [config.geo_attribute]: {
            lat: geoPoint[0],
            lon: geoPoint[1]
          }
        }
      }
    ]
  }

  return []
}

function insideBoundingBoxFilter(
  insideBoundingBox: string | readonly (readonly number[])[],
  field: string
) {
  const geoBoundingboxFilter = (top: number, left: number, bottom: number, right: number) => {
    return {
      geo_bounding_box: {
        [field]: {
          top_right: {
            lat: top,
            lon: left
          },
          bottom_left: {
            lat: bottom,
            lon: right
          }
        }
      }
    }
  }

  if (typeof insideBoundingBox === 'string') {
    const [top, left, bottom, right] = insideBoundingBox.split(',')
    return geoBoundingboxFilter(
      parseFloat(top),
      parseFloat(left),
      parseFloat(bottom),
      parseFloat(right)
    )
  } else if (Array.isArray(insideBoundingBox)) {
    const geoBoundingboxes = insideBoundingBox.map((boundingBox) => {
      const [top, left, bottom, right] = boundingBox
      return geoBoundingboxFilter(
        parseFloat(top),
        parseFloat(left),
        parseFloat(bottom),
        parseFloat(right)
      )
    })

    return {
      bool: {
        should: geoBoundingboxes
      }
    }
  }
}
