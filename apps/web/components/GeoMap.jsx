import { useEffect, useRef, useState } from 'react'
import { useGeoSearch } from 'react-instantsearch'

// Loads the Google Maps JavaScript API once per page.
let googleMapsPromise = null
function loadGoogleMaps(apiKey, endpoint) {
  if (window.google?.maps) return Promise.resolve(window.google)
  if (!googleMapsPromise) {
    googleMapsPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = `${endpoint}&key=${apiKey}`
      script.async = true
      script.onload = () => resolve(window.google)
      script.onerror = () => {
        googleMapsPromise = null
        reject(new Error('Failed to load Google Maps'))
      }
      document.head.appendChild(script)
    })
  }
  return googleMapsPromise
}

// Round pins: red with a white ring, and the selected one larger, yellow with a dark ring.
function pinIcon(google, selected) {
  return {
    path: google.maps.SymbolPath.CIRCLE,
    scale: selected ? 11 : 7,
    fillColor: selected ? '#FFE45C' : '#E4572E',
    fillOpacity: 1,
    strokeColor: selected ? '#16181D' : '#FFFFFF',
    strokeWeight: selected ? 4 : 2
  }
}

// Renders a Google map whose markers are the geo hits of the current InstantSearch index.
// Moving the map refines the results to the visible bounds.
//
// Give it `height` for a fixed height, or leave it out to fill a sized parent. With `onSelect`,
// clicking a marker reports that hit's objectID; `selectedId` highlights a marker.
export default function GeoMap({ apiKey, endpoint, height, selectedId, onSelect, label }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const markersRef = useRef(new Map())
  // The map fires `idle` after our own moves (creating the map, fitting bounds). Those must not
  // refine the results, or every later search would look like a map move.
  const ignoreIdleRef = useRef(true)
  const [google, setGoogle] = useState(null)
  const { items, refine, isRefinedWithMap } = useGeoSearch({})

  // Latest-value refs read by the map's listeners and the markers effect. Synced in an
  // effect (declared before those effects, so it runs first) rather than written during render.
  const refineRef = useRef(refine)
  const isRefinedWithMapRef = useRef(isRefinedWithMap)
  const onSelectRef = useRef(onSelect)
  const selectedIdRef = useRef(selectedId)
  useEffect(() => {
    refineRef.current = refine
    isRefinedWithMapRef.current = isRefinedWithMap
    onSelectRef.current = onSelect
    selectedIdRef.current = selectedId
  })

  useEffect(() => {
    let cancelled = false
    loadGoogleMaps(apiKey, endpoint)
      .then((g) => {
        if (!cancelled) setGoogle(g)
      })
      .catch((error) => console.error(error))
    return () => {
      cancelled = true
    }
  }, [apiKey, endpoint])

  useEffect(() => {
    if (!google || mapRef.current || !containerRef.current) return
    const map = new google.maps.Map(containerRef.current, {
      center: { lat: 0, lng: 0 },
      zoom: 3,
      mapTypeControl: false,
      streetViewControl: false
    })
    map.addListener('idle', () => {
      if (ignoreIdleRef.current) {
        ignoreIdleRef.current = false
        return
      }
      const bounds = map.getBounds()
      if (!bounds) return
      const ne = bounds.getNorthEast()
      const sw = bounds.getSouthWest()
      refineRef.current({
        northEast: { lat: ne.lat(), lng: ne.lng() },
        southWest: { lat: sw.lat(), lng: sw.lng() }
      })
    })
    mapRef.current = map
  }, [google])

  useEffect(() => {
    if (!google || !mapRef.current) return
    markersRef.current.forEach((marker) => marker.setMap(null))
    markersRef.current = new Map()
    const geoHits = items.filter((hit) => hit._geoloc)
    geoHits.forEach((hit) => {
      const selected = hit.objectID === selectedIdRef.current
      const marker = new google.maps.Marker({
        position: { lat: hit._geoloc.lat, lng: hit._geoloc.lng },
        map: mapRef.current,
        title: hit.title || hit.name,
        icon: pinIcon(google, selected),
        zIndex: selected ? 2 : 1
      })
      marker.addListener('click', () => onSelectRef.current?.(hit.objectID))
      markersRef.current.set(hit.objectID, marker)
    })
    // Fit the map to the results when they change for a non-map reason (a search or filter).
    // When the user moved the map, the results are refined to the map's bounds, so keep the view.
    if (!isRefinedWithMapRef.current() && geoHits.length > 0) {
      const bounds = new google.maps.LatLngBounds()
      geoHits.forEach((hit) => bounds.extend({ lat: hit._geoloc.lat, lng: hit._geoloc.lng }))
      ignoreIdleRef.current = true
      mapRef.current.fitBounds(bounds)
    }
  }, [google, items])

  // Restyle the markers when the selection changes, without rebuilding them or moving the map.
  useEffect(() => {
    if (!google) return
    markersRef.current.forEach((marker, id) => {
      const selected = id === selectedId
      marker.setIcon(pinIcon(google, selected))
      marker.setZIndex(selected ? 2 : 1)
    })
  }, [google, selectedId, items])

  return (
    <div
      ref={containerRef}
      role={label ? 'region' : undefined}
      aria-label={label}
      style={height != null ? { height } : undefined}
    />
  )
}
