import { expect, Page, test } from '@playwright/test'
import { hits, resultCount, statsText } from './helpers'

// /marketplace searches the `marketplace` index (fixtures/marketplace.json): 12 products, each sold
// by 2-4 suppliers stored as a nested `marketplace` field ({ supplier, market, price }), the shape
// used in the nested facet docs. The supplier, market and price facets all filter on those offers,
// and the offers each filter matched come back in the hit's inner_hits.
//
// Refining two filters on `marketplace` sends two nested clauses on the same path. Elasticsearch
// rejects the search if their inner_hits share a name (https://github.com/searchkit/searchkit/issues/1376),
// so the first keeps the default name (`marketplace`) and the others are `marketplace_2`, ...

async function openMarketplace(page: Page) {
  await page.goto('/marketplace')
  await expect(statsText(page)).toContainText('12 results found')
  await expect(hits(page)).toHaveCount(12)
}

const refine = (page: Page, facet: 'supplier' | 'market', value: string) =>
  page
    .getByTestId(facet)
    .getByRole('checkbox', { name: new RegExp(`^${value}`) })
    .check()

async function setMaxPrice(page: Page, max: number) {
  const range = page.getByTestId('price').locator('.ais-RangeInput')
  await range.locator('.ais-RangeInput-input--max').fill(String(max))
  await range.locator('.ais-RangeInput-submit').click()
}

/** The offers each inner_hits of a product matched, by inner_hits name. */
async function matchedOffers(page: Page, objectID: string) {
  const sections = await page.getByTestId(`hit-${objectID}`).locator('[data-inner-hits]').all()
  const byName: Record<string, string[]> = {}
  for (const section of sections) {
    byName[(await section.getAttribute('data-inner-hits')) as string] = await section
      .locator('li')
      .allInnerTexts()
  }
  return byName
}

const productNames = (page: Page) => hits(page).locator('h2').allInnerTexts()

test.describe('nested facets (marketplace)', () => {
  test('a nested facet returns only the offers it matched', async ({ page }) => {
    await openMarketplace(page)
    await refine(page, 'supplier', 'MediaMarkt')

    await expect.poll(() => resultCount(page)).toBe(4)
    await expect(page.getByTestId('hit-playstation-5')).toContainText('3 offers')
    await expect
      .poll(() => matchedOffers(page, 'playstation-5'))
      .toEqual({ marketplace: ['MediaMarkt (DE) 449'] })
  })

  test('nested facet counts are numbers of products, not offers', async ({ page }) => {
    await openMarketplace(page)
    const market = page.getByTestId('market')
    // 14 offers are worldwide and 11 are in GB, but some products have two of them
    // (AirPods Pro: Apple and Amazon; iPhone 15: Currys and John Lewis)
    await expect(market.locator('.ais-RefinementList-item')).toHaveText([
      /Worldwide\s*11/,
      /GB\s*9/,
      /US\s*7/,
      /DE\s*4/
    ])

    for (const [value, count] of [
      ['Worldwide', 11],
      ['GB', 9],
      ['US', 7],
      ['DE', 4]
    ] as const) {
      const checkbox = market.getByRole('checkbox', { name: new RegExp(`^${value}`) })
      await checkbox.check()
      await expect.poll(() => resultCount(page), `results for ${value}`).toBe(count)
      await checkbox.uncheck()
      await expect.poll(() => resultCount(page)).toBe(12)
    }
  })

  test('refining two facets on the same nested path', async ({ page }) => {
    await openMarketplace(page)
    await refine(page, 'market', 'US')
    await expect.poll(() => resultCount(page)).toBe(7)

    await refine(page, 'supplier', 'Apple')
    await expect.poll(() => resultCount(page)).toBe(2)
    expect(await productNames(page)).toEqual(['AirPods Pro', 'iPhone 15'])
    // each filter matches on its own: the US offer is Best Buy's, the Apple offer is worldwide.
    // "all of" (conjunctive) refinements are sent before "any of" ones, so `market` comes first.
    await expect
      .poll(() => matchedOffers(page, 'airpods-pro'))
      .toEqual({ marketplace: ['Best Buy (US) 199'], marketplace_2: ['Apple (Worldwide) 249'] })
    await expect
      .poll(() => matchedOffers(page, 'iphone-15'))
      .toEqual({ marketplace: ['Best Buy (US) 779'], marketplace_2: ['Apple (Worldwide) 799'] })
  })

  test('refining two values of an "all of" facet on a nested path', async ({ page }) => {
    await openMarketplace(page)
    await refine(page, 'market', 'DE')
    await expect.poll(() => resultCount(page)).toBe(4)

    // sold in Germany and in Great Britain: the MacBook Air has no GB offer
    await refine(page, 'market', 'GB')
    await expect.poll(() => resultCount(page)).toBe(3)
    expect(await productNames(page)).not.toContain('MacBook Air')
    // the helper sends the values sorted, so DE keeps the default name
    await expect
      .poll(() => matchedOffers(page, 'galaxy-s24'))
      .toEqual({ marketplace: ['MediaMarkt (DE) 729'], marketplace_2: ['Currys (GB) 769'] })
  })

  test('refining a facet and a price range on the same nested path', async ({ page }) => {
    await openMarketplace(page)
    await refine(page, 'supplier', 'Amazon')
    await expect.poll(() => resultCount(page)).toBe(10)

    await setMaxPrice(page, 100)
    await expect.poll(() => resultCount(page)).toBe(2)
    await expect
      .poll(() => matchedOffers(page, 'galaxy-buds'))
      .toEqual({
        marketplace: ['Amazon (Worldwide) 89'],
        marketplace_2: ['Amazon (Worldwide) 89', 'Dixons (GB) 99']
      })
    // Amazon sells the Pixel Buds for 129, but the filters match separately: it has an Amazon
    // offer, and an offer (Dixons) of 100 or less. inner_hits shows which offer met which filter.
    await expect
      .poll(() => matchedOffers(page, 'pixel-buds'))
      .toEqual({ marketplace: ['Amazon (Worldwide) 129'], marketplace_2: ['Dixons (GB) 99'] })
  })

  test('sorting on a nested field', async ({ page }) => {
    await openMarketplace(page)
    const sortBy = page.locator('.ais-SortBy-select')

    // `mode: 'min'`: by each product's cheapest offer
    await sortBy.selectOption({ label: 'Lowest offer first' })
    await expect
      .poll(async () => (await productNames(page)).slice(0, 3))
      .toEqual(['Galaxy Buds', 'Pixel Buds', 'QuietComfort Earbuds'])

    // `mode: 'max'`: by each product's most expensive offer
    await sortBy.selectOption({ label: 'Highest offer first' })
    await expect
      .poll(async () => (await productNames(page)).slice(0, 3))
      .toEqual(['MacBook Air', 'iPhone 15', 'Galaxy S24'])
  })
})
