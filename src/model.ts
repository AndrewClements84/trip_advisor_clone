export type Point = { lat: number; lng: number }
export type Destination = Point & { name: string; region: string; id: string }

export const categories = ['restaurants', 'hotels', 'attractions'] as const
export type Category = (typeof categories)[number]
export type Filter = Category | 'all'

export type Place = Point & {
  id: string
  name: string
  category: Category
  detail: string
  address?: string
  website?: string
}

export function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? value as Record<string, unknown> : {}
}

export function cleanText(value: unknown, length = 120): string {
  return typeof value === 'string' ? value.trim().slice(0, length) : ''
}

export function validPoint(lat: unknown, lng: unknown): Point | undefined {
  if (typeof lat !== 'number' || typeof lng !== 'number') return
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return
  return { lat, lng }
}

export function safeWebsite(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 2048) return
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href
  } catch {
    // Some contributed OSM links are invalid or only available over HTTP.
  }
}

export function parseSavedPlace(value: unknown): Place | undefined {
  const item = record(value)
  const point = validPoint(item.lat, item.lng)
  const id = cleanText(item.id, 100)
  const name = cleanText(item.name)
  const category = categories.find((option) => option === item.category)
  if (!point || !id || !name || !category) return
  return {
    ...point, id, name, category, detail: cleanText(item.detail),
    address: cleanText(item.address, 180) || undefined, website: safeWebsite(item.website),
  }
}

export function distanceKm(a: Point, b: Point): number {
  const radians = Math.PI / 180
  const latitude = Math.sin((b.lat - a.lat) * radians / 2)
  const longitude = Math.sin((b.lng - a.lng) * radians / 2)
  const haversine = latitude ** 2 + Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * longitude ** 2
  return 12_742 * Math.asin(Math.sqrt(Math.min(1, haversine)))
}
