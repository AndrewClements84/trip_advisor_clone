import { deepEqual, equal, throws } from 'node:assert/strict'
import { test } from 'node:test'
import { parseSavedPlace, safeWebsite } from '../src/model.ts'
import { parseDestinations, parsePlaces } from '../src/services.ts'

const london = { lat: 51.51, lng: -0.12 }

test('destination parsing drops partial and invalid results', () => {
  const valid = { geometry: { coordinates: [-2.36, 51.38] }, properties: { name: 'Bath', state: 'England', country: 'United Kingdom' } }
  deepEqual(parseDestinations({ features: [null, valid, valid, { ...valid, geometry: { coordinates: [263, 0] } }] }), [
    { id: 'search:51.3800,-2.3600', name: 'Bath', region: 'England, United Kingdom', lat: 51.38, lng: -2.36 },
  ])
  throws(() => parseDestinations({ features: null }), /unexpected response/i)
})

test('place parsing deduplicates results and checks category, distance and URLs', () => {
  const feature = (id: number, lat: number, name: string, osmValue = 'hotel') => ({
    properties: { osm_id: id, osm_type: 'W', osm_key: 'tourism', osm_value: osmValue, name, street: 'The Strand', website: 'javascript:alert(1)' },
    geometry: { coordinates: [-0.12, lat] },
  })
  const places = parsePlaces({ features: [
    feature(12, 51.513, 'The Inn'), feature(12, 51.513, 'The Inn'),
    feature(15, 51.51, 'Not a hotel', 'museum'), feature(16, 54, 'Too far'),
  ] }, 'hotels', london)
  deepEqual(places.map(({ id, category, address, website }) => [id, category, address, website]), [
    ['osm:W:12', 'hotels', 'The Strand', undefined],
  ])
})

test('an empty area and an upstream failure remain distinguishable', () => {
  deepEqual(parsePlaces({ features: [] }, 'hotels', london), [])
  throws(() => parsePlaces({ error: 'query timed out' }, 'hotels', london), /unexpected response/i)
  throws(() => parsePlaces(null, 'hotels', london), /unexpected response/i)
})

test('saved legacy data and outbound URLs are validated', () => {
  equal(safeWebsite('data:text/html,test'), undefined)
  equal(safeWebsite('https://user:password@example.com/'), undefined)
  equal(safeWebsite('https://example.com'), 'https://example.com/')
  equal(parseSavedPlace({ id: 'bad', name: 'Invalid', lat: 51, lng: -1, category: 'other' }), undefined)
  equal(parseSavedPlace({ id: 'good', name: 'Valid', lat: 51, lng: -1, category: 'hotels', website: 'javascript:alert(1)' })?.website, undefined)
})
