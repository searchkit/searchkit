import { transformBaseFilters, transformNumericFilters } from '../filters'
import { SearchSettingsConfig } from '../types'
import { DisjunctiveExampleRequest } from './mocks/AlgoliaRequests'

describe('filter functions', () => {
  const config: SearchSettingsConfig = {
    facet_attributes: [
      { attribute: 'author', field: 'author.keyword', type: 'string' },
      { attribute: 'price', field: 'price', type: 'numeric' },
      { attribute: 'discount', field: 'discount', type: 'numeric' }
    ],
    filter_attributes: [
      { attribute: 'publisher', field: 'publisher.keyword', type: 'string' },
      { attribute: 'genre', field: 'genre.keyword', type: 'string' },
      { attribute: 'date', field: 'date.field', type: 'date' },
      { attribute: 'nestedField', field: 'price', type: 'string', nestedPath: 'nested' }
    ],
    result_attributes: [],
    search_attributes: []
  }

  const getRequest = (filterString: string) => ({
    ...DisjunctiveExampleRequest[0],
    params: {
      ...(DisjunctiveExampleRequest[0] as any).params,
      filters: filterString
    }
  })

  const getNumericFilterRequest = (numericFilter: string) => ({
    ...DisjunctiveExampleRequest[0],
    params: {
      ...(DisjunctiveExampleRequest[0] as any).params,
      numericFilters: [numericFilter]
    }
  })

  it('should transform an instantsearch filter to an elasticsearch filter', () => {
    const isFilter = `(author:"Stephen King" OR genre:"Horror") AND publisher:"Penguin"`

    expect(transformBaseFilters(getRequest(isFilter), config)).toMatchInlineSnapshot(`
      [
        {
          "query_string": {
            "query": "(author.keyword:"Stephen King" OR genre.keyword:"Horror") AND publisher.keyword:"Penguin"",
          },
        },
      ]
    `)
  })

  it('should transform an instantsearch numeric filter to an elasticsearch filter', () => {
    const numericFilter = `discount<10`

    expect(transformNumericFilters(getNumericFilterRequest(numericFilter), config))
      .toMatchInlineSnapshot(`
      [
        {
          "range": {
            "discount": {
              "lt": "10",
            },
          },
        },
      ]
    `)
  })

  it('transforms negative numeric values', () => {
    const numericFilter = `discount<-10`

    expect(transformNumericFilters(getNumericFilterRequest(numericFilter), config))
      .toMatchInlineSnapshot(`
      [
        {
          "range": {
            "discount": {
              "lt": "-10",
            },
          },
        },
      ]
    `)
  })

  it('supports low to high numeric filters', () => {
    const numericFilter = `price:100 TO 1000`

    expect(transformNumericFilters(getNumericFilterRequest(numericFilter), config))
      .toMatchInlineSnapshot(`
      [
        {
          "range": {
            "price": {
              "gte": "100",
              "lte": "1000",
            },
          },
        },
      ]
    `)
  })

  it('transforms numeric values with whitespace', () => {
    const numericFilter = `price >= 100`

    expect(transformNumericFilters(getNumericFilterRequest(numericFilter), config))
      .toMatchInlineSnapshot(`
      [
        {
          "range": {
            "price": {
              "gte": "100",
            },
          },
        },
      ]
    `)
  })

  it('transforms floating numeric filters', () => {
    const numericFilter = `price >= -100.51`

    expect(transformNumericFilters(getNumericFilterRequest(numericFilter), config))
      .toMatchInlineSnapshot(`
    [
      {
        "range": {
          "price": {
            "gte": "-100.51",
          },
        },
      },
    ]
  `)
  })

  it('transforms floating optional integer and optional fraction', () => {
    const numericFilter = `price:-.51 TO 1.`
    expect(transformNumericFilters(getNumericFilterRequest(numericFilter), config))
      .toMatchInlineSnapshot(`
    [
      {
        "range": {
          "price": {
            "gte": "-.51",
            "lte": "1.",
          },
        },
      },
    ]
  `)
  })

  it('transforms on malformed numeric fraction', () => {
    const numericFilter = `price >= .`
    expect(() =>
      transformNumericFilters(getNumericFilterRequest(numericFilter), config)
    ).toThrowErrorMatchingInlineSnapshot(
      `"Numeric filter "price >= ." could not be parsed. It should either be in the format "attributeName operator operand" or "attributeName: lowerBound TO upperBound""`
    )
  })

  it('throws on malformed numeric filters', () => {
    const numericFilter = `price xxx 100`

    expect(() =>
      transformNumericFilters(getNumericFilterRequest(numericFilter), config)
    ).toThrowErrorMatchingInlineSnapshot(
      `"Numeric filter "price xxx 100" could not be parsed. It should either be in the format "attributeName operator operand" or "attributeName: lowerBound TO upperBound""`
    )
  })

  it('filters without fields', () => {
    const isFilter = `(new york city) OR (big apple)`
    expect(transformBaseFilters(getRequest(isFilter), config)).toMatchInlineSnapshot(`
      [
        {
          "query_string": {
            "query": "(new york city) OR (big apple)",
          },
        },
      ]
    `)
  })

  it('filters without fields', () => {
    const isFilter = `date:[2012-01-01 TO 2012-12-31]`
    expect(transformBaseFilters(getRequest(isFilter), config)).toMatchInlineSnapshot(`
      [
        {
          "query_string": {
            "query": "date.field:[2012-01-01 TO 2012-12-31]",
          },
        },
      ]
    `)
  })

  it('does not read a colon inside a quoted value or a range as an attribute', () => {
    const isFilter = `genre:"Star Wars: A New Hope" OR genre:"author: unknown"`
    expect(transformBaseFilters(getRequest(isFilter), config)).toMatchInlineSnapshot(`
      [
        {
          "query_string": {
            "query": "genre.keyword:"Star Wars: A New Hope" OR genre.keyword:"author: unknown"",
          },
        },
      ]
    `)

    const rangeFilter = `date:[2015-01-01T10:00:00 TO 2015-01-01T18:00:00]`
    expect(transformBaseFilters(getRequest(rangeFilter), config)).toMatchInlineSnapshot(`
      [
        {
          "query_string": {
            "query": "date.field:[2015-01-01T10:00:00 TO 2015-01-01T18:00:00]",
          },
        },
      ]
    `)
  })

  it('reads a leading "-" as the NOT operator, not as part of the attribute', () => {
    const isFilter = `-author:"Stephen King" AND genre:Horror`
    expect(transformBaseFilters(getRequest(isFilter), config)).toMatchInlineSnapshot(`
      [
        {
          "query_string": {
            "query": "-author.keyword:"Stephen King" AND genre.keyword:Horror",
          },
        },
      ]
    `)
  })

  it('should throw when field not detected', () => {
    const isFilter = `unknownField:"Stephen King"`
    expect(() =>
      transformBaseFilters(getRequest(isFilter), config)
    ).toThrowErrorMatchingInlineSnapshot(
      `"Attribute "unknownField" is not defined as an attribute in the facet or filter search settings"`
    )
  })

  it('still checks every attribute when a quote or range is not plain', () => {
    // Elasticsearch reads `secret:x` in both filters as a filter on the field "secret".
    // Here the range ends at the second "]": the first one is inside the quoted bound "]".
    const quoteInRange = `date:["]" TO "z"] OR secret:x OR genre:""`
    expect(() =>
      transformBaseFilters(getRequest(quoteInRange), config)
    ).toThrowErrorMatchingInlineSnapshot(
      `"Attribute "secret" is not defined as an attribute in the facet or filter search settings"`
    )

    // Here "{" and "}" are characters of two regular expressions, not a range.
    const bracesInRegex = `genre:/{/ OR secret:x OR genre:/}/`
    expect(() =>
      transformBaseFilters(getRequest(bracesInRegex), config)
    ).toThrowErrorMatchingInlineSnapshot(
      `"Attribute "secret" is not defined as an attribute in the facet or filter search settings"`
    )

    // Known attributes on both sides of a range with a quoted bound are still mapped.
    const quotedBound = `genre:["a]b" TO "z"] AND author:"Stephen King"`
    expect(transformBaseFilters(getRequest(quotedBound), config)).toMatchInlineSnapshot(`
      [
        {
          "query_string": {
            "query": "genre.keyword:["a]b" TO "z"] AND author.keyword:"Stephen King"",
          },
        },
      ]
    `)
  })

  it('should throw when field is a nested field', () => {
    const isFilter = `nestedField:"Stephen King"`
    expect(() =>
      transformBaseFilters(getRequest(isFilter), config)
    ).toThrowErrorMatchingInlineSnapshot(
      `"Attribute "nestedField" is a nested field and cannot be used as a filter. Nested fields are supported in facetFilers or numericFilters."`
    )
  })
})
