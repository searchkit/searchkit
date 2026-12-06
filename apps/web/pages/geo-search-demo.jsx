import { InstantSearch, Hits, RefinementList } from 'react-instantsearch';
import Client from '@searchkit/instantsearch-client'
import Head from "next/head"
import GeoMap from '../components/GeoMap'

// Search settings and the Elasticsearch connection live in the /api/geo-search route.
const searchClient = Client({ url: '/api/geo-search' });

const apiKey = 'AIzaSyAPSJE7wwwvLb4BkLPx3d5xPMof1wo4xrM';
const endpoint = 'https://maps.googleapis.com/maps/api/js?v=weekly';

const hitView = (props) => {
  return (
    <div>
      <h2>{props.hit.title}</h2>      
      <p>{props.hit.description}</p>
    </div>
  )
}

export default function Web() {
    return (
      <div className="ais-InstantSearch bg-gray-100 h-screen p-4">
        <Head>
            <title>Geo Search demo</title>
        </Head>
      <InstantSearch
        indexName="us_parks"
        searchClient={searchClient}
      >
        <GeoMap apiKey={apiKey} endpoint={endpoint} height={500} />

        <div className="left-panel p-4">
          <RefinementList attribute="states" />
        </div>
        <div className="right-panel">
          <Hits hitComponent={hitView}/>
        </div>
      </InstantSearch>
      </div>
    );
}
