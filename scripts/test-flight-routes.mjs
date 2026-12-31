// Run with node --experimental-strip-types scripts/test-flight-routes.mjs
import assert from 'node:assert/strict'
import { flightRoutes } from '../src/lib/flightRoutes.ts'
import { trailPaths } from '../src/data/trailPaths.ts'

// Current /api/trails/list.php worksite IDs. No patrol data needed.
const ids = [3, 6, 9, 15, 18, 21, 24, 27, 45, 51, 66, 84, 87, 93, 96, 126, 132, 135, 153, 165, 168, 171, 177, 192, 195, 198, 201, 204, 207, 216, 225, 240, 243, 249, 252, 264, 267, 270, 273, 276, 285, 294, 297, 300, 303, 306, 309, 312, 318, 324, 330, 333, 336, 339, 342, 345, 348, 351, 354, 357, 360, 363, 400, 403, 406, 409, 412, 415, 418, 421, 424, 427, 430, 433, 436, 439, 442, 445, 448]
let count = 0
for (const id of ids) {
  const routes = flightRoutes(id)
  assert.ok(routes.length, 'No flight for ' + id)
  assert.equal(new Set(routes.map(r => r.label)).size, routes.length)
  for (const { coordinates, miles } of routes) {
    assert.ok(coordinates.length >= 2 && coordinates.length <= 2500, String(id))
    assert.ok(miles > 0.1 && miles < 25, String(id))
    for (const [x, y] of coordinates) {
      assert.ok(x > -106.2 && x < -103.9 && y > 40.2 && y < 41, String(id))
    }
    count++
  }
}
assert.equal(count, 91)
assert.deepEqual(flightRoutes(165)[0].coordinates, trailPaths[165][0])
assert.deepEqual(flightRoutes(99999), [])
assert.equal(flightRoutes(433).length, 2)
assert.ok(flightRoutes(168)[0].miles < 11)
assert.ok(flightRoutes(192)[0].miles < 1.1)
console.log(ids.length, 'worksites,', count, 'flights')
