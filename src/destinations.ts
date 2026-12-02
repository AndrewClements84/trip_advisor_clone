import type { Category, Destination, Place } from './model.ts'

export const london: Destination = { id: 'london', name: 'London', region: 'United Kingdom', lat: 51.5103, lng: -0.1245 }

export const destinations: Destination[] = [
  london,
  { id: 'paris', name: 'Paris', region: 'France', lat: 48.8589, lng: 2.3412 },
  { id: 'rome', name: 'Rome', region: 'Italy', lat: 41.8992, lng: 12.4848 },
  { id: 'amsterdam', name: 'Amsterdam', region: 'Netherlands', lat: 52.3697, lng: 4.8952 },
]

type CityPick = [string, Category, string, number, number, string]
const cityPicks: Record<string, CityPick[]> = {
  london: [
    ['Dishoom Covent Garden', 'restaurants', 'Bombay-style café', 51.51272, -0.12675, '12 Upper St Martin’s Lane'],
    ['The British Museum', 'attractions', 'Museum', 51.51942, -0.12697, 'Great Russell Street'],
    ['The Savoy', 'hotels', 'Hotel', 51.5103, -0.1203, 'Strand'],
    ['The National Gallery', 'attractions', 'Art museum', 51.50893, -0.1283, 'Trafalgar Square'],
    ['Rules', 'restaurants', 'British restaurant', 51.51084, -0.12337, '34–35 Maiden Lane'],
    ['The Langham', 'hotels', 'Hotel', 51.51776, -0.14445, '1c Portland Place'],
    ['Westminster Abbey', 'attractions', 'Historic landmark', 51.49945, -0.12731, '20 Deans Yd'],
    ['The Wolseley', 'restaurants', 'European café and restaurant', 51.50745, -0.14011, '160 Piccadilly'],
    ['The Hoxton, Holborn', 'hotels', 'Hotel', 51.51735, -0.12255, '199–206 High Holborn'],
  ],
  paris: [
    ['Louvre Museum', 'attractions', 'Art museum', 48.86061, 2.33764, 'Rue de Rivoli'],
    ['Bouillon Chartier', 'restaurants', 'French brasserie', 48.87198, 2.34236, '7 Rue du Faubourg Montmartre'],
    ['Le Meurice', 'hotels', 'Hotel', 48.86514, 2.32890, '228 Rue de Rivoli'],
    ['Musée d’Orsay', 'attractions', 'Art museum', 48.86002, 2.32657, '1 Rue de la Légion d’Honneur'],
  ],
  rome: [
    ['Pantheon', 'attractions', 'Ancient landmark', 41.89858, 12.47687, 'Piazza della Rotonda'],
    ['Armando al Pantheon', 'restaurants', 'Roman restaurant', 41.89905, 12.47642, 'Salita de’ Crescenzi 31'],
    ['Hotel de Russie', 'hotels', 'Hotel', 41.91033, 12.47711, 'Via del Babuino 9'],
    ['Trevi Fountain', 'attractions', 'Historic fountain', 41.90093, 12.48330, 'Piazza di Trevi'],
  ],
  amsterdam: [
    ['Rijksmuseum', 'attractions', 'Art museum', 52.36001, 4.88522, 'Museumstraat 1'],
    ['The Pantry', 'restaurants', 'Dutch restaurant', 52.36375, 4.88557, 'Leidsekruisstraat 21'],
    ['Pulitzer Amsterdam', 'hotels', 'Hotel', 52.37132, 4.88386, 'Prinsengracht 323'],
    ['Anne Frank House', 'attractions', 'Historic museum', 52.37522, 4.88466, 'Westermarkt 20'],
  ],
}

export function getCityPicks(destination: Destination): Place[] {
  return (cityPicks[destination.id] ?? []).map(([name, category, detail, lat, lng, address]) => ({
    id: destination.id + ':' + name, name, category, detail, lat, lng, address,
  }))
}
