import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

// The evidence snapshot is immutable. Join its measurement denominators to the
// display layer by ISO code, never by array order or the source's statistical code.
export async function withSaudiRegions(atlas) {
  const source = new URL('../public/data/saudi-regions.json', import.meta.url)
  const borders = JSON.parse(await readFile(source, 'utf8'))
  const measurements = new Map(atlas.regions.map(region => [region.id, region]))
  assert.equal(measurements.size, 13)
  assert.equal(borders.length, 13)
  const regions = borders.map(({ id, name, path, label }) => {
    const value = measurements.get(id)
    assert.equal(value?.name, name, 'Unmatched Saudi region ' + id)
    measurements.delete(id)
    return { id, name, path, label, total: value.total }
  })
  assert.equal(measurements.size, 0)
  return { ...atlas, regions }
}
