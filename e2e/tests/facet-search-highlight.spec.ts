import { expect, test, type Page } from '@playwright/test'
import algoliasearchHelper from 'algoliasearch-helper'
import Searchkit from 'searchkit'
import Client from '@searchkit/instantsearch-client'
import { openApp } from './helpers'

// https://github.com/searchkit/searchkit/pull/1484
// A facet value search with an empty query used to build an empty RegExp, which matches between
// every character, so `highlighted` came back as "<em></em>S<em></em>a<em></em>m..." (after the
// tags were swapped for the highlight tags). It must now come back as the plain value.

const host = (process.env.ES_HOST || 'http://localhost:9200').replace(/\/$/, '')
const apiKey = process.env.ES_API_KEY
const index = 'e2e-facet-search-highlight'

const brandCounts: Record<string, number> = {
  'Samsung': 3,
  'Samson Audio': 2,
  'Sony': 2,
  'Apple': 1,
  'LG': 1
}

// the tags InstantSearch asks for, and the ones Searchkit falls back to when none are sent
const AIS_TAGS = { highlightPreTag: '__ais-highlight__', highlightPostTag: '__/ais-highlight__' }
const DEFAULT_TAGS = {
  highlightPreTag: '<ais-highlight-0000000000>',
  highlightPostTag: '</ais-highlight-0000000000>'
}

async function es(path: string, init: RequestInit = {}, allow: number[] = []) {
  const res = await fetch(`${host}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey && { Authorization: `ApiKey ${apiKey}` }),
      ...init.headers
    }
  })
  if (!res.ok && !allow.includes(res.status)) {
    throw new Error(`${init.method || 'GET'} ${path} -> ${res.status}: ${await res.text()}`)
  }
}

type FacetHit = { value: string; highlighted: string; count: number }

const createHelper = (tags?: typeof AIS_TAGS) => {
  const searchkit = new Searchkit({
    connection: { host, ...(apiKey && { apiKey }) },
    search_settings: {
      search_attributes: ['brand'],
      result_attributes: ['brand'],
      facet_attributes: [{ attribute: 'brand', field: 'brand', type: 'string' }]
    }
  })
  return algoliasearchHelper(Client(searchkit) as any, index, {
    disjunctiveFacets: ['brand'],
    ...tags
  })
}

const facetSearch = async (query: string, tags?: typeof AIS_TAGS): Promise<FacetHit[]> => {
  const { facetHits } = await createHelper(tags).searchForFacetValues('brand', query, 10)
  return facetHits
}

const byValue = (hits: FacetHit[]) =>
  Object.fromEntries(hits.map(({ value, highlighted }) => [value, highlighted]))

test.describe('facet value search highlighting (InstantSearch helper -> Searchkit -> ES)', () => {
  test.describe.configure({ mode: 'serial' })

  test.beforeAll(async () => {
    await es(`/${index}`, { method: 'DELETE' }, [404])
    await es(`/${index}`, {
      method: 'PUT',
      body: JSON.stringify({
        settings: { number_of_replicas: 0 },
        mappings: { properties: { brand: { type: 'keyword' } } }
      })
    })
    const body = Object.entries(brandCounts).flatMap(([brand, count]) =>
      Array.from({ length: count }, () => [
        JSON.stringify({ index: {} }),
        JSON.stringify({ brand })
      ]).flat()
    )
    await es(`/${index}/_bulk?refresh=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-ndjson' },
      body: body.join('\n') + '\n'
    })
  })

  test.afterAll(async () => {
    await es(`/${index}`, { method: 'DELETE' }, [404])
  })

  for (const [name, tags] of [
    ['default tags', undefined],
    ['InstantSearch tags', AIS_TAGS]
  ] as const) {
    test(`an empty facet query returns every value unhighlighted (${name})`, async () => {
      const hits = await facetSearch('', tags)

      expect(hits.map((hit) => hit.value).sort()).toEqual(Object.keys(brandCounts).sort())
      for (const hit of hits) {
        expect(hit.highlighted, `highlighted for "${hit.value}"`).toBe(hit.value)
      }
    })
  }

  for (const [name, tags, { highlightPreTag: pre, highlightPostTag: post }] of [
    ['default tags', undefined, DEFAULT_TAGS],
    ['InstantSearch tags', AIS_TAGS, AIS_TAGS]
  ] as const) {
    for (const query of ['sam', 'SAM']) {
      test(`a non-empty facet query still highlights the match ("${query}", ${name})`, async () => {
        expect(byValue(await facetSearch(query, tags))).toEqual({
          'Samsung': `${pre}Sam${post}sung`,
          'Samson Audio': `${pre}Sam${post}son Audio`
        })
      })
    }
  }
})

