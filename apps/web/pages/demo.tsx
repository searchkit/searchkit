import {
  InstantSearch,
  Highlight,
  DynamicWidgets,
  RefinementList,
  Pagination,
  RangeInput,
  Snippet,
  InstantSearchServerState,
  InstantSearchSSRProvider,
  useHits,
  useMenu
} from 'react-instantsearch'
import { getServerState } from 'react-instantsearch'
import { renderToString } from 'react-dom/server'
import Head from 'next/head'

import Client from '@searchkit/instantsearch-client'
import Searchkit from 'searchkit'
import { config } from '../lib/movies-config'
import { GetServerSideProps } from 'next'
import { createInstantSearchRouterNext } from 'react-instantsearch-router-nextjs'
import singletonRouter from 'next/router'
import { demoLayout } from '../components/demo/DemoShell'
import {
  DemoSearchBox,
  DemoStats,
  FilterGroup,
  FiltersButton,
  NoResults,
  RefinementChips,
  SortControl,
  formatNumber,
  useFiltersPanel
} from '../components/demo/widgets'

const TYPE_LABELS: Record<string, string> = {
  movie: 'Movies',
  episode: 'Episodes',
  series: 'Series',
  game: 'Games'
}

// The `type` facet as a row of tabs above the results.
function TypeTabs() {
  const { items, refine } = useMenu({ attribute: 'type' })
  const selected = items.find((item) => item.isRefined)
  const total = items.reduce((sum, item) => sum + item.count, 0)

  return (
    <div role="group" aria-label="Type" className="sk-tabs">
      <button
        type="button"
        className="sk-tab"
        aria-pressed={!selected}
        onClick={() => selected && refine(selected.value)}
      >
        All
        {!selected && <span className="sk-tab-count">{formatNumber(total)}</span>}
      </button>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          className="sk-tab"
          aria-pressed={item.isRefined}
          onClick={() => refine(item.value)}
        >
          {TYPE_LABELS[item.value] ?? item.label}
          <span className="sk-tab-count">{formatNumber(item.count)}</span>
        </button>
      ))}
    </div>
  )
}

function MovieHits() {
  const { items } = useHits<any>()

  return (
    <ol className="sk-grid sk-grid--movies">
      {items.map((hit) => (
        <li key={hit.objectID} className="sk-card">
          {/* Remote poster images from search hits; next/image would need every host allow-listed. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={hit.poster} alt="" className="sk-poster" loading="lazy" />
          <h2 className="sk-card-title">
            <Highlight hit={hit} attribute="title" />
          </h2>
          {Array.isArray(hit.actors) && hit.actors.length > 0 && (
            <p className="sk-card-meta">{hit.actors.slice(0, 2).join(', ')}</p>
          )}
          {hit.plot && (
            <p className="sk-card-text">
              <Snippet hit={hit} attribute="plot" />
            </p>
          )}
        </li>
      ))}
    </ol>
  )
}

type WebProps = {
  serverState?: InstantSearchServerState
  url?: string
}

const searchkitClient = new Searchkit(config)
const searchClient = Client(searchkitClient)

export default function Web({ serverState, url }: WebProps) {
  const filters = useFiltersPanel()

  return (
    <InstantSearchSSRProvider {...serverState}>
      <Head>
        <title>Searchkit Demo</title>
      </Head>
      <InstantSearch
        indexName="imdb_movies"
        searchClient={searchClient}
        routing={{
          router: createInstantSearchRouterNext({
            singletonRouter,
            serverUrl: url
          })
        }}
      >
        <DemoSearchBox heading="IMDB movies" placeholder="Search movies" />
        <section className="sk-toolbar sk-pad">
          <TypeTabs />
          <div className="sk-toolbar-actions">
            <DemoStats noun={['result', 'results']} />
            <FiltersButton expanded={filters.expanded} onToggle={filters.toggle} />
            <SortControl
              items={[
                { value: 'imdb_movies', label: 'Relevance' },
                { value: 'imdb_movies_rated_desc', label: 'Highly rated movies' }
              ]}
            />
          </div>
        </section>
        <main className="sk-layout sk-pad" data-filters={filters.state}>
          <aside id="sk-filters" aria-label="Filters" className="sk-filters">
            {/* Facets and their order come from the query rules in lib/movies-config.ts.
                `type` is left out here: it is shown as the tabs above. */}
            <DynamicWidgets
              fallbackComponent={FallbackComponent}
              facets={[]}
              transformItems={(attributes) => attributes.filter((a) => a !== 'type')}
            >
              <FilterGroup label="Actors">
                <RefinementList
                  attribute="actors"
                  searchable={true}
                  limit={10}
                  searchablePlaceholder="Search actors"
                />
              </FilterGroup>
              <FilterGroup label="Rated">
                <RefinementList attribute="rated" limit={10} />
              </FilterGroup>
              <FilterGroup label="Metascore">
                <RangeInput
                  attribute="metascore"
                  translations={{ separatorElementText: 'to', submitButtonText: 'Go' }}
                />
              </FilterGroup>
              <FilterGroup label="IMDb rating">
                <RangeInput
                  attribute="imdbrating"
                  translations={{ separatorElementText: 'to', submitButtonText: 'Go' }}
                />
              </FilterGroup>
            </DynamicWidgets>
          </aside>
          <div className="sk-results">
            <RefinementChips labels={{ metascore: 'Metascore', imdbrating: 'IMDb rating' }} />
            <NoResults />
            <MovieHits />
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

Web.getLayout = demoLayout('movies')

function FallbackComponent({ attribute }: { attribute: string }) {
  return (
    <FilterGroup label={attribute}>
      <RefinementList attribute={attribute} />
    </FilterGroup>
  )
}

export const getServerSideProps: GetServerSideProps<WebProps> = async function getServerSideProps({
  req
}) {
  const protocol = req.headers.referer?.split('://')[0] || 'https'
  const url = `${protocol}://${req.headers.host}${req.url}`
  // JSON round-trip drops `undefined` values (e.g. clickAnalytics), which Next.js cannot serialize.
  const serverState = JSON.parse(
    JSON.stringify(
      await getServerState(<Web url={url} />, {
        renderToString
      })
    )
  )

  return {
    props: {
      serverState,
      url
    }
  }
}
