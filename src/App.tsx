import {
  ArrowRight, ArrowUpRight, BedDouble, Bookmark, CloudSun, Compass, Crosshair, Landmark,
  LoaderCircle, MapPin, Search, Utensils, X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import ExploreMap from './ExploreMap.tsx'
import { destinations, getCityPicks, london } from './destinations.ts'
import { distanceKm, parseSavedPlace, validPoint } from './model.ts'
import type { Destination, Filter, Place, Point } from './model.ts'
import { areaRadiusKm, findDestinations, findPlaces, getWeather, requestError } from './services.ts'
import type { Weather } from './services.ts'
import londonHero from './london-hero.jpg'

const filters = [
  { id: 'all', label: 'All places', icon: Compass },
  { id: 'restaurants', label: 'Restaurants', icon: Utensils },
  { id: 'hotels', label: 'Stays', icon: BedDouble },
  { id: 'attractions', label: 'Things to do', icon: Landmark },
] as const

const storageKey = 'travel-advisor:saved:v1'
const savedLimit = 50

function readSaved(): Place[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    if (Array.isArray(raw)) {
      return raw.slice(0, savedLimit).map(parseSavedPlace).filter((place) => place !== undefined)
    }
  } catch {
    // Private browsing or invalid cached data should not stop exploration.
  }
  return []
}

type Results = { places: Place[]; status: 'picks' | 'loading' | 'live' | 'partial' | 'error'; message?: string }
type SearchState = { status: 'idle' | 'loading' | 'done' | 'error'; matches: Destination[]; message?: string }

function samePlace(a: Place, b: Place): boolean {
  return a.id === b.id || (a.category === b.category && a.name.toLowerCase() === b.name.toLowerCase() && distanceKm(a, b) < 0.12)
}

function PlaceCard({ place, number, selected, saved, select, save }: {
  place: Place; number: number; selected: boolean; saved: boolean; select: () => void; save: () => void
}) {
  const category = filters.find((item) => item.id === place.category)
  const Icon = category?.icon ?? MapPin
  const mapUrl = new URL('https://www.openstreetmap.org/')
  mapUrl.search = new URLSearchParams({ mlat: String(place.lat), mlon: String(place.lng) }).toString()
  mapUrl.hash = 'map=18/' + place.lat + '/' + place.lng

  return (
    <article id={'place-' + number} className={'place-card' + (selected ? ' active' : '')}>
      <button type="button" className="place-select" aria-pressed={selected} onClick={select}>
        <span className={'place-icon ' + place.category}><Icon size={21} aria-hidden="true" /></span>
        <span className="min-w-0">
          <span className="place-tag"><span>{number}</span> {place.detail || category?.label}</span>
          <span className="place-name">{place.name}</span>
          {place.address && <span className="place-address">{place.address}</span>}
        </span>
      </button>
      <button type="button" className="icon-button save-button" aria-pressed={saved}
        aria-label={(saved ? 'Remove ' : 'Save ') + place.name} onClick={save}>
        <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
      </button>
      {selected && (
        <div className="place-actions">
          <a href={mapUrl.href} target="_blank" rel="noopener noreferrer">Open map <ArrowUpRight size={14} aria-hidden="true" /></a>
          {place.website && <a href={place.website} target="_blank" rel="noopener noreferrer">Website <ArrowUpRight size={14} aria-hidden="true" /></a>}
        </div>
      )}
    </article>
  )
}

