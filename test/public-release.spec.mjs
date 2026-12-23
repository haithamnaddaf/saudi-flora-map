import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile, readdir} from 'node:fs/promises'
import {before, test} from 'node:test'
import {JSDOM} from 'jsdom'
import {parseAst} from 'vite'
import {plantViews} from '../reader/src/plant-views.js'

const projectRoot = new URL('../', import.meta.url)
const dist = new URL('dist/', projectRoot)
const referenceData = new URL('public/data/', projectRoot)
const palmUuid = '2e616c6d-d044-4ef3-981c-99b358724605'
const acaciaUuid = '75778c46-c2eb-433b-9880-54a755d54042'
const pilot = new Map([
  [palmUuid, ['palm', 'Phoenix dactylifera']],
  [acaciaUuid, ['acacia', 'Vachellia tortilis']],
  ['bcd2ef39-7f1c-457d-8aa2-ce422c96f17d', ['mangrove', 'Avicennia marina']],
  ['c3437b95-de08-4c35-bdcd-2429b81d3746', ['adenium', 'Adenium obesum']],
  ['0eb38a71-2f5a-494d-890b-2a38b2d95014', ['lavender', 'Lavandula dentata']],
  ['a29bd48b-4cab-4ac9-851d-ef702fb3bdd9', ['prickly-pear', 'Opuntia ficus-indica']],
  ['f4fed0ca-96e4-4b9c-9474-e6e94f619a1a', ['khuzama', 'Horwoodia dicksoniae']],
  ['1617ad40-2151-48db-b580-d7a0088b903a', ['neom', 'Muscari longipes subsp. longipes']],
  ['21a57361-c893-4cc6-b292-78648ca6840d', ['wild-sidr', 'Ziziphus nummularia']],
  ['20dc5b54-4233-4ca2-abf2-5303fe58fe31', ['red-mangrove', 'Rhizophora mucronata']],
])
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
  assert.equal(createHash('sha256').update(snapshot).digest('hex'), '00c3a51f88cb3193d4b689b93fb831f3749dabccbecedc34749e9b82882b4e19')
  const audited = JSON.parse(snapshot)
  const digest = createHash('sha256').update(bytes).digest('hex').slice(0, 16)
  assert.equal(files[0].name, 'public-atlas-' + digest + '.json', 'Aggregate name and exact contents must match')
  assert.equal(files[0].name, 'public-atlas-f188d5999fdb2893.json', 'Match the audited plant measurements and official drawing layer')
  atlas = JSON.parse(bytes)
  assert.deepEqual(atlas.plants, audited.plants)
  assert.deepEqual(atlas.palm, audited.palm)
  const totals = r => r.map(({id, name, total}) => [id, name, total])
  assert.deepEqual(totals(atlas.regions), totals(audited.regions))
  index = await readFile(new URL('index.html', dist), 'utf8')
})

