import { useState } from 'react'
import { InstantSearch, Highlight, RefinementList, useHits, useStats } from 'react-instantsearch';
import Client from '@searchkit/instantsearch-client'
import Searchkit from "searchkit"
import { demoBrowserConnection } from "../lib/demo-es"
import Head from "next/head"
import GeoMap from '../components/GeoMap'
import { demoLayout } from '../components/demo/DemoShell'
import { DemoSearchBox, FilterGroup, NoResults, RefinementChips, formatNumber } from '../components/demo/widgets'

const searchkitClient = new Searchkit({
  connection: demoBrowserConnection,
  search_settings: {
    highlight_attributes: ["title"],
    result_attributes: ["title", "description", "states"],
    search_attributes: [{ field: "title", weight: 3 }, "description"],
    facet_attributes: [{ attribute: "states", field: "states.keyword", type: "string"}],
    geo_attribute: "location",
  }
})

const searchClient = Client(searchkitClient);

const apiKey = 'AIzaSyAPSJE7wwwvLb4BkLPx3d5xPMof1wo4xrM';
const endpoint = 'https://maps.googleapis.com/maps/api/js?v=weekly';

const statesOf = (hit) => (Array.isArray(hit.states) ? hit.states.join(', ') : hit.states)

const ParkCard = ({ hit }) => {
  if (!hit) return null
  return (
    <div className="sk-park-card" aria-live="polite">
      <h2>{hit.title}</h2>
      <p className="sk-park-card-states">{statesOf(hit)}</p>
      <p className="sk-park-card-text">{hit.description}</p>
    </div>
  )
}

const ParksCount = () => {
  const { nbHits } = useStats()
  return (
    <section className="sk-toolbar sk-pad">
      <p role="status" className="sk-stats">
        <strong>{formatNumber(nbHits)} {nbHits === 1 ? 'park' : 'parks'}</strong>
      </p>
    </section>
  )
}

const Parks = () => {
  const { items } = useHits()
  const [chosenId, setChosenId] = useState(null)
  // The chosen park while it is still in the results, else the first one.
  const selected = items.find((hit) => hit.objectID === chosenId) || items[0]
  const selectedId = selected?.objectID

  return (
    <>
      <section aria-label="Parks" className="sk-parks-top sk-pad">
        <div className="sk-parks-states">
          <FilterGroup label="State">
            <RefinementList attribute="states" limit={10} />
          </FilterGroup>
        </div>
        <div className="sk-parks-map">
          <div className="sk-map sk-map--parks">
            <GeoMap apiKey={apiKey} endpoint={endpoint} selectedId={selectedId} onSelect={setChosenId} label="Map of national parks" />
          </div>
        </div>
        <ParkCard hit={selected} />
      </section>
      <ParksCount />
      <main className="sk-layout sk-pad">
        <div className="sk-results">
          <RefinementChips />
          <NoResults />
          <div className="sk-parks-grid">
            {items.map((hit) => (
              <button key={hit.objectID} type="button" className="sk-park" aria-pressed={hit.objectID === selectedId} onClick={() => setChosenId(hit.objectID)}>
                <span className="sk-park-name"><Highlight hit={hit} attribute="title" /></span>
                <span className="sk-park-states">{statesOf(hit)}</span>
                <span className="sk-park-text">{hit.description}</span>
              </button>
            ))}
          </div>
        </div>
      </main>
    </>
  )
}

export default function Web() {
    return (
      <>
        <Head>
            <title>Geo Search demo</title>
        </Head>
      <InstantSearch
        indexName="us_parks"
        searchClient={searchClient}
      >
        <DemoSearchBox heading="US national parks" placeholder="Search national parks" />
        <Parks />
      </InstantSearch>
      </>
    );
}

Web.getLayout = demoLayout('parks')
