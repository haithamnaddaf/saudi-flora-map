import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import test from 'node:test'

// Public source used by DataSaudi's regional map: https://datasaudi.sa/topojson/SA_regions.json
// Reviewed TopoJSON SHA-256: b3d042720ef17b097b213a5185dcfc9062aed951cab15157d3c9481e464b3847.
const bytes = await readFile(new URL('../public/data/saudi-regions.json', import.meta.url))
const regions = JSON.parse(bytes)
const ringsById = new Map(regions.map(region => [region.id,
  region.path.slice(1, -1).split('ZM').map(ring => ring.split(' ').map(point => point.split(',').map(Number))),
]))

// Longitude, latitude probes verified independently against the source using GDAL's TopoJSON driver.
// The DataSaudi numeric codes differ from our existing ISO codes (e.g. Najran is 11 → SA-10).
const probes = [
  ['SA-01', [46.68, 24.71], [47.31, 24.15]], // Riyadh, Al Kharj
  ['SA-02', [39.84, 21.43], [40.42, 21.27]], // Makkah, Taif
  ['SA-03', [39.61, 24.47], [38.06, 24.09]], // Madinah, Yanbu
  ['SA-04', [50.10, 26.44], [49.59, 25.37]], // Dammam, Al Ahsa
  ['SA-05', [43.97, 26.36], [43.99, 26.09]], // Buraydah, Unaizah
  ['SA-06', [41.69, 27.51], [40.94, 28.00]], // Hail, Jubbah
  ['SA-07', [36.57, 28.38], [38.55, 27.62]], // Tabuk, Tayma
  ['SA-08', [41.04, 30.98], [43.49, 29.63]], // Arar, Rafha
  ['SA-09', [42.58, 16.90], [41.99, 16.71]], // Jazan, Farasan Island
  ['SA-10', [44.13, 17.56], [50.00, 19.30]], // Najran, eastward extension
  ['SA-11', [41.47, 20.02], [41.57, 19.86]], // Al Baha, Baljurashi
  ['SA-12', [40.20, 29.97], [37.34, 31.33]], // Sakaka, Al Qurayyat
  ['SA-14', [42.50, 18.22], [42.73, 18.30]], // Abha, Khamis Mushayt
]

function containingRegions([x, y]) {
  const found = []
  for (const [id, rings] of ringsById) {
    let filled = false
    // Same even-odd fill convention as SVG, so holes and islands count separately.
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, ay] = ring[i], [bx, by] = ring[j]
        if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) filled = !filled
      }
    }
    if (filled) found.push(id)
  }
  return found
}

const project = ([lon, lat]) => [130 + (lon - 34.5) * 26, 10 + (32.5 - lat) * 29]

test('every official region, including detached islands and the inner ring in the Farasan archipelago, survives conversion', () => {
  assert.equal(createHash('sha256').update(bytes).digest('hex'), 'ea73739ac74c649b118a3689ab94ef8a83b1300833bada353bd8ffe7ec40f254')
  assert.deepEqual([...ringsById.keys()].sort(), probes.map(([id]) => id))
  for (const [id, ...points] of probes) {
    for (const point of points) assert.deepEqual(containingRegions(project(point)), [id], point.join(', '))
  }
  for (const {id, label} of regions) assert.deepEqual(containingRegions(label), [id], 'Label is outside ' + id)
  assert.equal(ringsById.get('SA-09').length, 153) // 152 positive-area polygons and one inner ring.
  assert.deepEqual(containingRegions(project([42.102159, 16.787116])), [], 'The enclosed area on Farasan must remain a hole')
  assert.deepEqual(containingRegions(project([41.50, 16.75])), [], 'Offshore sea must remain outside the polygons')
})

test('the long horizontal and short vertical eastern edges of Najran both separate the two regions', () => {
  for (const [point, owner] of [
    [[50.00, 19.30], 'SA-10'], [[50.00, 19.40], 'SA-04'],
    [[51.98, 19.15], 'SA-10'], [[52.02, 19.15], 'SA-04'],
  ]) assert.deepEqual(containingRegions(project(point)), [owner])
})

test('all shared region pairs retain coincident boundary segments from the source topology', () => {
  const ownerBySegment = new Map()
  const neighbours = new Set()
  for (const [id, rings] of ringsById) {
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i].join(','), b = ring[(i + 1) % ring.length].join(',')
        if (a === b) continue
        const segment = a < b ? a + '/' + b : b + '/' + a
        const owner = ownerBySegment.get(segment)
        if (owner && owner !== id) neighbours.add([owner, id].sort().join('/'))
        else ownerBySegment.set(segment, id)
      }
    }
  }
  // Unique pairs of regions referencing a common signed arc in the original TopoJSON.
  const expected = {
    '01': ['02','03','04','05','10','14'], '02': ['03','11','14'], '03': ['05','06','07'],
    '04': ['05','08','10'], '05': ['06'], '06': ['07','08','12'], '07': ['12'],
    '08': ['12'], '09': ['14'], '10': ['14'], '11': ['14'],
  }
  const pairs = Object.entries(expected).flatMap(([a, ids]) => ids.map(b => 'SA-' + a + '/SA-' + b))
  assert.deepEqual([...neighbours].sort(), pairs.sort())
})
