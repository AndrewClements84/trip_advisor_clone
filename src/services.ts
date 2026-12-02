import { cleanText, distanceKm, record, safeWebsite, validPoint } from './model.ts'
import type { Category, Destination, Place, Point } from './model.ts'

export type Weather = { temp: number; label: string }

class ServiceError extends Error {}

async function fetchJson(url: URL, signal: AbortSignal, timeout = 9000): Promise<unknown> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(timeout)]),
      credentials: 'omit',
    })
    if (response.status === 429) throw new ServiceError('The data service is busy. Please try again in a moment.')
    if (!response.ok) throw new Error('Request failed')
    return await response.json() as unknown
  } catch (error) {
    if (signal.aborted || error instanceof ServiceError) throw error
    throw new ServiceError('The data service couldn’t respond. Please try again.')
  }
}

export function requestError(error: unknown): string {
  return error instanceof ServiceError ? error.message : 'Something went wrong. Please try again.'
}

export function parseDestinations(value: unknown): Destination[] {
  const { features } = record(value)
  if (!Array.isArray(features)) throw new ServiceError('The search service returned an unexpected response.')
  const destinations = new Map<string, Destination>()
  for (const item of features.slice(0, 12)) {
    const feature = record(item)
    const coordinates = record(feature.geometry).coordinates
    if (!Array.isArray(coordinates)) continue
    const point = validPoint(coordinates[1], coordinates[0])
    const properties = record(feature.properties)
    const name = cleanText(properties.name) || cleanText(properties.city)
    if (!name || !point) continue
    const region = [...new Set([properties.city, properties.state, properties.country].map((value) => cleanText(value)).filter((part) => part && part !== name))].join(', ')
    const id = 'search:' + point.lat.toFixed(4) + ',' + point.lng.toFixed(4)
    destinations.set(id, { ...point, name, region, id })
  }
  return [...destinations.values()]
}

export async function findDestinations(query: string, signal: AbortSignal): Promise<Destination[]> {
  const url = new URL('https://photon.komoot.io/api/')
  url.search = new URLSearchParams({ q: query, limit: '6', lang: 'en' }).toString()
  return parseDestinations(await fetchJson(url, signal))
}

const searchTypes = [
  { category: 'restaurants', query: 'restaurant', tag: 'amenity:restaurant', detail: 'Restaurant' },
  { category: 'hotels', query: 'hotel', tag: 'tourism:hotel', detail: 'Hotel' },
  { category: 'attractions', query: 'museum', tag: 'tourism:museum', detail: 'Museum' },
] as const

export const areaRadiusKm = 1.6

export function parsePlaces(value: unknown, category: Category, centre: Point): Place[] {
  const { features } = record(value)
  if (!Array.isArray(features)) throw new ServiceError('The places service returned an unexpected response.')
  const kind = searchTypes.find((entry) => entry.category === category)
  const places = new Map<string, Place>()

  for (const item of features.slice(0, 14)) {
    const feature = record(item)
    const fields = record(feature.properties)
    if (kind?.tag !== cleanText(fields.osm_key) + ':' + cleanText(fields.osm_value)) continue
    const coords = record(feature.geometry).coordinates
    if (!Array.isArray(coords)) continue
    const point = validPoint(coords[1], coords[0])
    const name = cleanText(fields.name)
    if (!point || !name || distanceKm(point, centre) > areaRadiusKm) continue

    const id = 'osm:' + cleanText(fields.osm_type, 8) + ':' + String(fields.osm_id)
    if (!/^(osm:[NWR]:)[1-9]\d*$/.test(id)) continue
    const street = [cleanText(fields.housenumber), cleanText(fields.street)].filter(Boolean).join(' ')
    const address = [street, cleanText(fields.city)].filter(Boolean).join(', ')
    places.set(id, { ...point, id, name, category, detail: kind.detail, address, website: safeWebsite(fields.website) })
  }
  return [...places.values()]
}

type PlaceSearch = { places: Place[]; incomplete: boolean }
const placesCache = new Map<string, { updated: number; places: Place[] }>()

export async function findPlaces(point: Point, signal: AbortSignal): Promise<PlaceSearch> {
  const location = validPoint(Number(point.lat.toFixed(3)), Number(point.lng.toFixed(3)))
  if (!location) throw new ServiceError('Choose a valid location on the map.')
  const { lat, lng } = location
  const key = lat + ',' + lng
  const cached = placesCache.get(key)
  if (cached && Date.now() - cached.updated < 5 * 60_000) return { places: cached.places, incomplete: false }

  const delta = areaRadiusKm / 110
  const deltaLng = delta / Math.max(0.01, Math.cos(lat * Math.PI / 180))
  const box = [Math.max(-180, lng - deltaLng), Math.max(-90, lat - delta), Math.min(180, lng + deltaLng), Math.min(90, lat + delta)]
  const results = await Promise.allSettled(searchTypes.map(async ({ category, query, tag }) => {
    const url = new URL('https://photon.komoot.io/api/')
    url.search = new URLSearchParams({
      q: query, osm_tag: tag, limit: '12', lang: 'en', lat: String(lat), lon: String(lng),
      bbox: box.map((edge) => edge.toFixed(5)).join(','),
    }).toString()
    return parsePlaces(await fetchJson(url, signal), category, location)
  }))

  const success = results.filter((result) => result.status === 'fulfilled')
  if (!success.length) {
    const first = results[0]
    throw first?.status === 'rejected' ? first.reason : new ServiceError('The places service is temporarily unavailable.')
  }
  const places = success.flatMap((result) => result.value).sort((a, b) => distanceKm(a, location) - distanceKm(b, location))
  const incomplete = success.length < searchTypes.length
  if (!signal.aborted && !incomplete) {
    placesCache.delete(key)
    placesCache.set(key, { updated: Date.now(), places })
    if (placesCache.size > 20) {
      const oldest = placesCache.keys().next().value
      if (oldest !== undefined) placesCache.delete(oldest)
    }
  }
  return { places, incomplete }
}

function weatherLabel(code: number): string {
  if (code === 0) return 'Clear'
  if (code < 3) return 'Partly cloudy'
  if (code === 3) return 'Overcast'
  if (code < 50) return 'Fog'
  if (code < 60) return 'Drizzle'
  if (code < 70) return 'Rain'
  if (code < 80) return 'Snow'
  if (code < 83) return 'Rain showers'
  if (code < 90) return 'Snow showers'
  return 'Thunderstorms'
}

export async function getWeather(point: Point, signal: AbortSignal): Promise<Weather> {
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({
    latitude: point.lat.toFixed(2), longitude: point.lng.toFixed(2),
    current: 'temperature_2m,weather_code', temperature_unit: 'celsius',
  }).toString()
  const { temperature_2m: temp, weather_code: code } = record(record(await fetchJson(url, signal, 6500)).current)
  if (typeof temp !== 'number' || !Number.isFinite(temp) || typeof code !== 'number' || !Number.isFinite(code)) {
    throw new ServiceError('Weather is temporarily unavailable.')
  }
  return { temp: Math.round(temp), label: weatherLabel(code) }
}
