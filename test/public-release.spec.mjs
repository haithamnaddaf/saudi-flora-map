import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile, readdir} from 'node:fs/promises'
import {before, test} from 'node:test'
import {JSDOM} from 'jsdom'

const projectRoot = new URL('../', import.meta.url)
const dist = new URL('dist/', projectRoot)
const referenceData = new URL('public/data/', projectRoot)
const palmUuid = '2e616c6d-d044-4ef3-981c-99b358724605'
const acaciaUuid = '75778c46-c2eb-433b-9880-54a755d54042'
const indexUrl = 'https://reader.example/'
const atlasFilename = /^public-atlas-[a-f0-9]{16}\.json$/
const exactKeys = (value, expected) => assert.deepEqual(Object.keys(value).sort(), [...expected].sort())
const json = async (file, directory) => JSON.parse(await readFile(new URL(file, directory), 'utf8'))
let assets, atlas, index

before(async () => {
  assets = await readdir(new URL('assets/', dist), {withFileTypes: true})
  const files = assets.filter(file => atlasFilename.test(file.name))
  assert.equal(files.length, 1, 'A single hashed aggregate must be present in the public build')
  const bytes = await readFile(new URL('assets/' + files[0].name, dist))
  const snapshot = await readFile(new URL('reader/data/atlas.v2.0.2.json', projectRoot))
  assert.deepEqual(bytes, snapshot, 'The reader must use the reviewed public atlas without modification')
  const digest = createHash('sha256').update(bytes).digest('hex').slice(0, 16)
  assert.equal(files[0].name, 'public-atlas-' + digest + '.json', 'Aggregate name and exact contents must match')
  atlas = JSON.parse(bytes)
  index = await readFile(new URL('index.html', dist), 'utf8')
})

