import {
  InstantSearch,
  SearchBox,
  Hits,
  Highlight,
  DynamicWidgets,
  RefinementList,
  Pagination,
  Stats,
  RangeInput,
  CurrentRefinements,
  Snippet,
  SortBy,
  InstantSearchServerState,
  InstantSearchSSRProvider,
  HierarchicalMenu,
  ToggleRefinement,
  getServerState
} from 'react-instantsearch'
import { renderToString } from 'react-dom/server'

import Client from '@searchkit/instantsearch-client'
import { GetServerSideProps } from 'next'
import { createInstantSearchRouterNext } from 'react-instantsearch-router-nextjs'
import singletonRouter from 'next/router'
import Head from 'next/head'

const hitView = (props: any) => {
  return (
    <div>
      {/* Remote product images from search hits; next/image would need every host allow-listed. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={props.hit.imageURL} alt={props.hit.name} className="hit-image" />
      <h3>
        <Highlight hit={props.hit} attribute="designerName" />
      </h3>
      <p>
        <Highlight hit={props.hit} attribute="name" />
      </p>

      <br />
    </div>
  )
}

const Panel = ({ header, children }: { header: string; children: any }) => (
  <div className="mb-4">
    <h3 className="mb-2">{header}</h3>
    {children}
  </div>
)

type WebProps = {
  serverState?: InstantSearchServerState
  url?: string
  serverUrl?: string
}

export default function Web({ serverState, url, serverUrl }: WebProps) {
  // The server-side render needs an absolute URL; the browser uses a same-origin path
  // (an absolute http:// URL would be blocked as mixed content on the https site).
  const searchClient = Client({
    url: (typeof window === 'undefined' ? serverUrl : '') + '/api/product-search'
  })

  return (
    <InstantSearchSSRProvider {...serverState}>
      <div className="ais-InstantSearch bg-gray-100 h-screen p-4">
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
          <SearchBox />
          <div className="left-panel">
            <Panel header="Categories">
              <HierarchicalMenu
                attributes={['categories_lvl1', 'categories_lvl2', 'categories_lvl3']}
              />
            </Panel>
            <Panel header="Designer Name">
              <RefinementList attribute="designerName" searchable />
            </Panel>
            <Panel header="Price">
              <RangeInput attribute="price" />
            </Panel>
            <ToggleRefinement attribute="outOfStock" label="Out of Stock" />
          </div>
          <div className="right-panel">
            <div className="flex">
              <div className="flex-auto w-full py-2 px-4">
                <Stats />
                <CurrentRefinements />
              </div>
              <div className="flex-none">
                <SortBy
                  items={[
                    { value: 'search-ecommerce', label: 'Relevance' },
                    { value: 'search-ecommerce_price_asc', label: 'Cheapest' },
                    { value: 'search-ecommerce_price_desc', label: 'Most Expensive' }
                  ]}
                />
              </div>
            </div>

            <Hits hitComponent={hitView} />
            <Pagination />
          </div>
        </InstantSearch>
      </div>
    </InstantSearchSSRProvider>
  )
}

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
