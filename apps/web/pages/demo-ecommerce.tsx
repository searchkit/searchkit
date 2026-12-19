import {
  InstantSearch,
  Highlight,
  RefinementList,
  Pagination,
  RangeInput,
  InstantSearchServerState,
  InstantSearchSSRProvider,
  HierarchicalMenu,
  ToggleRefinement,
  getServerState,
  useHits
} from 'react-instantsearch'
import { renderToString } from 'react-dom/server'

import Client from '@searchkit/instantsearch-client'
import { GetServerSideProps } from 'next'
import { createInstantSearchRouterNext } from 'react-instantsearch-router-nextjs'
import singletonRouter from 'next/router'
import Head from 'next/head'
import { demoLayout } from '../components/demo/DemoShell'
import {
  DemoSearchBox,
  DemoStats,
  FilterGroup,
  FiltersButton,
  NoResults,
  RefinementChips,
  SortControl,
  useFiltersPanel
} from '../components/demo/widgets'

function ProductHits() {
  const { items } = useHits<any>()

  return (
    <ol className="sk-grid sk-grid--products">
      {items.map((hit) => (
        <li key={hit.objectID} className="sk-card">
          {/* Remote product images from search hits; next/image would need every host allow-listed. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={hit.imageURL} alt="" className="sk-product-image" loading="lazy" />
          <h2 className="sk-card-title">
            <Highlight hit={hit} attribute="designerName" />
          </h2>
          <p className="sk-card-meta">
            <Highlight hit={hit} attribute="name" />
          </p>
        </li>
      ))}
    </ol>
  )
}

type WebProps = {
  serverState?: InstantSearchServerState
  url?: string
  serverUrl?: string
}

export default function Web({ serverState, url, serverUrl }: WebProps) {
  const filters = useFiltersPanel()
  // The server-side render needs an absolute URL; the browser uses a same-origin path
  // (an absolute http:// URL would be blocked as mixed content on the https site).
  const searchClient = Client({
    url: (typeof window === 'undefined' ? serverUrl : '') + '/api/product-search'
  })

  return (
    <InstantSearchSSRProvider {...serverState}>
      <Head>
        <title>Searchkit Ecommerce Demo</title>
      </Head>

      <InstantSearch
        indexName="search-ecommerce"
        searchClient={searchClient}
        routing={{
          router: createInstantSearchRouterNext({
            singletonRouter,
            serverUrl: url
          })
        }}
      >
        <DemoSearchBox heading="Fashion ecommerce" placeholder="Search fashion" />
        <section className="sk-toolbar sk-toolbar--fill sk-pad">
          <DemoStats noun={['result', 'results']} />
          <div className="sk-toolbar-actions">
            <FiltersButton expanded={filters.expanded} onToggle={filters.toggle} />
            <SortControl
              items={[
                { value: 'search-ecommerce', label: 'Relevance' },
                { value: 'search-ecommerce_price_asc', label: 'Cheapest' },
                { value: 'search-ecommerce_price_desc', label: 'Most expensive' }
              ]}
            />
          </div>
        </section>
        <main className="sk-layout sk-pad" data-filters={filters.state}>
          <aside id="sk-filters" aria-label="Filters" className="sk-filters">
            <FilterGroup label="Categories">
              <HierarchicalMenu
                attributes={['categories_lvl1', 'categories_lvl2', 'categories_lvl3']}
              />
            </FilterGroup>
            <FilterGroup label="Designer">
              <RefinementList
                attribute="designerName"
                searchable
                searchablePlaceholder="Search designers"
              />
            </FilterGroup>
            <FilterGroup label="Price">
              <RangeInput
                attribute="price"
                translations={{ separatorElementText: 'to', submitButtonText: 'Go' }}
              />
            </FilterGroup>
            <ToggleRefinement attribute="outOfStock" label="Out of stock" />
          </aside>
          <div className="sk-results">
            <RefinementChips labels={{ price: 'Price' }} />
            <NoResults />
            <ProductHits />
            <Pagination
              showFirst={false}
              showLast={false}
              translations={{ nextPageItemText: 'Next', previousPageItemText: 'Previous' }}
            />
          </div>
        </main>
      </InstantSearch>
    </InstantSearchSSRProvider>
  )
}

Web.getLayout = demoLayout('fashion')

export const getServerSideProps: GetServerSideProps<WebProps> = async function getServerSideProps({
  req
}) {
  const forwardedProto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]
  const protocol = forwardedProto || req.headers.referer?.split('://')[0] || 'http'
  const serverUrl = `${protocol}://${req.headers.host}`
  const url = `${protocol}://${req.headers.host}${req.url}`
  // JSON round-trip drops `undefined` values (e.g. clickAnalytics), which Next.js cannot serialize.
  const serverState = JSON.parse(
    JSON.stringify(
      await getServerState(<Web url={url} serverUrl={serverUrl} />, {
        renderToString
      })
    )
  )

  return {
    props: {
      serverState,
      url,
      serverUrl
    }
  }
}