export default function App() {
  const [destination, setDestination] = useState(london)
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState<SearchState>({ status: 'idle', matches: [] })
  const searchRequest = useRef<AbortController>(null)
  const placeRequest = useRef<AbortController>(null)
  const lastSearch = useRef<{ point: Point; fallback: Place[] }>(null)
  const locationVersion = useRef(0)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState('')
  const [weather, setWeather] = useState<Weather | null | undefined>(undefined)
  const [results, setResults] = useState<Results>(() => ({ places: getCityPicks(london), status: 'picks' }))
  const [filter, setFilter] = useState<Filter>('all')
  const [selectedId, setSelectedId] = useState('')
  const [saved, setSaved] = useState(readSaved)
  const [saveMessage, setSaveMessage] = useState('')
  const [view, setView] = useState<'explore' | 'saved'>('explore')

  useEffect(() => () => {
    searchRequest.current?.abort()
    placeRequest.current?.abort()
    locationVersion.current += 1
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    getWeather(destination, controller.signal).then(
      (next) => { if (!controller.signal.aborted) setWeather(next) },
      () => { if (!controller.signal.aborted) setWeather(null) },
    )
    return () => controller.abort()
  }, [destination])

  async function loadPlaces(point: Point, fallback: Place[] = []) {
    placeRequest.current?.abort()
    const controller = new AbortController()
    placeRequest.current = controller
    lastSearch.current = { point, fallback }
    setResults({ places: fallback, status: 'loading' })
    try {
      const { places, incomplete } = await findPlaces(point, controller.signal)
      if (!controller.signal.aborted) setResults({ places, status: incomplete ? 'partial' : 'live' })
    } catch (error) {
      if (!controller.signal.aborted) setResults({ places: fallback, status: 'error', message: requestError(error) })
    }
  }

  function chooseDestination(next: Destination) {
    locationVersion.current += 1
    setLocating(false)
    setLocationError('')
    searchRequest.current?.abort()
    setSearch({ status: 'idle', matches: [] })
    setQuery('')
    placeRequest.current?.abort()
    lastSearch.current = null
    setDestination({ ...next })
    setWeather(undefined)
    setView('explore')
    setFilter('all')
    setSelectedId('')
    const picks = getCityPicks(next)
    if (picks.length) setResults({ status: 'picks', places: picks })
    else void loadPlaces(next)
  }

  async function submitDestination(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const term = query.trim()
    searchRequest.current?.abort()
    if (term.length < 2) {
      setSearch({ status: 'error', matches: [], message: 'Enter at least two characters.' })
      return
    }
    const featured = destinations.find((city) => city.name.toLowerCase() === term.toLowerCase())
    if (featured) {
      chooseDestination(featured)
      return
    }
    const controller = new AbortController()
    searchRequest.current = controller
    setSearch({ status: 'loading', matches: [] })
    try {
      const matches = await findDestinations(term, controller.signal)
      if (!controller.signal.aborted) setSearch({ status: 'done', matches })
    } catch (error) {
      if (!controller.signal.aborted) setSearch({ status: 'error', matches: [], message: requestError(error) })
    }
  }

  function locate() {
    const request = ++locationVersion.current
    setLocationError('')
    if (!navigator.geolocation) {
      setLocationError('This browser doesn’t support location. Try searching for a destination.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request !== locationVersion.current) return
        const point = validPoint(Number(coords.latitude.toFixed(3)), Number(coords.longitude.toFixed(3)))
        if (point) chooseDestination({ ...point, id: 'nearby', name: 'Near me', region: '' })
        else {
          setLocating(false)
          setLocationError('Your location couldn’t be read. Try searching for a destination.')
        }
      },
      (error) => {
        if (request !== locationVersion.current) return
        setLocating(false)
        setLocationError(error.code === 1
          ? 'Location access was declined. You can still search for a destination.'
          : 'Your location couldn’t be found. Try again or search for a destination.')
      },
      { timeout: 8000, maximumAge: 60_000 },
    )
  }

  function toggleSaved(place: Place) {
    setSaveMessage('')
    const exists = saved.some((item) => samePlace(item, place))
    if (!exists && saved.length >= savedLimit) {
      setSaveMessage('Your saved list is full. Remove a place to make room.')
      return
    }
    const next = exists ? saved.filter((item) => !samePlace(item, place)) : [...saved, place]
    setSaved(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      setSaveMessage('Your browser couldn’t keep this change after you close the page.')
    }
  }

  function searchThisArea(point: Point) {
    setView('explore')
    setSelectedId('')
    const fallback = getCityPicks(destination).filter((place) => distanceKm(place, point) <= areaRadiusKm)
    void loadPlaces(point, fallback)
  }

  function changeView(next: 'explore' | 'saved') {
    setView(next)
    setSelectedId('')
  }

  const visible = useMemo(
    () => view === 'saved' ? saved : results.places.filter((place) => filter === 'all' || place.category === filter),
    [view, saved, results.places, filter],
  )
  const selected = visible.find((place) => place.id === selectedId)
  const loading = view === 'explore' && results.status === 'loading'

  return (
    <>
      <a className="skip-link" href="#main">Skip to destination search</a>
      <header className="site-header">
        <div className="page-shell top-bar">
          <a className="wordmark" href="/" aria-label="Travel Advisor home"><span><Compass size={23} aria-hidden="true" /></span>Travel Advisor</a>
          <nav aria-label="Main navigation" className="top-nav">
            <button type="button" className={view === 'explore' ? 'current' : ''} aria-pressed={view === 'explore'} onClick={() => changeView('explore')}>
              <Compass size={16} aria-hidden="true" /> Explore
            </button>
            <button type="button" className={view === 'saved' ? 'current' : ''} aria-pressed={view === 'saved'} onClick={() => changeView('saved')}>
              <Bookmark size={16} aria-hidden="true" /> Saved {saved.length > 0 && <span className="saved-count">{saved.length}</span>}
            </button>
          </nav>
        </div>
      </header>

      <main id="main" className="page-shell">
        <section className="hero" aria-labelledby="hero-title">
          <img src={londonHero} alt="" width="1600" height="533" fetchPriority="high" className="hero-photo" />
          <div className="hero-copy">
            <h1 id="hero-title">Find your next stop.</h1>
            <p>Discover places to eat, stay and explore.</p>
            <div className="search-area">
              <form className="search-form" onSubmit={submitDestination}>
                <Search size={20} aria-hidden="true" />
                <input aria-label="Search for a destination" placeholder="Search for a destination" value={query} maxLength={100}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    if (search.status !== 'idle') {
                      searchRequest.current?.abort()
                      setSearch({ status: 'idle', matches: [] })
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape' && search.status !== 'idle') {
                      searchRequest.current?.abort()
                      setSearch({ status: 'idle', matches: [] })
                    }
                  }} />
                <button type="submit" className="primary-button" disabled={search.status === 'loading'}>
                  {search.status === 'loading' ? 'Searching…' : 'Search'} <ArrowRight size={16} aria-hidden="true" />
                </button>
              </form>
              {search.status !== 'idle' && (
                <div className="search-results">
                  <div className="search-status">
                    <p role="status">{search.status === 'loading' ? 'Finding destinations…' : search.message ??
                      (search.matches.length ? 'Choose a destination' : 'No destinations found. Try a nearby city.')}</p>
                    <button type="button" className="icon-button" aria-label="Close search results" onClick={() => {
                      searchRequest.current?.abort()
                      setSearch({ status: 'idle', matches: [] })
                    }}><X size={17} aria-hidden="true" /></button>
                  </div>
                  {search.matches.length > 0 && (
                    <ul>{search.matches.map((match) =>
                      <li key={match.id}><button type="button" onClick={() => chooseDestination(match)}>
                        <MapPin size={16} aria-hidden="true" /><span><strong>{match.name}</strong>{match.region && <small>{match.region}</small>}</span>
                        <ArrowRight size={16} aria-hidden="true" />
                      </button></li>
                    )}</ul>
                  )}
                </div>
              )}
            </div>
            <button type="button" className="locate-button" disabled={locating} onClick={locate}>
              <Crosshair size={16} aria-hidden="true" /> {locating ? 'Finding your location…' : 'Use my location'}
            </button>
            {locationError && <p role="status" className="location-error">{locationError}</p>}
          </div>
          <span className="hero-caption"><MapPin size={13} aria-hidden="true" /> Westminster, London</span>
        </section>

        <section className="destination-bar" aria-labelledby="destination-heading">
          <div className="min-w-0">
            {view === 'saved' ? (
              <h2 id="destination-heading">Saved places</h2>
            ) : (
              <>
                <h2 id="destination-heading">Explore {destination.name === 'Near me' ? 'nearby' : destination.name}</h2>
                {destination.region && <p className="region"><MapPin size={15} aria-hidden="true" /> {destination.region}</p>}
              </>
            )}
          </div>
          {view === 'explore' && <div className="weather" aria-live="polite">
            <CloudSun size={23} aria-hidden="true" />
            <span>
              {weather ? <><strong>{weather.temp}°C</strong> <span>{weather.label}</span></> :
                weather === null ? 'Weather unavailable' : 'Loading weather…'}
            </span>
          </div>}
        </section>

        <div className="explorer">
          <ExploreMap destination={destination} places={visible} selected={selected} searching={loading}
            onSearch={searchThisArea} onSelect={(place) => {
              setSelectedId(place.id)
              const index = visible.findIndex((item) => item.id === place.id)
              if (index >= 0) document.getElementById('place-' + (index + 1))?.scrollIntoView({ block: 'nearest' })
            }} />

          <section className="places-panel" aria-labelledby="places-heading">
            <div className="places-toolbar">
              <div className="flex items-center justify-between gap-3">
                <h2 id="places-heading">{view === 'saved' ? 'Your shortlist' : 'Places to explore'}</h2>
                <span className="result-count" role="status">{visible.length} {visible.length === 1 ? 'place' : 'places'}</span>
              </div>
              {view === 'explore' && <div className="filters" aria-label="Filter places">
                {filters.map(({ id, label, icon: Icon }) => <button type="button" key={id} aria-pressed={filter === id}
                  onClick={() => { setFilter(id); setSelectedId('') }}>
                  <Icon size={14} aria-hidden="true" /> {label}
                </button>)}
              </div>}
            </div>

            <div className="place-list">
              {loading && <p className="list-notice" role="status"><LoaderCircle size={17} className="motion-safe:animate-spin" aria-hidden="true" /> Finding places near the map centre…</p>}
              {view === 'explore' && (results.status === 'error' || results.status === 'partial') && (
                <div className="list-notice error-note" role="status">
                  <p>{results.status === 'partial' ? 'Some categories couldn’t load.' : results.message}{results.status === 'error' && results.places.length > 0 && ' Showing city picks nearby.'}</p>
                  <button type="button" onClick={() => { if (lastSearch.current) void loadPlaces(lastSearch.current.point, lastSearch.current.fallback) }}>Retry</button>
                </div>
              )}
              {view === 'explore' && results.status === 'picks' && <p className="source-label">City picks</p>}
              {view === 'explore' && (results.status === 'live' || results.status === 'partial') && <p className="source-label">Nearby on OpenStreetMap</p>}
              {saveMessage && <p className="list-notice" role="status">{saveMessage}</p>}
              {visible.length > 0
                ? visible.map((place, index) => <PlaceCard key={place.id} place={place} number={index + 1}
                  selected={selected?.id === place.id} saved={saved.some((item) => samePlace(item, place))}
                  select={() => setSelectedId(selected?.id === place.id ? '' : place.id)} save={() => toggleSaved(place)} />)
                : !loading && (view === 'saved' || results.status !== 'error') && <p className="list-notice">
                  {view === 'saved' ? 'Save places to build your shortlist.' :
                    results.places.length ? 'No places match this category. Try another filter.' : 'No places found nearby. Move the map and search a different area.'}
                </p>}
            </div>
          </section>
        </div>

        <section className="city-links" aria-labelledby="cities-heading">
          <h2 id="cities-heading">Explore a city</h2>
          <div className="city-grid">
            {destinations.map((city) => <button type="button" key={city.id} onClick={() => chooseDestination(city)} aria-pressed={destination.id === city.id && view === 'explore'}>
              <span><strong>{city.name}</strong><small>{city.region}</small></span><ArrowUpRight size={17} aria-hidden="true" />
            </button>)}
          </div>
        </section>
      </main>

      <footer className="page-shell site-footer">
        <span>Travel Advisor</span>
        <span>Places and maps by <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>
          {' · '} Search by <a href="https://github.com/komoot/photon">Photon</a>
          {' · '} Weather by <a href="https://open-meteo.com/">Open-Meteo</a></span>
      </footer>
    </>
  )
}