// The rest drive examples/with-ui-nextjs-react (React InstantSearch + @searchkit/api) against the
// seeded products index, where the searchable brand facet only shows once the TVs category is selected.
const brandList = (page: Page) => page.locator('.ais-RefinementList')

async function openBrandFacet(page: Page) {
  await openApp(page)
  const menu = page.locator('.ais-HierarchicalMenu')
  await menu
    .getByRole('link', { name: /^TV & Home Theater/ })
    .first()
    .click()
  await menu.getByRole('link', { name: /^TVs/ }).first().click()
  await expect(brandList(page)).toBeVisible()
}

const isFacetSearch = (body: unknown) =>
  Array.isArray(body) && body.some((request: any) => request?.params?.facetName === 'brand')

test.describe('facet value search highlighting (browser + /api/search)', () => {
  test("the widget's own facet search, replayed with an empty query, is not highlighted", async ({
    page,
    request
  }) => {
    await openBrandFacet(page)

    // capture the facet value search the RefinementList actually sends, so the replay below uses
    // the real client's request shape rather than a hand-written one
    const facetSearchRequest = page.waitForRequest(
      (req) =>
        req.url().endsWith('/api/search') &&
        req.method() === 'POST' &&
        isFacetSearch(req.postDataJSON())
    )
    await brandList(page).locator('.ais-SearchBox-input').fill('sam')
    const sent: any[] = (await facetSearchRequest).postDataJSON()
    const [facetRequest] = sent.filter((r) => r.params?.facetName === 'brand')
    expect(facetRequest.params.facetQuery).toBe('sam')

    const replay = async (params: Record<string, unknown>): Promise<FacetHit[]> => {
      const response = await request.post('/api/search', { data: [{ ...facetRequest, params }] })
      expect(response.ok()).toBeTruthy()
      const { results } = await response.json()
      return results[0].facetHits
    }

    const matching = await replay(facetRequest.params)
    const samsung = matching.find((hit) => hit.value === 'Samsung')
    expect(samsung?.highlighted).toBe(
      `${facetRequest.params.highlightPreTag}Sam${facetRequest.params.highlightPostTag}sung`
    )

    const { facetQuery, ...withoutFacetQuery } = facetRequest.params
    for (const [name, params] of [
      ['facetQuery: ""', { ...facetRequest.params, facetQuery: '' }],
      ['no facetQuery', withoutFacetQuery]
    ] as const) {
      const hits = await replay(params)
      expect(hits.length, name).toBeGreaterThan(1)
      for (const hit of hits) {
        expect(hit.highlighted, `${name}: highlighted for "${hit.value}"`).toBe(hit.value)
      }
    }
  })

  test('typing highlights the matches, clearing the search leaves no highlights', async ({
    page
  }) => {
    await openBrandFacet(page)
    const items = brandList(page).locator('.ais-RefinementList-item')
    const labels = brandList(page).locator('.ais-RefinementList-labelText')
    const marks = brandList(page).locator('mark')
    const input = brandList(page).locator('.ais-SearchBox-input')

    const initialLabels = await labels.allInnerTexts()
    expect(initialLabels.length).toBeGreaterThan(1)
    await expect(marks).toHaveCount(0)

    await input.fill('sam')
    await expect(items).toHaveCount(1)
    await expect(marks).toHaveText(['Sam'])
    await expect(labels).toHaveText(['Samsung'])

    // React InstantSearch shows the main search values again for an empty query, without
    // sending a facet value search; the list must match the one shown before searching
    await input.fill('')
    await expect(labels).toHaveText(initialLabels)
    await expect(marks).toHaveCount(0)
  })
})
