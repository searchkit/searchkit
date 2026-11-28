'use client'
import {
  InstantSearch,
  Hits,
  RefinementList,
  RangeInput,
  SortBy,
  Stats,
  CurrentRefinements
} from 'react-instantsearch'
import Client from '@searchkit/instantsearch-client'

const searchClient = Client({
  url: '/api/marketplace'
})

type Offer = { supplier: string; market: string; price: number }

const offerLabel = ({ supplier, market, price }: Offer) => `${supplier} (${market}) ${price}`

// Every refined filter on `marketplace` returns the offers it matched in the hit's `inner_hits`:
// the first under `marketplace`, the next under `marketplace_2`, and so on. Each filter matches
// on its own, so two filters can be met by different offers of the same product.
const HitView = ({ hit }: any) => {
  const innerHits = Object.entries<any>(hit.inner_hits || {}).sort(([a], [b]) => a.localeCompare(b))
  return (
    <div data-testid={`hit-${hit.objectID}`}>
      <h2>{hit.name}</h2>
      <p>
        {hit.brand} · {(hit.marketplace as Offer[]).length} offers
      </p>
      {innerHits.map(([name, innerHit]) => (
        <div key={name} data-inner-hits={name}>
          <h5>matched offers ({name})</h5>
          <ul>
            {innerHit.hits.hits.map((offer: any) => (
              <li key={offer._nested.offset}>{offerLabel(offer._source)}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

export default function Marketplace() {
  return (
    <InstantSearch indexName="marketplace" searchClient={searchClient}>
      <div className="container">
        <div className="search-panel">
          <div className="search-panel__filters">
            <div className="panel" data-testid="brand">
              <h5>brand</h5>
              <RefinementList attribute="brand" />
            </div>
            <div className="panel" data-testid="supplier">
              <h5>sold by (any of)</h5>
              <RefinementList attribute="marketplace.supplier" />
            </div>
            <div className="panel" data-testid="market">
              <h5>sold in (all of)</h5>
              <RefinementList attribute="marketplace.market" operator="and" />
            </div>
            <div className="panel" data-testid="price">
              <h5>offer price</h5>
              <RangeInput attribute="marketplace.price" />
            </div>
          </div>
          <div className="search-panel__results">
            <SortBy
              items={[
                { label: 'Relevance', value: 'marketplace' },
                { label: 'Lowest offer first', value: 'marketplace_price_asc' },
                { label: 'Highest offer first', value: 'marketplace_price_desc' }
              ]}
            />
            <Stats />
            <CurrentRefinements />
            <Hits hitComponent={HitView} />
          </div>
        </div>
      </div>
    </InstantSearch>
  )
}
