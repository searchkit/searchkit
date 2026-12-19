import { useEffect, useState } from 'react'
import { InstantSearch, Highlight, RefinementList, RangeInput, HierarchicalMenu, useInfiniteHits, useRange } from 'react-instantsearch';
import Client from '@searchkit/instantsearch-client'
import Head from 'next/head'
import Searchkit from "searchkit"
import { demoBrowserConnection } from "../lib/demo-es"
import GeoMap from '../components/GeoMap'
import { demoLayout } from '../components/demo/DemoShell'
import {
  DemoSearchBox,
  DemoStats,
  FilterGroup,
  FiltersButton,
  NoResults,
  RefinementChips,
  useFiltersPanel
} from '../components/demo/widgets'

const searchkitClient = new Searchkit({
  connection: demoBrowserConnection,
  search_settings: {
    highlight_attributes: ['name'],
    search_attributes: ['name'],
    result_attributes: ['name'],
    facet_attributes: [
      { field: 'price', attribute: 'price', type: 'numeric', nestedPath: 'availabilities' },
      { field: 'region.keyword', attribute: 'region', type: 'string'},
      { field: 'categories_lvl1.keyword', attribute: 'categories_lvl1', type: 'string'},
      { field: 'categories_lvl2.keyword', attribute: 'categories_lvl2', type: 'string'},
    ],
    filter_attributes: [
      { field: 'start', attribute: 'availabilities.start', type: 'date', nestedPath: 'availabilities' },
      { field: 'end', attribute: 'availabilities.end', type: 'date', nestedPath: 'availabilities' }
    ],
    geo_attribute: 'location',
  }
})

// The availability dates are applied by AvailabilityDates, not chosen as facets, so they are
// neither shown as chips nor cleared by "Clear all".
const DATE_ATTRIBUTES = ['availabilities.start', 'availabilities.end']

const defaultAvailabilityDates = ['2023-06-30', '2024-03-01']
const AvailabilityDates = () => {
  const [availabilityDates, setAvailabilityDates] = useState(defaultAvailabilityDates)
  const [startDate, endDate] = availabilityDates
  // Managed numeric refinements (like the price RangeInput). Configure's numericFilters
  // cannot be mixed with them, so the dates are applied through useRange instead.
  const startRange = useRange({ attribute: 'availabilities.start' })
  const endRange = useRange({ attribute: 'availabilities.end' })

  useEffect(() => {
    // refine takes a [min, max] tuple in react-instantsearch v7
    startRange.refine([undefined, new Date(startDate).getTime()])
    endRange.refine([new Date(endDate).getTime(), undefined])
    // Refine only when the dates change: useRange returns a new object every render, so listing
    // startRange/endRange would refine (and re-search) on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate])

  return (
    <div className="sk-dates">
      <label className="sk-date-label">
        Arrive
        <input type="date" className="sk-input"
         value={startDate} onChange={(e) => {
            setAvailabilityDates([e.target.value, endDate])
          }}
         />
      </label>
      <label className="sk-date-label">
        Leave
        <input type="date" className="sk-input"
         value={endDate}
         onChange={(e) => {
            setAvailabilityDates([startDate, e.target.value])
          }}
         />
      </label>
    </div>
  )
}

const searchClient = Client(searchkitClient);

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const formatDate = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : dateFormat.format(date)
}

const Sites = ({ selectedId, onSelect }) => {
  const { items, showMore, isLastPage } = useInfiniteHits()

  return (
    <>
      <ol className="sk-sites">
        {items.map((hit) => {
          const availabilities = hit.inner_hits?.availabilities?.hits?.hits || []
          const selected = hit.objectID === selectedId
          return (
            <li key={hit.objectID} className="sk-site" data-selected={selected}>
              <button type="button" className="sk-site-button" aria-pressed={selected} onClick={() => onSelect(hit.objectID)}>
                <span className="sk-site-name"><Highlight hit={hit} attribute="name" /></span>
                <span className="sk-site-slots">
                  {availabilities.map((availability) => (
                    <span key={availability._id ?? `${availability._source.start}-${availability._source.end}`} className="sk-site-slot">
                      <span>{formatDate(availability._source.start)} to {formatDate(availability._source.end)}</span>
                      <strong>€{availability._source.price}</strong>
                    </span>
                  ))}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
      {!isLastPage && (
        <button type="button" className="sk-button sk-more" onClick={showMore}>Show more sites</button>
      )}
    </>
  )
}

const apiKey = 'AIzaSyAPSJE7wwwvLb4BkLPx3d5xPMof1wo4xrM';
const endpoint = 'https://maps.googleapis.com/maps/api/js?v=weekly';

export default function Web() {
    const filters = useFiltersPanel()
    const [selectedId, setSelectedId] = useState(null)

    return (
      <>
        <Head>
            <title>Camping sites Demo</title>
        </Head>

      <InstantSearch
        indexName="search-camping-sites"
        searchClient={searchClient}
      >
        <DemoSearchBox heading="Camping sites with availability" placeholder="Search camping sites" />
        <section className="sk-toolbar sk-toolbar--fill sk-pad">
          <DemoStats noun={['site', 'sites']} />
          <FiltersButton expanded={filters.expanded} onToggle={filters.toggle} />
        </section>
        <main className="sk-layout sk-pad" data-filters={filters.state}>
          <aside id="sk-filters" aria-label="Filters" className="sk-filters">
            <FilterGroup label="Dates">
              <AvailabilityDates />
            </FilterGroup>
            <FilterGroup label="Price">
              <RangeInput attribute="price" translations={{ separatorElementText: 'to', submitButtonText: 'Go' }} />
            </FilterGroup>
            <FilterGroup label="Region">
              <RefinementList attribute="region" searchable={true} searchablePlaceholder="Search regions" />
            </FilterGroup>
            <FilterGroup label="Category">
              <HierarchicalMenu attributes={['categories_lvl1', 'categories_lvl2']} />
            </FilterGroup>
          </aside>
          <div className="sk-results">
            <RefinementChips labels={{ price: 'Price' }} excludedAttributes={['query', ...DATE_ATTRIBUTES]} />
            <NoResults />
            <Sites selectedId={selectedId} onSelect={setSelectedId} />
          </div>
          <div className="sk-map-column">
            <div className="sk-map sk-map--camping">
              <GeoMap apiKey={apiKey} endpoint={endpoint} selectedId={selectedId} onSelect={setSelectedId} label="Map of camping sites" />
            </div>
          </div>
        </main>
      </InstantSearch>
      </>
    );
}

Web.getLayout = demoLayout('camping')