test('the reader build contains only the page, checked aggregate, reader assets and attribution', async () => {
  const entries = await readdir(dist, {withFileTypes: true})
  assert.deepEqual(entries.map(entry => entry.name).sort(), ['BOUNDARIES.txt', 'OFL.txt', 'assets', 'favicon.svg', 'index.html'])
  assert.ok(entries.every(entry => entry.name === 'assets' ? entry.isDirectory() : entry.isFile()))
  const names = new Set(assets.map(file => file.name))
  for (const file of assets) {
    assert.ok(file.isFile(), 'Unexpected build directory or symlink: ' + file.name)
    assert.ok(atlasFilename.test(file.name) || /^[A-Za-z0-9_-][A-Za-z0-9._-]*\.(?:js|css|woff2)$/.test(file.name), 'Unapproved asset: ' + file.name)
    assert.doesNotMatch(file.name, /(?:manage|editor|spatial|evidence|importer|workbook|template|source-?map)/i)
  }
  for (const ext of ['.js', '.css', '.woff2']) assert.ok(assets.some(file => file.name.endsWith(ext)), 'Missing reader asset type: ' + ext)
  for (const [output, original] of [
    ['BOUNDARIES.txt', 'public/data/BOUNDARIES.txt'], ['OFL.txt', 'node_modules/@fontsource/ibm-plex-sans-arabic/LICENSE'], ['favicon.svg', 'public/favicon.svg'],
  ]) {
    assert.deepEqual(await readFile(new URL(output, dist)), await readFile(new URL(original, projectRoot)), 'Unexpected contents of ' + output)
  }
  const dom = new JSDOM(index, {url: indexUrl})
  try {
    const doc = dom.window.document
    assert.equal(doc.documentElement.lang, 'ar')
    assert.equal(doc.documentElement.dir, 'rtl')
    assert.ok(doc.querySelector('saudi-flora-map'))
    assert.ok(doc.querySelector('script[type="module"][src]'))
    assert.equal(doc.querySelector('saudi-flora-editor-map, [local-preview], input[type="file"]'), null)
    for (const linked of doc.querySelectorAll('script[src], link[href], img[src]')) {
      const url = new URL(linked.getAttribute('src') ?? linked.getAttribute('href'), indexUrl)
      assert.equal(url.origin, new URL(indexUrl).origin, 'External script, stylesheet or image')
      assert.ok(url.pathname === '/favicon.svg' || url.pathname.startsWith('/assets/') && names.has(url.pathname.slice('/assets/'.length)), 'Unshipped resource: ' + url.pathname)
    }
    const official = new Set(['https://www.geoboundaries.org/', 'https://www.openstreetmap.org/copyright'])
    for (const link of doc.querySelectorAll('a[href]')) {
      const href = link.getAttribute('href')
      assert.ok(href.startsWith('#') || official.has(href), 'Unexpected public page link: ' + href)
    }
  } finally { dom.window.close() }

  const sources = [index]
  for (const asset of assets.filter(file => /\.(?:css|js)$/.test(file.name))) {
    sources.push(await readFile(new URL('assets/' + asset.name, dist), 'utf8'))
  }
  for (const source of sources) {
    assert.doesNotMatch(source, /manage\.html|saudi-flora-editor-map|saudi-flora-map:overrides|\.xlsx\b|(?:governorates\.v1|catalog\.v2|release-manifest)\.json|(?:["'`/])(?:spatial|plants|templates)\//i)
    assert.doesNotMatch(source, /sourceMappingURL|data:application\/(?:json|zip|octet-stream)|sourceTitle|sourceUrl|placeVerbatim|localityOriginal|publisherRegionOriginal|sourceScientificName|recordUrls|gbif\.org\/occurrence|DATE-KFU22-KHARJ|SA-GOV-/i)
  }
})

test('the published atlas includes every dictionary identity, with regional counts only', async () => {
  const [catalog, geometry, governorates] = await Promise.all([
    json('catalog.v2.json', referenceData), json('regions.v1.json', referenceData), json('governorates.v1.json', referenceData),
  ])
  exactKeys(atlas, ['schemaVersion', 'plants', 'regions', 'palm'])
  assert.equal(atlas.schemaVersion, 1)
  const identities = new Map(catalog.plants.map(plant => [plant.uuid, plant]))
  const areas = new Map(geometry.map(region => [region.id, region]))
  const totals = new Map()
  for (const region of atlas.regions) {
    exactKeys(region, ['id', 'name', 'path', 'label', 'total'])
    const {id, name, path, label, total} = region
    assert.ok(!totals.has(id))
    assert.deepEqual({id, name, path, label}, areas.get(id))
    assert.equal(total, governorates.filter(unit => unit.regionId === id && !unit.isRegionalCapital).length)
    totals.set(id, total)
  }
  assert.equal(totals.size, 13)
  let mapped = 0, withGovernorates = 0
  for (const plant of atlas.plants) {
    exactKeys(plant, ['uuid', 'senseId', 'name', 'scientificName', 'coverage'])
    const identity = identities.get(plant.uuid)
    assert.ok(identity, plant.uuid)
    for (const key of ['senseId', 'name', 'scientificName']) assert.equal(plant[key], identity[key])
    identities.delete(plant.uuid)
    const counts = Object.entries(plant.coverage)
    for (const [regionId, count] of counts) {
      assert.ok(totals.has(regionId) && Number.isSafeInteger(count) && count >= 0 && count <= totals.get(regionId))
    }
    if (counts.length) mapped++
    if (counts.some(([, count]) => count > 0)) withGovernorates++
  }
  assert.equal(identities.size, 0)
  assert.deepEqual([atlas.plants.length, mapped, withGovernorates], [1482, 798, 559])
})

test('acacia preserves all five coverage cases and the palm census remains separate', () => {
  const acacia = atlas.plants.find(plant => plant.uuid === acaciaUuid)
  assert.deepEqual(['SA-01', 'SA-03', 'SA-07', 'SA-05', 'SA-04'].map(id => acacia.coverage[id]), [1, 3, 4, 0, undefined])
  exactKeys(atlas.palm, ['uuid', 'year', 'counts'])
  exactKeys(atlas.palm.counts, atlas.regions.map(region => region.id))
  assert.equal(atlas.palm.uuid, palmUuid)
  assert.equal(atlas.palm.year, 2024)
  const palm = atlas.plants.find(plant => plant.uuid === palmUuid)
  assert.deepEqual([palm.coverage['SA-05'], palm.coverage['SA-01']], [12, 20])
  assert.equal(atlas.palm.counts['SA-05'], 10_867_246)
  assert.equal(Object.values(atlas.palm.counts).reduce((sum, count) => sum + count), 37_565_146)
})
