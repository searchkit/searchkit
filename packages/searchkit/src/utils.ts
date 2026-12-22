import { CustomFacetConfig, FacetAttribute, FacetFieldConfig, SearchRequest } from './types'

// The terms aggregation `include` uses Lucene regex syntax, where & # @ ~ < > and " are
// operators too. Lucene reads a backslash before any character as that literal character.
export const createRegexQuery = (queryString: string) => {
  let query = queryString.replace(/[\-\[\]\/\{\}\(\)\*\+\?\.\\\^\$\|&#@~<>"]/g, '\\$&')
  query = Array.from(query)
    .map((char) => {
      const lower = char.toLowerCase()
      const upper = char.toUpperCase()
      // Skip characters without a one-to-one case pair, e.g. "ß" upper-cases to "SS"
      if (lower !== upper && Array.from(lower).length === 1 && Array.from(upper).length === 1) {
        return `[${lower}${upper}]`
      }
      return char
    })
    .join('')
  query = `${query}.*`
  if (queryString.length > 2) {
    // Match the start of any word: the start of the value, or right after a space.
    // Any text may come before that space, e.g. "Mendoza, " or "Müller, ".
    query = `(.* )?${query}`
  }
  return query
}

export const getFacet = (
  facet_attributes: FacetAttribute[],
  attributeName: string
): FacetAttribute | null => {
  const f = facet_attributes.find((a) => {
    if (typeof a === 'string') {
      return a === attributeName
    }
    return a.attribute === attributeName
  })
  return f || null
}

export const isNestedFacet = (facet: FacetAttribute): boolean => {
  return typeof facet !== 'string' && !!facet.nestedPath
}

/**
 * Inside a nested aggregation a terms bucket's `doc_count` counts nested objects: a product
 * with two offers in one market would count twice. Nested facets add a `reverse_nested`
 * sub-aggregation with this name, which counts the documents that hold them instead.
 */
export const NESTED_PARENT_COUNT = 'parent_doc_count'

/** The number of documents in a terms bucket: its parent documents for a nested facet. */
export const getBucketCount = (bucket: {
  doc_count: number
  [NESTED_PARENT_COUNT]?: { doc_count: number }
}): number => bucket[NESTED_PARENT_COUNT]?.doc_count ?? bucket.doc_count

/**
 * The facet value of a terms bucket. Elasticsearch keys the buckets of a boolean field with
 * 1 and 0, and only accepts "true" and "false" (`key_as_string`) when filtering on it.
 */
export const getBucketValue = <T>(bucket: { key: T; key_as_string?: string }): T | string =>
  bucket.key_as_string === 'true' || bucket.key_as_string === 'false'
    ? bucket.key_as_string
    : bucket.key

export const getFacetField = (
  facet_attributes: FacetAttribute[],
  attribute: FacetAttribute
): string => {
  const attributeKey = typeof attribute === 'string' ? attribute : attribute.attribute

  if (facet_attributes.includes(attributeKey)) {
    return attributeKey
  }
  return (
    facet_attributes
      // @ts-ignore: object is possibly null
      .find((a) => a.attribute === attributeKey)?.field || attributeKey
  )
}

export const getFacetByAttribute = (
  facet_attributes: FacetAttribute[],
  attribute: FacetAttribute
): string => {
  const attributeKey = getFacetAttribute(attribute)

  if (facet_attributes.includes(attributeKey)) {
    return attributeKey
  }
  return (
    facet_attributes
      // @ts-ignore: object is possibly null
      .find((a) => a.attribute === attributeKey)?.attribute || attributeKey
  )
}

export const getFacetAttribute = (facetAttribute: FacetAttribute): string => {
  return typeof facetAttribute === 'string' ? facetAttribute : facetAttribute.attribute
}

export const getFacetFieldType = (
  facet_attributes: FacetAttribute[],
  attribute: FacetAttribute
): FacetFieldConfig['type'] => {
  const attributeKey = typeof attribute === 'string' ? attribute : attribute.attribute

  if (facet_attributes.includes(attributeKey)) {
    return 'string'
  }
  return (
    facet_attributes
      // @ts-ignore: object is possibly null
      .find((a) => a?.attribute === attributeKey)?.type || 'string'
  )
}

export const getFacetFieldConfig = (
  facet_attributes: FacetAttribute[],
  attribute: FacetAttribute
): FacetFieldConfig | CustomFacetConfig | undefined => {
  return facet_attributes.find((a) => {
    if (typeof a === 'string') {
      return false
    }
    return a.attribute === attribute
  }) as FacetFieldConfig | CustomFacetConfig | undefined
}

export const createElasticsearchQueryFromRequest = (requests: SearchRequest[]) => {
  return requests
    .reduce<string[]>(
      (sum, request) => [
        ...sum,
        JSON.stringify({ index: request.indexName }),
        '\n',
        JSON.stringify(request.body),
        '\n'
      ],
      []
    )
    .join('')
}

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== 'object') return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

// Recursively merges two plain objects into a new object, without mutating either.
// Arrays are concatenated; any other value from `source` replaces the one in `target`.
// Keys that could pollute a prototype are skipped.
export const deepMerge = <T>(target: T, source: unknown): T => {
  if (Array.isArray(target) && Array.isArray(source)) {
    return [...target, ...source] as T
  }
  if (!isPlainObject(target) || !isPlainObject(source)) {
    return source as T
  }
  const result: Record<string, unknown> = { ...target }
  for (const key of Object.keys(source)) {
    if (UNSAFE_KEYS.has(key)) continue
    result[key] = Object.prototype.hasOwnProperty.call(result, key)
      ? deepMerge(result[key], source[key])
      : source[key]
  }
  return result as T
}
