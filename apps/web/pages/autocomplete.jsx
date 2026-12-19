import { autocomplete, getAlgoliaResults, getAlgoliaFacets } from '@algolia/autocomplete-js'
import React, { createElement, Fragment, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import client from '@searchkit/instantsearch-client'
import Head from 'next/head'
import { demoLayout } from '../components/demo/DemoShell'
import { formatNumber } from '../components/demo/widgets'

// React 19 removed ReactDOM.render; keep one root per container for autocomplete's renderer
const roots = new WeakMap()
function render(element, container) {
  let root = roots.get(container)
  if (!root) {
    root = createRoot(container)
    roots.set(container, root)
  }
  root.render(element)
}

// The client uses the site's /api/search route (imdb_movies), which holds the Elasticsearch connection.
const autocompleteClient = client({
  url: '/api/search'
})

// needed for the autocomplete client to work
autocompleteClient.transporter = {
  headers: {
    'x-algolia-application-id': 'NULL',
    'x-algolia-api-key': 'NULL'
  }
}

const TYPE_LABELS = { movie: 'Movie', episode: 'Episode', series: 'Series', game: 'Game' }

function SourceHeader({ title }) {
  return <span className="aa-SourceHeaderTitle">{title}</span>
}

function createSources(query) {
  return [
    {
      sourceId: 'titles',
      getItems() {
        return getAlgoliaResults({
          searchClient: autocompleteClient,
          queries: [
            {
              indexName: 'imdb_movies',
              query,
              params: {
                query,
                hitsPerPage: 6
              }
            }
          ]
        })
      },
      getItemInputValue({ item }) {
        return item.title
      },
      templates: {
        header() {
          return <SourceHeader title="Titles" />
        },
        item({ item, components }) {
          return (
            <>
              <span>
                <components.Highlight hit={item} attribute="title" />
              </span>
              {TYPE_LABELS[item.type] && <span className="aa-ItemSide">{TYPE_LABELS[item.type]}</span>}
            </>
          )
        },
        noResults() {
          return 'No titles match that. Try “the”, “boys” or “star”.'
        }
      }
    },
    {
      sourceId: 'actors',
      getItems() {
        return getAlgoliaFacets({
          searchClient: autocompleteClient,
          queries: [
            {
              indexName: 'imdb_movies',
              facet: 'actors',
              params: {
                facetName: 'actors',
                facetQuery: query,
                maxFacetHits: query ? 5 : 3
              }
            }
          ]
        })
      },
      getItemInputValue({ item }) {
        return item.label
      },
      templates: {
        header() {
          return <SourceHeader title="Actors" />
        },
        item({ item, components }) {
          return (
            <>
              <span>
                <components.Highlight hit={item} attribute="label" />
              </span>
              <span className="aa-ItemSide">
                {formatNumber(item.count)} {item.count === 1 ? 'title' : 'titles'}
              </span>
            </>
          )
        }
      }
    }
  ]
}

// The title the active suggestion points at: the active title, or else the first title shown.
// An active actor keeps the previous preview.
function previewFrom(state, previous) {
  const titles = state.collections.find((c) => c.source.sourceId === 'titles')?.items ?? []
  const active = state.collections
    .flatMap((c) => c.items.map((item) => ({ item, sourceId: c.source.sourceId })))
    .find(({ item }) => item.__autocomplete_id === state.activeItemId)
  if (active) return active.sourceId === 'titles' ? active.item : previous
  return titles[0] ?? previous
}

function Preview({ hit }) {
  if (!hit) return null
  return (
    <aside aria-label="Preview" className="sk-ac-preview">
      {/* Remote poster images from search hits; next/image would need every host allow-listed. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {hit.poster && <img src={hit.poster} alt="" className="sk-poster" />}
      <div className="sk-ac-preview-body">
        <h2>{hit.title}</h2>
        {Array.isArray(hit.actors) && hit.actors.length > 0 && (
          <p className="sk-ac-preview-actors">{hit.actors.join(', ')}</p>
        )}
        {hit.plot && <p className="sk-ac-preview-plot">{hit.plot}</p>}
      </div>
    </aside>
  )
}

export default function AutocompletePage() {
  const containerRef = useRef(null)
  const panelRef = useRef(null)
  const [preview, setPreview] = useState(null)

  useEffect(() => {
    if (!containerRef.current || !panelRef.current) {
      return undefined
    }

    const search = autocomplete({
      container: containerRef.current,
      // Render the suggestions in the page, below the search box, rather than as a dropdown,
      // and never switch to the full-screen "detached" mode on small screens.
      panelContainer: panelRef.current,
      detachedMediaQuery: 'not all',
      placeholder: 'Start typing a title or actor',
      openOnFocus: true,
      autoFocus: true,
      renderer: { createElement, Fragment, render },
      getSources: ({ query }) => createSources(query),
      onStateChange({ state }) {
        setPreview((previous) => previewFrom(state, previous))
      }
    })

    return () => {
      search.destroy()
    }
  }, [])

  return (
    <>
      <Head>
        <title>Autocomplete demo</title>
      </Head>
      <section className="sk-search sk-pad">
        <h1 className="sk-eyebrow">Autocomplete for IMDB movies</h1>
        <div ref={containerRef} className="sk-autocomplete" />
      </section>
      <main className="sk-ac-layout sk-pad">
        <div ref={panelRef} className="sk-ac-panel" />
        <Preview hit={preview} />
      </main>
    </>
  )
}

AutocompletePage.getLayout = demoLayout('autocomplete')
