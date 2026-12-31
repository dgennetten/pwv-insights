import { trailGeoData } from '../data/trailGeoData.ts'
import { trailPaths } from '../data/trailPaths.ts'
import additional from '../data/flyoverPaths.json' with { type: 'json' }

type Point = [number, number]
type Line = Point[]
export interface FlightRoute { label: string; coordinates: Line; miles: number }

const supplemental: Record<string, number[][]> = additional

function metres([lng, lat]: Point, [x, y]: Point) {
  return Math.hypot((lng - x) * 111320 * Math.cos(lat * Math.PI / 180), (lat - y) * 111040)
}

function nearest(line: Line, point: Point) {
  let index = 0
  for (let i = 1; i < line.length; i++) {
    if (metres(line[i], point) < metres(line[index], point)) index = i
  }
  return index
}

// Each itinerary follows mapped geometry. Keep branches separate and fail closed
// if refreshing the OSM export changes the order or endpoints of the segments.
export function flightRoutes(id: number): FlightRoute[] {
  const routes: FlightRoute[] = []
  const extra = (key: string | number) => supplemental[key] as Line
  // Signed one-based segment numbers. Negative means fly in reverse.
  function part(n: number, site = id): Line {
    const line = trailPaths[site]?.[Math.abs(n) - 1] ?? []
    return n < 0 ? [...line].reverse() : line
  }
  function add(label: string, ...pieces: (number | Line)[]) {
    const coordinates: Line = []
    let length = 0
    for (const piece of pieces) {
      const line = typeof piece === 'number' ? part(piece) : piece
      if (!line?.length) return
      for (const [index, point] of line.entries()) {
        const last = coordinates[coordinates.length - 1]
        if (last) {
          const gap = metres(last, point)
          if (!Number.isFinite(gap) || gap > (index === 0 ? 45 : 850)) return
          if (gap < 0.1) continue
          length += gap
        }
        coordinates.push(point)
      }
    }
    if (length > 0) routes.push({ label, coordinates, miles: length / 1609.344 })
  }
  const route = (...parts: (number | Line)[]) => add('Mapped route', ...parts)
  // Split at a junction rather than flying across the intervening hillside.
  function toJunction(line: Line, junction: Point) {
    if (!line.length || !junction) return []
    return line.slice(0, nearest(line, junction) + 1)
  }

  switch (id) {
    case 3: route(3, 2); break
    case 6: {
      const lower = part(-3), upper = part(-1)
      if (lower.length && upper.length) {
        const start = nearest(upper, lower[lower.length - 1])
        route(-7, -6, -5, -4, lower, upper.slice(start))
      }
      break
    }
    case 9: route(-5, -2, -4, -6, -7, -3, -1); break
    case 21: route(1); break
    case 24: route(-1); break
    case 27: route(part(5, 418)); break
    case 45: route(-2, -1); break
    case 66: route(part(2, 400)); break
    case 87: route(-2, -3, -4, -5, -1); break
    case 96: route(6, 4, 5, 7, -8); break
    case 126:
      add('West loop', 1, -4, 5, 2, 3)
      add('East loop', 1, 6, 5, 2, 3)
      break
    case 135: route(-2, -1); break
    case 153: route(1, 2); break
    case 168: route(-3, -4, -2); break
    case 171: route(3, 1, 2); break
    case 177: route(3, 2, -1); break
    case 192: route(1); break
    case 195: route(2); break
    case 201: route(-1, -2); break
    case 207: route(-1); break
    case 216: route(1); break
    case 225: route(-2); break
    case 240: route(-1); break
    case 249: route(6, 5, 1, 7, 4); break
    case 264: route(-2); break
    case 276: route(-3, -2, -1); break
    case 285: route(-1); break
    case 294: route(-1); break
    case 300: route(1, 2, 3); break
    case 303: route(part(2, 418)); break
    case 312: route(-3, 2, 4, -5, 1); break
    case 318: route(-1); break
    case 339: route(-4, -3, -2, -1); break
    case 348: route(-1); break
    case 354:
      add('Long Draw Road', extra(id))
      add('Trap Park', part(-1, 294))
      break
    case 400: route(3); break
    case 403: route(-1); break
    case 406:
      add('Mt. McConnel', 6, 2, 5)
      add('Kreutzer Nature Trail', 6, 3, 5)
      break
    case 409:
    case 412: {
      const line = part(2)
      if (!line.length) break
      const pin = trailGeoData[409]
      const split = nearest(line, [pin.lng, pin.lat])
      if (id === 409) route(line.slice(split), -12, 10)
      else route(line.slice(0, split + 1).reverse())
      break
    }
    case 415: route(1, part(1, 6)); break
    case 418:
      add('Camp Lake', -1)
      add('Upper Camp Lake', toJunction(part(-1), part(2)[0]), 2)
      add('Camp Lake Loop', 5)
      break
    case 421:
    case 424: {
      const line = part(1)
      if (!line.length) break
      const pin = trailGeoData[421]
      const split = nearest(line, [pin.lng, pin.lat])
      if (id === 421) route(line.slice(0, split + 1).reverse())
      else route(line.slice(split))
      break
    }
    case 427: route(-2, -3, -5); break
    case 430: route(1, 4); break
    case 433:
      add('Greyrock', -5, -4, -1)
      add('Greyrock Meadows', -5, -4, toJunction(part(-1), part(3)[0]), 3)
      break
    case 436:
      add('Mount Margaret', extra(id))
      add('Divide', extra('divide'))
      break
    case 439:
      add('Lady Moon', 1, 7, 3)
      add('Disappointment Falls', 1, 7, toJunction(part(3), part(2)[0]), 2)
      break
    case 442: route(2); break
    case 445:
      add('Frog Pond', -7, -6, -4)
      add('East Dowdy Lake', 2)
      break
    case 448:
      add('Columbine', toJunction(part(2), part(3)[0]), 3, 6)
      add('North Loop', 2)
      add('Columbine Ridge', 4)
      add('Ridge Loop', 5)
      break
    default:
      if (supplemental[id]) route(extra(id))
      else if (trailPaths[id]?.length === 1) route(1)
  }
  return routes
}
