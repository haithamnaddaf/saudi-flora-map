import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import test from 'node:test'
import {regionalCoverage} from '../reader/src/regional-coverage.js'

const regions = [{id: 'A', name: 'القصيم'}, {id: 'B', name: 'تبوك'}]
const governorates = [
  ...Array.from({length: 6}, (_, i) => ({id: 'county-' + i, regionId: 'A', isRegionalCapital: false})),
  {id: 'seat', regionId: 'A', isRegionalCapital: true},
  {id: 'another-county', regionId: 'B', isRegionalCapital: false},
]
const coverage = (countyIds, regionIds = []) => regionalCoverage(regions, governorates, {
  governorates: countyIds.map(id => ({id})), regions: regionIds.map(id => ({id})),
})

test('each region counts distinct documented governorates against its own mapped governorates', () => {
  const result = coverage(['county-0', 'county-0', 'seat', 'another-county', 'unknown'], ['A'])
  const qassim = result.get('A')
  assert.deepEqual([qassim.band, qassim.count, qassim.total], ['low', 1, 6])
  assert.equal(qassim.detail, 'قليل الانتشار، ١ من ٦ محافظات')
  assert.match(qassim.label, /^القصيم،.*١ من أصل ٦/)
  assert.deepEqual([result.get('B').band, result.get('B').count, result.get('B').total], ['high', 1, 1])
})

test('a region-only observation or regional seat supports the outline without claiming a governorate', () => {
  const empty = coverage([]).get('A')
  assert.equal(empty.band, 'none')
  assert.equal(empty.count, 0)
  assert.equal(empty.detail, 'لا تتوفر بيانات')
  assert.match(empty.label, /لا تتوفر بيانات/)
  const explicitRegion = coverage([], ['A']).get('A')
  assert.deepEqual(coverage(['seat']).get('A'), explicitRegion)
  assert.equal(explicitRegion.band, 'regional')
  assert.equal(explicitRegion.detail, 'وجود النبات موثّق في المنطقة، والمحافظة غير محددة')
  assert.equal(explicitRegion.count, 0)
  assert.equal(explicitRegion.total, 6)
  assert.match(explicitRegion.label, /مدى الانتشار غير محدد.*وجود النبات موثّق.*المحافظة غير محددة/)
  assert.equal(coverage(['unmapped']).get('A').band, 'none')
  const noDenominator = regionalCoverage(regions, [], {governorates: [], regions: [{id: 'A'}]})
  assert.equal(noDenominator.get('A').band, 'regional')
  assert.equal(noDenominator.get('B').band, 'none')
})

test('exactly one third is medium and exactly two thirds is high', () => {
  const keys = governorates.slice(0, 6).map(row => row.id)
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(count => coverage(keys.slice(0, count)).get('A').band),
    ['none', 'low', 'medium', 'medium', 'high', 'high', 'high'])
})

test('the regional view retains every named plant map in the release and requires a resolved place', async () => {
  async function read(path) { return JSON.parse(await readFile(new URL('../' + path, import.meta.url), 'utf8')) }
  const [currentRegions, currentGovernorates, report] = await Promise.all([
    read('public/data/regions.v1.json'), read('public/data/governorates.v1.json'), read('docs/named-place-coverage.json'),
  ])
  let mapped = 0
  for (const plant of report.plants) {
    const entries = [...regionalCoverage(currentRegions, currentGovernorates, plant).values()]
    const available = entries.some(entry => entry.band !== 'none')
    assert.equal(available, plant.regions.length > 0 || plant.governorates.length > 0, plant.uuid)
    assert.ok(entries.every(entry => entry.count <= entry.total), plant.uuid)
    if (available) mapped++
  }
  assert.equal(mapped, report.counts.withAnyNameMap)
})