test('the reader build contains only the page, checked aggregate, reader assets, registered plant views and attribution', async () => {
  const entries = await readdir(dist, {withFileTypes: true})
  assert.deepEqual(entries.map(entry => entry.name).sort(), ['BOUNDARIES.txt', 'OFL.txt', 'assets', 'favicon.svg', 'index.html', 'plant-view'])
  assert.ok(entries.every(entry => ['assets', 'plant-view'].includes(entry.name) ? entry.isDirectory() : entry.isFile()))
  const names = new Set(assets.map(file => file.name))
  for (const file of assets) {
    assert.ok(file.isFile(), 'Unexpected build directory or symlink: ' + file.name)
    assert.ok(atlasFilename.test(file.name) || /^[A-Za-z0-9_-][A-Za-z0-9._-]*\.(?:js|css|woff2)$/.test(file.name), 'Unapproved asset: ' + file.name)
    assert.doesNotMatch(file.name, /(?:manage|editor|spatial|evidence|importer|workbook|template|source-?map)/i)
  }
  for (const ext of ['.js', '.css', '.woff2']) assert.ok(assets.some(file => file.name.endsWith(ext)), 'Missing reader asset type: ' + ext)
  for (const [output, original] of [
    ['BOUNDARIES.txt', 'public/data/SAUDI-REGIONS.txt'], ['OFL.txt', 'node_modules/@fontsource/ibm-plex-sans-arabic/LICENSE'], ['favicon.svg', 'public/favicon.svg'],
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
    const official = new Set(['https://datasaudi.sa/ar'])
    for (const link of doc.querySelectorAll('a[href]')) {
      const href = link.getAttribute('href')
      assert.ok(href.startsWith('#') || official.has(href), 'Unexpected public page link: ' + href)
    }
  } finally { dom.window.close() }

  const sources = [index, await readFile(new URL('plant-view/orbit.js', dist), 'utf8')]
  for (const asset of assets.filter(file => /\.(?:css|js)$/.test(file.name))) {
    sources.push(await readFile(new URL('assets/' + asset.name, dist), 'utf8'))
  }
  for (const source of sources) {
    assert.doesNotMatch(source, /manage\.html|saudi-flora-editor-map|saudi-flora-map:overrides|\.xlsx\b|(?:governorates\.v1|catalog\.v2|release-manifest)\.json|(?:["'`/])(?:spatial|plants|templates)\//i)
    assert.doesNotMatch(source, /sourceMappingURL|data:application\/(?:json|zip|octet-stream)|sourceTitle|sourceUrl|placeVerbatim|localityOriginal|publisherRegionOriginal|sourceScientificName|recordUrls|gbif\.org\/occurrence|DATE-KFU22-KHARJ|SA-GOV-/i)
  }
})

test('only the audited UUIDs have a view, and their public media exactly match their source files', async () => {
  assert.deepEqual([...plantViews.keys()].sort(), [...pilot.keys()].sort())
  const viewDir = new URL('plant-view/', dist)
  const originals = new URL('public/plant-view/', projectRoot)
  const landscapeBudgets = new Map([
    ['sidr/wadi-mobile.webp', 250_000],
    ['sidr/wadi-desktop.webp', 650_000],
    ['sidr/wadi-ground.webp', 250_000],
    ['sidr/wadi-ground.jpg', 250_000],
    ['sidr/wadi-fallback.jpg', 300_000],
  ])
  landscapeBudgets.set('garden/wadi-small.webp', 65_000)
  for (const slug of ['sidr', 'palm', 'khuzama']) {
    landscapeBudgets.set('garden/' + slug + '-small.webp', 70_000)
    landscapeBudgets.set('garden/' + slug + '-large.webp', 180_000)
    landscapeBudgets.set('garden/' + slug + '-fallback.png', 90_000)
  }
  const files = ['orbit.js', ...landscapeBudgets.keys()]
  const expectedPaths = ['models/', 'spins/', 'sidr/', 'garden/']
  for (const [uuid, [slug, scientificName]] of pilot) {
    const row = atlas.plants.find(plant => plant.uuid === uuid)
    assert.equal(row.scientificName, scientificName)
    if (!['neom', 'red-mangrove'].includes(slug)) assert.ok(Object.keys(row.coverage).length > 0, 'Missing existing map: ' + uuid)
    assert.equal(plantViews.get(uuid).slug, slug)
    files.push('models/' + slug + '.glb')
  }
  for (const slug of ['palm', 'acacia', 'mangrove', 'adenium', 'lavender']) {
    expectedPaths.push('spins/' + slug + '/')
    for (let frame = 0; frame < 24; frame++) {
      const path = 'spins/' + slug + '/' + String(frame).padStart(2, '0')
      files.push(path + '.webp', path + '.jpg')
    }
  }
  const paths = []
  async function inspectDirectory(relative) {
    for (const entry of await readdir(new URL(relative, viewDir), {withFileTypes: true})) {
      const path = relative + entry.name
      if (entry.isDirectory()) {
        paths.push(path + '/')
        await inspectDirectory(path + '/')
      } else {
        assert.ok(entry.isFile(), 'Unexpected plant view symlink or special entry: ' + path)
        paths.push(path)
      }
    }
  }
  await inspectDirectory('')
  assert.deepEqual(paths.sort(), expectedPaths.concat(files).sort())
  for (const file of files) {
    const bytes = await readFile(new URL(file, viewDir))
    assert.deepEqual(bytes, await readFile(new URL(file, originals)), 'Changed release asset: ' + file)
    if (landscapeBudgets.has(file)) {
      assert.ok(bytes.length <= landscapeBudgets.get(file), 'Landscape asset exceeds its responsive budget: ' + file)
    }
    if (file.endsWith('.webp')) {
      assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
    } else if (file.endsWith('.jpg')) {
      assert.deepEqual([...bytes.subarray(0, 2)], [255, 216])
      if (file.startsWith('spins/')) assert.ok(bytes.length < 50_000, 'Compatibility frame exceeds the mobile budget')
    } else if (file.endsWith('.glb')) {
      assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
      assert.equal(bytes.readUInt32LE(4), 2)
      assert.equal(bytes.readUInt32LE(8), bytes.length)
      const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
      assert.ok(gltf.meshes.length > 0)
      assert.ok(bytes.length <= 2_000_000, 'Model exceeds the mobile size budget: ' + file)
      assert.ok([...gltf.buffers, ...(gltf.images || [])].every(item => item.uri === undefined), 'External model dependency: ' + file)
    }
  }
})

test('archived photographic assets retain their dictionary provenance and previous public URLs', async () => {
  const provenance = await json('docs/plant-viewer-provenance.json', projectRoot)
  assert.equal(provenance.revision, 'photo-1')
  assert.deepEqual(provenance.plants.map(p => p.gallery.length), [4, 2, 4, 4, 3, 4, 4, 2, 4, 3])
  assert.deepEqual(provenance.plants.filter(p => p.featuredDelivery).map(p => p.slug), ['palm', 'acacia', 'mangrove', 'adenium', 'lavender'])
  for (const plant of provenance.plants) {
    assert.equal(plantViews.get(plant.uuid).slug, plant.slug)
    assert.equal(plant.featuredImage, plant.gallery[0].url)
    for (const [index, image] of plant.gallery.entries()) {
      assert.equal(image.order, index + 1)
      assert.equal(new URL(image.url).origin, 'https://siwar.ksaa.gov.sa')
      assert.ok(image.width > 0 && image.height > 0)
      assert.match(image.sha256, /^[a-f0-9]{64}$/)
    }
    if (plant.slug === 'mangrove') assert.match(plant.featuredImageNote, /مولّدة بالذكاء الاصطناعي/)
    if (!plant.featuredDelivery) continue
    for (const format of ['webp', 'jpg']) {
      const seen = new Set()
      for (let i = 0; i < 24; i++) {
        const bytes = await readFile(new URL('plant-view/spins/' + plant.slug + '/' + String(i).padStart(2, '0') + '.' + format, dist))
        const digest = createHash('sha256').update(bytes).digest('hex')
        assert.ok(bytes.length <= (format === 'webp' ? 82_000 : 43_000))
        if (i === 0) assert.equal(digest, plant.featuredDelivery[format].sha256)
        seen.add(digest)
      }
      assert.equal(seen.size, 24, plant.slug + ' has repeated views')
    }
  }
})

test('opening the map page or embedding its widget has no static dependency on the viewer or its media', async () => {
  const viewerFiles = assets.filter(entry => /^plant-viewer-[\w-]+\.js$/.test(entry.name))
  assert.equal(viewerFiles.length, 1, 'The viewer must have a separately loadable module')
  const sidrFiles = assets.filter(entry => /^sidr-viewer-[\w-]+\.js$/.test(entry.name))
  assert.equal(sidrFiles.length, 1, 'The educational view must load separately from ordinary map entries')
  const viewerName = viewerFiles[0].name
  const doc = new JSDOM(index).window.document
  const linked = [...doc.querySelectorAll('script[src], link[href], img[src]')].map(node => node.getAttribute('src') ?? node.getAttribute('href'))
  assert.ok(linked.every(url => !url.includes('plant-view')), 'The initial HTML must not request any viewer resources')
  async function staticImports(entries) {
    const pending = [...entries]
    const imports = new Set()
    while (pending.length) {
      const url = pending.pop()
      if (imports.has(url.href)) continue
      imports.add(url.href)
      const {body} = parseAst(await readFile(url, 'utf8'))
      for (const statement of body) {
        if (['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration'].includes(statement.type) && statement.source) {
          pending.push(new URL(statement.source.value, url))
        }
      }
    }
    return imports
  }
  const page = new URL(doc.querySelector('script[type="module"][src]').getAttribute('src'), dist)
  const widget = new URL('assets/flora-map.js', dist)
  const viewer = new URL('assets/' + viewerName, dist)
  const sidrViewer = new URL('assets/' + sidrFiles[0].name, dist)
  const initial = await staticImports([widget, ...linked.filter(url => url.endsWith('.js')).map(url => new URL(url, dist))])
  for (const url of initial) assert.ok(url !== viewer.href && url !== sidrViewer.href && !url.includes('/plant-view/'), 'Eager viewer import: ' + url)
  const embedded = await staticImports([widget, viewer])
  assert.ok(!embedded.has(page.href), 'The embedded widget and viewer must not execute the standalone page')
  doc.defaultView.close()
})

test('the embedded button follows the loaded UUID and sense, and a late import cannot reopen an old plant', {timeout: 12_000}, async t => {
  const dom = new JSDOM('<html lang="ar" dir="rtl"><body></body></html>', {url: 'https://dictionary.example/entry'})
  const {window} = dom
  const images = []
  function Image() {
    const image = new window.Image()
    images.push(image)
    return image
  }
  for (const [key, value] of Object.entries({
    window, document: window.document, HTMLElement: window.HTMLElement, customElements: window.customElements,
    MutationObserver: window.MutationObserver, CustomEvent: window.CustomEvent, Image,
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, {configurable: true, value})
    t.after(() => { if (original) Object.defineProperty(globalThis, key, original); else delete globalThis[key] })
  }
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  window.HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new window.Event('close'))
  }
  const first = Promise.withResolvers()
  const requests = []
  const modelRequests = []
  t.mock.method(globalThis, 'fetch', async url => {
    if (new URL(url).pathname.endsWith('.glb')) {
      modelRequests.push(new URL(url).href)
      return new Response(null, {status: 503})
    }
    requests.push(new URL(url).pathname)
    return requests.length === 1 ? first.promise : Response.json(atlas)
  })
  await import(new URL('assets/flora-map.js', dist))
  const map = window.document.createElement('saudi-flora-map')
  const trigger = map.shadowRoot.querySelector('.plant-view-trigger')
  const dialog = () => map.shadowRoot.querySelector('dialog[open]')
  function nextState() {
    return new Promise(resolve => {
      function observe(event) {
        if (event.detail.state === 'loading') return
        map.removeEventListener('flora-map:state', observe)
        resolve(event.detail.state)
      }
      map.addEventListener('flora-map:state', observe)
    })
  }
  async function select(uuid, senseId, state) {
    const done = nextState()
    map.setPlant(uuid, senseId)
    assert.equal(trigger.hidden, true, 'Hide immediately on a new selection')
    assert.equal(await done, state)
  }
  try {
    map.setAttribute('uuid', palmUuid)
    let done = nextState()
    window.document.body.append(map)
    await Promise.resolve()
    assert.equal(map.state, 'loading')
    assert.equal(trigger.hidden, true)
    first.resolve(new Response(null, {status: 503}))
    assert.equal(await done, 'error')
    assert.equal(trigger.hidden, true)
    done = nextState()
    map.shadowRoot.querySelector('.retry').click()
    assert.equal(await done, 'ready')
    assert.equal(trigger.hidden, false)
    const staleOpen = map.openPlantView()
    const other = atlas.plants.find(row => !plantViews.has(row.uuid) && Object.keys(row.coverage).length)
    await select(other.uuid, null, 'ready')
    await staleOpen
    assert.equal(trigger.hidden, true)
    assert.equal(dialog(), null)
    assert.equal(images.length, 0)
    for (const uuid of pilot.keys()) {
      const plant = atlas.plants.find(row => row.uuid === uuid)
      const mapped = Object.keys(plant.coverage).length > 0
      await select(uuid, plant.senseId, mapped ? 'ready' : 'empty')
      assert.equal(map.shadowRoot.querySelector('.map-stage').hidden, !mapped)
      assert.equal(trigger.hidden, false)
    }
    assert.equal(images.length, 0, 'Selecting any of the registered plants must not start fetching frames')
    assert.deepEqual(modelRequests, [], 'Map selection must not fetch 3D assets')
    await map.openPlantView()
    assert.ok(dialog())
    assert.match(modelRequests.pop(), /\/red-mangrove\.glb\?/)
    const empty = atlas.plants.find(row => !plantViews.has(row.uuid) && !Object.keys(row.coverage).length)
    await select(empty.uuid, null, 'empty')
    assert.equal(dialog(), null)
    assert.equal(trigger.hidden, true)
    await select(palmUuid, 'incorrect-sense', 'sense_mismatch')
    assert.equal(trigger.hidden, true)
    await select('unknown-uuid', null, 'unknown_uuid')
    assert.equal(trigger.hidden, true)
    await select(null, null, 'empty')
    assert.equal(trigger.hidden, true)
    await select(acaciaUuid, null, 'ready')
    await map.openPlantView()
    assert.ok(dialog())
    assert.equal(images.length, 0)
    assert.equal(dialog().querySelector('figcaption').textContent, 'رسم نباتي تقريبي')
    assert.equal(dialog().querySelector('[data-mode], .pv-tabs'), null)
    assert.equal(window.document.head.querySelector('link[rel="stylesheet"]'), null, 'Embedding must not import standalone page styles')
    assert.deepEqual(modelRequests, [new URL('plant-view/models/acacia.glb?v=photo-1', dist).href], 'Open the 3D model directly from the widget origin')
    done = nextState()
    map.setAttribute('uuid', palmUuid)
    assert.equal(dialog(), null, 'Changing an attribute must close the current viewer immediately')
    assert.equal(trigger.hidden, true)
    assert.equal(await done, 'ready')
    delete window.HTMLDialogElement.prototype.showModal
    await map.openPlantView()
    const portal = window.document.querySelector('[data-flora-modal-portal]')
    assert.ok(portal?.shadowRoot.querySelector('dialog[open]'), 'Without native dialogs the widget opens its accessible portal')
    map.remove()
    assert.equal(dialog(), null)
    assert.equal(portal.isConnected, false)
    assert.equal(trigger.hidden, true)
    assert.ok(requests.length === 2 && requests.every(url => atlasFilename.test(url.split('/').pop())))
  } finally {
    map.remove()
    window.close()
  }
})

test('the published atlas includes every dictionary identity, with regional counts only', async () => {
  const [catalog, geometry, governorates] = await Promise.all([
    json('catalog.v2.json', referenceData), json('saudi-regions.json', referenceData), json('governorates.v1.json', referenceData),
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
