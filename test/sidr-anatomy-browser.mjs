import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { chromium, expect, firefox, webkit } from '@playwright/test'
import { preview } from 'vite'
import { sidrScenes, sidrSources } from '../reader/src/sidr-content.js'
import { gardenTreeHotspots } from '../reader/src/garden-tree-hotspots.js'
import { khuzamaHotspots } from '../reader/src/garden-herb-hotspots.js'
import { palmScenes, palmSources, palmFruit } from '../reader/src/palm-anatomy-content.js'
import { khuzamaScenes, khuzamaSources, khuzamaFruit } from '../reader/src/khuzama-anatomy-content.js'

const engine = process.argv[2] ?? 'chromium'
const browsers = { chromium, firefox, webkit, msedge: chromium }
assert.ok(Object.hasOwn(browsers, engine), 'Choose chromium, firefox, webkit or msedge')
const evidenceDir = join(process.env.RUNNER_TEMP ?? tmpdir(), 'flora-viewer-evidence', engine)
const sidr = '93d8965c-96bf-4874-887d-09f126d12a8c'
const species = '27ba4959-9004-42dd-b039-6900d272bc14'
const unarmed = 'e62f4d16-f3a8-428e-bb11-2cdce57e61f7'
const palm = '2e616c6d-d044-4ef3-981c-99b358724605'
const khuzama = 'f4fed0ca-96e4-4b9c-9474-e6e94f619a1a'
const examples = {
  sidr: { uuid: sidr, scenes: sidrScenes, sources: sidrSources, hotspots: gardenTreeHotspots.sidr },
  palm: { uuid: palm, scenes: palmScenes, sources: palmSources, hotspots: gardenTreeHotspots.palm, fruit: palmFruit },
  khuzama: { uuid: khuzama, scenes: khuzamaScenes, sources: khuzamaSources, hotspots: khuzamaHotspots, fruit: khuzamaFruit },
}
const label = 'استكشف أجزاء السدر الشوكي'
const siwarUrl = 'https://siwar.ksaa.gov.sa/dicts/nabat-test/entry/?id=' + sidr
const ncvcUrl = 'https://ncvc.gov.sa/ar/digitalKnowledge/PlantDiversity/Pages/Ziziphus-spina-christi.aspx'
const organs = {
  tree: ['roots', 'trunk', 'branches', 'leaves', 'thorns', 'flowers', 'fruits'],
  root: ['main-root', 'lateral-roots', 'rootlets', 'root-tip', 'root-hairs'],
  stem: ['bark', 'phloem', 'cambium', 'xylem', 'pith'],
  twig: ['shoot', 'node', 'internode', 'bud', 'straight-spine', 'curved-spine'],
  leaf: ['petiole', 'blade', 'veins', 'margin'],
  flower: ['pedicel', 'sepals', 'petals', 'filaments', 'anthers', 'nectary', 'ovary', 'style', 'stigma', 'ovules'],
  corolla: ['petal-1', 'petal-2', 'petal-3', 'petal-4', 'petal-5'],
  fruit: ['skin', 'pulp', 'stone', 'seeds'],
  seed: ['coat', 'cotyledons', 'plumule', 'radicle'],
}
const anatomyAsset = path => /(?:sidr|anatomy|garden)[^/]*\.(?:m?js|css|json|glb|bin)$|\/(?:sidr|anatomy|garden)\//i.test(path)
const textFor = (scene, id) => sidrScenes[scene].parts.find(part => part.id === id)

let server, browser, origin
before(async () => {
  await mkdir(evidenceDir, { recursive: true })
  server = await preview({ configFile: new URL('../vite.config.js', import.meta.url).pathname,
    preview: { host: '127.0.0.1', port: 0, strictPort: true }, logLevel: 'error' })
  origin = 'http://127.0.0.1:' + server.httpServer.address().port
  browser = await browsers[engine].launch({ channel: engine === 'msedge' ? 'msedge' : undefined,
    executablePath: process.env.FLORA_TEST_BROWSER_EXECUTABLE })
  console.log('Saudi botanical anatomy: ' + engine + ' ' + browser.version())
})
after(async () => {
  try { await browser?.close() } finally { await server?.close() }
})

async function inReader(run, touch = false, viewport = touch ? { width: 390, height: 844 } : { width: 1280, height: 860 }) {
  const context = await browser.newContext({ viewport, hasTouch: touch, locale: 'ar-SA',
    isMobile: touch && engine !== 'firefox', reducedMotion: 'reduce', serviceWorkers: 'block' })
  const assets = [], external = [], errors = []
  try {
    await context.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.origin !== origin) {
        external.push(url.href)
        return route.abort()
      }
      assets.push(url.pathname)
      return route.continue()
    })
    const page = await context.newPage()
    page.on('pageerror', error => errors.push(error.message))
    const dialog = page.locator('dialog.sidr-dialog[open]')
    const canvas = dialog.locator('canvas.sidr-canvas')
    const specimen = slug => dialog.locator('img[data-specimen="' + slug + '"]')
    const photo = specimen('sidr')
    const stage = dialog.locator('.sidr-viewport')
    const ground = dialog.locator('img[data-garden-ground]')
    const plants = dialog.locator('select[data-anatomy-plant]')
    const card = dialog.locator('[data-sidr-card]')
    const glow = dialog.locator('[data-glow]')
    const scenes = dialog.locator('select[data-sidr-scene]')
    const button = act => dialog.locator('button[data-act="' + act + '"]')
    const part = id => dialog.locator('button[data-part="' + id + '"]')
    const widget = page.locator('saudi-flora-map')
    const trigger = page.getByRole('button', { name: label, exact: true })
    const go = async (uuid, anatomy = false) => {
      await page.goto(origin + '/?uuid=' + uuid + (anatomy ? '&view=anatomy' : ''))
      await expect(widget).toHaveAttribute('uuid', uuid)
      await expect(widget.locator('.flora-widget')).toHaveAttribute('aria-busy', 'false')
    }
    await run({ page, context, dialog, stage, ground, canvas, photo, specimen, plants, card, glow, scenes, button, part, widget, trigger, go, assets })
    assert.equal(context.pages().length, 1, 'Merely inspecting anatomy must never open another tab')
    assert.deepEqual(external, [], 'The viewer fetched an external dependency')
    assert.deepEqual(errors, [], 'Uncaught reader errors')
  } finally {
    await context.close()
  }
}

// Read the composited canvas crop, so this also covers WebGL implementations that clear their drawing buffers.
// Downsampled luminance allows every engine to use its native antialiasing without platform golden images.
async function pixels(surface, photograph = false) {
  const overlays = '[data-sidr-card], [data-glow], .sidr-caption { visibility: hidden !important }'
  const png = await surface.screenshot({
    scale: 'css', animations: 'disabled',
    style: photograph ? overlays : overlays +
      '.sidr-viewport :not(canvas) { visibility: hidden !important } .sidr-viewport canvas { visibility: visible !important }',
  })
  return surface.evaluate(async (_surface, encoded) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + encoded
    await img.decode()
    const sample = document.createElement('canvas')
    sample.width = 96
    sample.height = 80
    const ctx = sample.getContext('2d')
    ctx.drawImage(img, 0, 0, sample.width, sample.height)
    const rgba = ctx.getImageData(0, 0, sample.width, sample.height).data
    const luma = []
    for (let i = 0; i < rgba.length; i += 4) luma.push((rgba[i] + 2 * rgba[i + 1] + rgba[i + 2]) >> 2)
    return luma
  }, png.toString('base64'))
}

function changed(before, after) {
  return after.reduce((total, value, i) => total + Number(Math.abs(before[i] - value) > 10), 0)
}
async function visiblyChanged(canvas, before, action) {
  await expect.poll(async () => changed(before, await pixels(canvas)), { message: action + ' must change the model itself' }).toBeGreaterThan(24)
}
async function noCoverage(widget) {
  await expect(widget).toHaveAttribute('data-map-available', 'false')
  await expect(widget.locator('.map-stage')).toBeHidden()
}
async function capture(page, dialog, filename) {
  await dialog.evaluate(el => { el.scrollTop = 0 })
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
  })
  await page.screenshot({ path: join(evidenceDir, filename), scale: 'css', animations: 'disabled' })
}
async function pointerDrag(page, start, dx, dy) {
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  try { await page.mouse.move(start.x + dx, start.y + dy, { steps: 9 }) } finally { await page.mouse.up() }
}
async function point(canvas, rx, ry) {
  await canvas.scrollIntoViewIfNeeded()
  const b = await canvas.boundingBox()
  assert.ok(b?.width > 100 && b.height > 100, 'The canvas did not occupy a visible stage')
  return { x: b.x + b.width * rx, y: b.y + b.height * ry }
}

// The foreground cutouts retain their intrinsic aspect ratios across garden layouts.
async function photographPoint(photo, [u, v]) {
  await photo.scrollIntoViewIfNeeded()
  await photo.evaluate(img => img.decode())
  return photo.evaluate((img, [u, v]) => {
    const bounds = img.getBoundingClientRect()
    return { x: bounds.x + bounds.width * u, y: bounds.y + bounds.height * v }
  }, [u, v])
}

async function expectGarden(specimen, stage, size) {
  const bounds = await stage.boundingBox()
  for (const slug of Object.keys(examples)) {
    const image = specimen(slug)
    await expect(image).toBeVisible()
    await image.evaluate(img => img.decode())
    const box = await image.boundingBox()
    assert.ok(box.width > 30 && box.height > 24, slug + ' must occupy a usable area')
    assert.ok(box.x >= bounds.x - 2 && box.x + box.width <= bounds.x + bounds.width + 2 &&
      box.y >= bounds.y - 2 && box.y + box.height <= bounds.y + bounds.height + 2,
    slug + ' is cropped out of the shared picture')
    assert.ok((await image.evaluate(img => img.currentSrc)).endsWith('/garden/' + slug + '-' + size + '.webp'),
      slug + ' photo must use the correct asset for this viewport')
  }
}

function whiteFraction(sample) {
  return sample.filter(value => value >= 242).length / sample.length
}

async function colorAt(surface, position) {
  const box = await surface.boundingBox()
  const bytes = await surface.screenshot({
    scale: 'css', animations: 'disabled',
    style: '[data-sidr-card], [data-glow] { visibility: hidden !important }',
  })
  return surface.evaluate(async (_el, { image, u, v }) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + image
    await img.decode()
    const sample = document.createElement('canvas')
    sample.width = sample.height = 1
    const context = sample.getContext('2d')
    context.drawImage(img, Math.round(u * img.width) - 1, Math.round(v * img.height) - 1, 3, 3, 0, 0, 1, 1)
    return Array.from(context.getImageData(0, 0, 1, 1).data).slice(0, 3)
  }, { image: bytes.toString('base64'), u: (position.x - box.x) / box.width, v: (position.y - box.y) / box.height })
}

async function pointsAtTerm({card, glow}, position, scene, id, specimen = examples.sidr) {
  const content = specimen.scenes[scene].parts.find(part => part.id === id)
  await expect(card).toBeVisible()
  await expect(glow).toBeVisible()
  await expect(card.locator('[data-part-title]')).toHaveText(content.name)
  await expect(card.locator('[data-part-text]')).toHaveText(content.description)
  await expect(card.locator('[data-sidr-source]')).toHaveAttribute('href', specimen.sources[content.source].url)
  const rect = await glow.boundingBox()
  assert.ok(Math.hypot(rect.x + rect.width / 2 - position.x, rect.y + rect.height / 2 - position.y) < 7,
    'The center of the glow must coincide with the exact pointer location')
  const note = await card.boundingBox()
  const gap = note.y - position.y
  assert.ok(gap >= 20 && gap <= 42, 'The definition must open below the pointer or touch, with room for the glow (gap ' + gap + ')')
  assert.ok(note.x <= position.x + 1 && note.x + note.width >= position.x - 1, 'The card must align horizontally with the indicated organ')
  const viewport = await card.page().viewportSize()
  assert.ok(note.x >= -1 && note.x + note.width <= viewport.width + 1 && note.y >= -1 && note.y + note.height <= viewport.height + 1,
    'The entire definition should remain readable without scrolling away from the part')
}

async function dismissFruitCard({ page, scenes, stage, card, glow, button }, touch) {
  const activate = control => touch ? control.tap() : control.click()
  await activate(button('fruit'))
  await activate(button('peel'))
  await expect(scenes).toHaveValue('fruit')
  await expect(stage).toHaveAttribute('data-layer', '1')
  await expect(card).toBeVisible()
  await expect(glow).toBeVisible()
  await glow.scrollIntoViewIfNeeded()
  const light = await glow.boundingBox()
  const x = light.x + light.width / 2, y = light.y + light.height / 2
  if (touch) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
  await expect(card).toBeHidden()
  await expect(glow).toBeHidden()
  await expect(stage).not.toHaveAttribute('data-over-part', /.*/)
  await expect(stage).toHaveAttribute('data-layer', '1')
  await expect(scenes).toHaveValue('fruit')
}

test('ordinary entry keeps the map empty and opens the anatomy only on request', async () => {
  await inReader(async ({ page, go, dialog, stage, trigger, widget, canvas, photo, ground, specimen, button, assets }) => {
    await go(sidr)
    await expect(trigger).toBeVisible()
    await noCoverage(widget)
    await expect(dialog).toHaveCount(0)
    assert.deepEqual(assets.filter(anatomyAsset), [], 'Lazy model files were loaded with the empty map')
    await trigger.focus()
    await page.keyboard.press('Enter')
    await expect(dialog).toBeVisible()
    assert.ok(await dialog.evaluate(el => el.matches(':modal')), 'This entry must present a native modal dialog')
    await expectGarden(specimen, stage, 'large')
    await expect(button('expand')).toBeFocused()
    await expect(dialog.locator('[data-sidr-card]')).toBeHidden()
    await expect(stage).not.toHaveAttribute('data-over-part', /.*/)
    await ground.evaluate(img => img.decode())
    assert.ok((await ground.evaluate(img => img.currentSrc)).endsWith('/sidr/wadi-ground.webp'))
    assert.ok(assets.some(anatomyAsset), 'Opening the anatomy should fetch its lazy viewer')
    const status = dialog.locator('[data-sidr-status]')
    assert.ok(await status.evaluate(el => el.getAttribute('aria-live') === 'polite' || el.getAttribute('role') === 'status'))
    await capture(page, dialog, 'sidr-tree-first.png')
    await expect(button('rotate-right')).toBeHidden()
    await button('model').focus()
    await page.keyboard.press('Enter')
    await expect(photo).toBeHidden()
    await expect(canvas).toBeVisible()
    const rotated = await pixels(canvas)
    await button('rotate-left').click()
    await visiblyChanged(canvas, rotated, 'Reverse rotation')
    const original = await pixels(canvas)
    await button('rotate-right').focus()
    await page.keyboard.press('Enter')
    await visiblyChanged(canvas, original, 'Keyboard rotation of the actual three-dimensional tree')
    const untilted = await pixels(canvas)
    await dialog.locator('.sidr-viewport').focus()
    await page.keyboard.press('ArrowUp')
    await visiblyChanged(canvas, untilted, 'Tilting with the keyboard on the model')
    const unzoomed = await pixels(canvas)
    await button('zoom-in').click()
    await visiblyChanged(canvas, unzoomed, 'Zoom in')
    const zoomed = await pixels(canvas)
    await button('zoom-out').click()
    await visiblyChanged(canvas, zoomed, 'Zoom out')
    const beforeDrag = await pixels(canvas)
    await pointerDrag(page, await point(canvas, .06, .1), 77, 22)
    await visiblyChanged(canvas, beforeDrag, 'Dragging the empty background')
    const expand = button('expand')
    await expand.click()
    await expect(expand).toHaveAttribute('aria-expanded', 'true')
    await expect(canvas).toBeVisible()
    await expand.click()
    await expect(expand).toHaveAttribute('aria-expanded', 'false')
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(trigger).toBeFocused()
    await noCoverage(widget)
  })
})

test('all nine scenes, definition sources, translations, and individually detachable petals', async () => {
  await inReader(async ({ page, go, dialog, trigger, widget, canvas, scenes, button, part }) => {
    await go(sidr, true)
    await expect(dialog).toBeVisible()
    await noCoverage(widget)
    await expect(scenes).toHaveValue('tree')
    assert.deepEqual((await scenes.locator('option').evaluateAll(els => els.map(el => el.value))).sort(), Object.keys(organs).sort())
    for (const [scene, ids] of Object.entries(organs)) {
      await scenes.selectOption(scene)
      const sceneLabel = await scenes.locator('option:checked').textContent()
      assert.ok((await canvas.getAttribute('aria-label')).includes(sceneLabel), 'Canvas label should identify ' + scene)
      const rendered = await dialog.locator('button[data-part]').evaluateAll(els => els.map(el => el.dataset.part))
      assert.deepEqual(rendered.sort(), [...ids].sort(), 'Incorrect parts in ' + scene)
    }
    await scenes.selectOption('tree')
    await expect(dialog.locator('a[data-entry-link]')).toHaveAttribute('href', siwarUrl)
    assert.ok((await dialog.locator('[data-scene-sources] a').evaluateAll(links => links.map(a => a.href))).includes(ncvcUrl))
    await part('leaves').click()
    const source = dialog.locator('a[data-sidr-source]')
    await expect(source).toBeVisible()
    const leafSource = sidrSources[textFor('tree', 'leaves').source].url
    assert.notEqual(leafSource, siwarUrl, 'A leaf definition needs a general botanical reference')
    await expect(source).toHaveAttribute('href', leafSource)
    await dialog.getByRole('button', { name: /ترجمة الاسم/ }).click()
    const language = dialog.locator('select[data-sidr-language]')
    const translation = dialog.locator('[data-translation]')
    await language.selectOption('en')
    await expect(translation).toBeVisible()
    await expect(translation).toHaveText('Leaves')
    await expect(translation).toHaveAttribute('lang', 'en')
    await language.selectOption('fr')
    await expect(translation).toHaveText('Feuilles')
    await expect(translation).toHaveAttribute('lang', 'fr')
    await part('thorns').click()
    await expect(source).toHaveAttribute('href', sidrSources[textFor('tree', 'thorns').source].url)
    await part('flowers').click()
    await button('detail').click()
    await expect(scenes).toHaveValue('flower')
    await part('petals').click()
    const assembled = await pixels(canvas)
    await button('separate').click()
    await expect(button('separate')).toHaveAttribute('aria-pressed', 'true')
    await expect(part('petals')).toHaveAttribute('data-detached', /.*/)
    await visiblyChanged(canvas, assembled, 'Separating petals')
    await button('separate').click()
    await expect(button('separate')).toHaveAttribute('aria-pressed', 'false')
    await expect(part('petals')).not.toHaveAttribute('data-detached', /.*/)
    await expect.poll(async () => changed(assembled, await pixels(canvas)), { message: 'Petals should return to their assembled positions' }).toBeLessThanOrEqual(24)
    await button('detail').click()
    await expect(scenes).toHaveValue('corolla')
    await part('petal-2').click()
    const wholeCorolla = await pixels(canvas)
    await button('separate').click()
    await expect(part('petal-2')).toHaveAttribute('data-detached', /.*/)
    await expect(dialog.locator('[data-part][data-detached]')).toHaveCount(1)
    await visiblyChanged(canvas, wholeCorolla, 'Detaching one petal from the five-petal corolla')
    await expect(dialog.locator('[data-sidr-status]')).toContainText(await part('petal-2').textContent())
    await capture(page, dialog, 'sidr-corolla-zoom.png')
    const detachedPetal = await pixels(canvas)
    await button('isolate').click()
    await expect(button('isolate')).toHaveAttribute('aria-pressed', 'true')
    assert.ok((await canvas.getAttribute('aria-label')).includes(await part('petal-2').textContent()))
    await visiblyChanged(canvas, detachedPetal, 'Isolating an individual petal')
    await scenes.selectOption('tree')
    await part('fruits').click()
    await button('detail').click()
    await expect(scenes).toHaveValue('fruit')
    await part('seeds').click()
    await button('detail').click()
    await expect(scenes).toHaveValue('seed')
    await part('cotyledons').click()
    await button('separate').click()
    await expect(part('cotyledons')).toHaveAttribute('data-detached', /.*/)
    await button('assemble').click()
    await expect(scenes).toHaveValue('tree')
    await scenes.selectOption('seed')
    await expect(dialog.locator('[data-part][data-detached]')).toHaveCount(0)
    await scenes.selectOption('corolla')
    await expect(dialog.locator('[data-part][data-detached]')).toHaveCount(0)
    await button('close').focus()
    await page.keyboard.press('Space')
    await expect(dialog).toHaveCount(0)
    await expect(trigger).toBeFocused()
  })
})

test('passing over the actual landscape trunk opens an anchored definition and a light at the pointer', async () => {
  await inReader(async ({ page, go, dialog, photo, card, glow, button, part }) => {
    await go(sidr, true)
    const stage = dialog.locator('.sidr-viewport')
    await expect(photo).toBeVisible()
    await expect(card).toBeHidden()
    await expect(glow).toBeHidden()
    const natural = await pixels(stage, true)
    const trunk = await photographPoint(photo, gardenTreeHotspots.sidr.anchors.trunk)
    await page.mouse.move(trunk.x, trunk.y)
    await pointsAtTerm({ card, glow }, trunk, 'tree', 'trunk')
    const bleached = await pixels(stage, true)
    assert.ok(whiteFraction(bleached) > whiteFraction(natural) + .35, 'Hovering must visibly turn the habitat white')
    await capture(page, dialog, 'sidr-trunk-pointer-first.png')
    const sky = await point(stage, .02, .03)
    await page.mouse.move(sky.x, sky.y)
    await expect(glow).toBeHidden()
    await expect(card).toBeHidden()
    await expect(stage).not.toHaveAttribute('data-over-part', /.*/)
    await expect.poll(async () => changed(natural, await pixels(stage, true))).toBeLessThan(28)
    const bark = await photographPoint(photo, gardenTreeHotspots.sidr.anchors.bark)
    await page.mouse.move(bark.x, bark.y)
    await pointsAtTerm({ card, glow }, bark, 'stem', 'bark')
    await page.mouse.move(sky.x, sky.y)
    await expect(card).toBeHidden()
    const leaves = await photographPoint(photo, [.829, .518])
    await page.mouse.move(leaves.x, leaves.y)
    await pointsAtTerm({ card, glow }, leaves, 'tree', 'leaves')
    // A second leafy branch far across the same canopy must keep its card within reach.
    const otherLeaves = await photographPoint(photo, gardenTreeHotspots.sidr.anchors.leaves)
    await page.mouse.move(otherLeaves.x, otherLeaves.y)
    await pointsAtTerm({ card, glow }, otherLeaves, 'tree', 'leaves')
    await page.mouse.move(sky.x, sky.y)
    await expect(card).toBeHidden()
    await part('trunk').click()
    await page.mouse.move(sky.x, sky.y)
    await expect(card).toBeVisible()
    await button('dismiss').click()
    await expect(card).toBeHidden()
    await expect(dialog).toBeVisible()
  })
})

test('opening the fruit exposes actual cut surfaces from peel and pulp through the stone to the seed', async () => {
  await inReader(async ({ page, go, canvas, scenes, dialog, button }) => {
    await go(sidr, true)
    const fruit = button('fruit')
    await expect(fruit).toHaveAccessibleName('افتح ثمرة النبق')
    await fruit.click()
    await expect(scenes).toHaveValue('fruit')
    const forward = button('peel'), back = button('rewind')
    await expect(forward).toBeVisible()
    await expect(back).toBeDisabled()
    await expect(dialog.locator('[data-fruit-photo]')).toHaveAttribute('href', /mewa\.gov\.sa\/.+Sidr\.pdf#page=9$/i)
    const intact = await pixels(canvas)
    let previous = intact
    const layers = []
    for (let step = 0; step < 3; step++) {
      await forward.click()
      await visiblyChanged(canvas, previous, 'Peeling fruit layer ' + (step + 1))
      const selected = dialog.locator('[data-part][aria-pressed="true"]')
      layers.push(await selected.getAttribute('data-part'))
      previous = await pixels(canvas)
    }
    assert.deepEqual(layers, ['pulp', 'stone', 'seeds'], 'Show flesh, hard stone and the separate true seeds in sequence')
    await expect(forward).toBeDisabled()
    await expect(dialog.locator('[data-fruit-photo]')).toHaveAttribute('href', /kisr\.edu\.kw\/.+\.pdf#page=86$/i)
    await capture(page, dialog, 'sidr-seed-exposed-expanded.png')
    for (let step = 0; step < 3; step++) {
      const current = await pixels(canvas)
      await back.click()
      await visiblyChanged(canvas, current, 'Returning a fruit layer')
    }
    await forward.click()
    await button('assemble').click()
    await expect(scenes).toHaveValue('tree')
    await scenes.selectOption('fruit')
    await expect.poll(async () => changed(intact, await pixels(canvas)),
      {message: 'Reset must restore the original intact fruit geometry and camera'}).toBeLessThanOrEqual(24)
  })
})

test('photo and WebGL failures leave all three plant anatomies available with older browser built-ins', async () => {
  await inReader(async ({ context, go, dialog, canvas, photo, scenes, plants, part, card }) => {
    const failed = []
    await context.addInitScript(() => {
      Object.hasOwn = undefined
      Array.prototype.at = undefined
      const getContext = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl' || type === 'webgl2' ? null : getContext.call(this, type, ...args)
      }
    })
    await context.route('**/plant-view/garden/*', route => {
      failed.push(new URL(route.request().url()).pathname)
      return route.abort()
    })
    await go(sidr, true)
    await expect(canvas).toBeVisible()
    await expect(photo).toBeHidden()
    assert.ok(failed.some(path => path.endsWith('.webp')), 'The test must exercise the selected photograph failure')
    assert.ok(failed.some(path => path.endsWith('/sidr-fallback.png')), 'The transparent PNG should be attempted before falling back to geometry')
    await scenes.selectOption('root')
    await part('main-root').click()
    await expect(card.locator('[data-part-title]')).toHaveText(textFor('root', 'main-root').name)
    await expect(dialog.locator('button[data-act="separate"]')).toBeVisible()
    await scenes.selectOption('fruit')
    const initial = await pixels(canvas)
    await dialog.locator('[data-act="peel"]').click()
    await visiblyChanged(canvas, initial, 'The software renderer opening a fruit without WebGL')
    for (const slug of ['palm', 'khuzama']) {
      await plants.selectOption(slug)
      const rotation = dialog.locator('[data-act="rotate-left"]')
      await expect(rotation).toBeVisible()
      await rotation.click()
      await scenes.selectOption('fruit')
      const whole = await pixels(canvas)
      await dialog.locator('[data-act="peel"]').click()
      await visiblyChanged(canvas, whole, 'A cut section of ' + slug + ' without WebGL or WebP')
    }
  })
})

test('the transparent specimen and its landscape remain interactive with image fallbacks', async () => {
  await inReader(async ({ context, page, go, photo, ground, card, glow, dialog, button, assets }) => {
    await context.route('**/plant-view/garden/sidr-*.webp', route => route.abort())
    await context.route('**/plant-view/sidr/wadi-ground.webp', route => route.abort())
    await go(sidr, true)
    await expect.poll(() => photo.evaluate(img => img.currentSrc)).toMatch(/\/sidr-fallback\.png$/)
    await expect.poll(() => ground.evaluate(img => img.currentSrc)).toMatch(/\/wadi-ground\.jpg$/)
    const trunk = await photographPoint(photo, gardenTreeHotspots.sidr.anchors.trunk)
    await page.mouse.move(trunk.x, trunk.y)
    await pointsAtTerm({ card, glow }, trunk, 'tree', 'trunk')
    await button('model').click()
    await expect(photo).toBeHidden()
    await expect(dialog.locator('.sidr-viewport')).toHaveCSS('background-image', /wadi-ground\.jpg/)
    await expect.poll(() => assets.some(file => file.endsWith('/wadi-ground.jpg'))).toBe(true)
  })
})

test('hovering the fruit explains its drawn surface before dragging detaches it, and Assemble restores it', async () => {
  await inReader(async ({ page, go, canvas, scenes, dialog, part, button, card, glow }) => {
    await go(sidr, true)
    await scenes.selectOption('fruit')
    // Find an unoccluded pickable fruit surface using only direct user interactions.
    let surface, selected
    for (const [rx, ry] of [[.5,.5], [.42,.45], [.6,.45], [.35,.53], [.62,.57], [.48,.67]]) {
      const p = await point(canvas, rx, ry)
      await page.mouse.move(p.x, p.y)
      const visible = await card.waitFor({state: 'visible', timeout: 450}).then(() => true, () => false)
      if (!visible) continue
      const title = await card.locator('[data-part-title]').innerText()
      const hit = sidrScenes.fruit.parts.find(organ => organ.name === title)
      assert.ok(hit, 'Hover must identify an actual illustrated surface before clicking')
      await pointsAtTerm({ card, glow }, p, 'fruit', hit.id)
      selected = hit.id
      surface = p
      break
    }
    assert.ok(surface && selected, 'Picking a fruit surface should select its anatomical component')
    const before = await pixels(canvas)
    await pointerDrag(page, surface, 55, -28)
    await expect(part(selected)).toHaveAttribute('data-detached', /.*/)
    await visiblyChanged(canvas, before, 'Dragging the selected fruit part')
    await button('assemble').click()
    await expect(scenes).toHaveValue('tree')
    await scenes.selectOption('fruit')
    await expect(dialog.locator('[data-part][data-detached]')).toHaveCount(0)
  })
})

test('a narrow touch viewport presents an anchored definition on tap and supports direct touch rotation', async () => {
  await inReader(async ({ page, context, go, canvas, photo, stage, specimen, ground, card, glow, scenes, button, part, dialog, trigger, assets }) => {
    await go(sidr)
    await trigger.tap()
    await expect(dialog).toBeVisible()
    await expectGarden(specimen, stage, 'small')
    await expect(card).toBeHidden()
    const trunk = await photographPoint(photo, gardenTreeHotspots.sidr.anchors.trunk)
    assert.ok((await ground.evaluate(img => img.currentSrc)).endsWith('/garden/wadi-small.webp'))
    assert.ok(!assets.some(path => path.endsWith('-large.webp')), 'A narrow phone downloaded a desktop specimen')
    await page.touchscreen.tap(trunk.x, trunk.y)
    await pointsAtTerm({ card, glow }, trunk, 'tree', 'trunk')
    await expect(scenes).toHaveValue('tree')
    await capture(page, dialog, 'sidr-mobile-trunk-first.png')
    await expect(part('trunk')).toHaveAttribute('aria-pressed', 'true')
    const source = card.locator('[data-sidr-source]')
    const destination = new URL(await source.getAttribute('href'))
    const originalSource = destination.href
    destination.hash = ''
    // Keep CI offline, but navigate through the actual source link with an independent deliberate tap.
    await context.route(destination.href, route => route.fulfill({contentType:'text/html', body:'<title>مرجع الجزء</title>'}))
    const [reference] = await Promise.all([page.waitForEvent('popup'), source.tap()])
    await expect(reference).toHaveURL(originalSource)
    await reference.close()
    await button('separate').tap()
    await expect(part('trunk')).toHaveAttribute('data-detached', /.*/)
    await button('assemble').tap()
    await expect(photo).toBeVisible()
    const before = await pixels(stage, true)
    if (engine === 'chromium' || engine === 'msedge') {
      // Playwright exposes taps on every engine. Chromium's input protocol also sends a native multipoint touch stream.
      const session = await context.newCDPSession(page)
      const p = await point(stage, .07, .15)
      try {
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] })
        for (let step = 1; step <= 6; step++) {
          await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
          await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x + step * 11, y: p.y + step * 3 }] })
        }
        await session.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]})
      } finally { await session.detach() }
    } else {
      await button('model').tap()
      const untilted = await pixels(canvas)
      await button('rotate-right').tap()
      await visiblyChanged(canvas, untilted, 'Rotating with the model controls on a phone')
    }
    await expect(photo).toBeHidden()
    await expect(canvas).toBeVisible()
    await visiblyChanged(canvas, before, 'Touch rotation from the photographic scene into the model')
    assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'Touch layout overflows the dialog horizontally')
    await scenes.selectOption('flower')
    await part('nectary').tap()
    await expect(part('nectary')).toHaveAttribute('aria-pressed', 'true')
    await capture(page, dialog, 'sidr-flower-first.png')
    await scenes.selectOption('fruit')
    await part('stone').tap()
    await expect(part('stone')).toHaveAttribute('aria-pressed', 'true')
    await button('expand').tap()
    await expect(button('expand')).toHaveAttribute('aria-expanded', 'true')
    await capture(page, dialog, 'sidr-fruit-expanded.png')
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(scenes).toHaveValue('fruit')
    await expect(part('stone')).toHaveAttribute('aria-pressed', 'true')
    await expect(canvas).toBeVisible()
    assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'The landscape dialog overflows horizontally')
    await part('pulp').tap()
    await expect(card.locator('[data-part-title]')).toHaveText(textFor('fruit', 'pulp').name)
    await expect.poll(() => card.evaluate(el => {
      const card = el.getBoundingClientRect(), dialog = el.closest('dialog').getBoundingClientRect()
      return card.top >= Math.max(0, dialog.top) - 1 && card.bottom <= Math.min(innerHeight, dialog.bottom) + 1
    }), {message: 'Choosing an organ from controls on a short landscape phone must reveal its entire card'}).toBe(true)
    await button('close').tap()
    await expect(dialog).toHaveCount(0)
  }, true)
})

test('the parent species, unarmed variety and unrelated plants never open the shared anatomy', async () => {
  await inReader(async ({ go, widget, dialog, trigger, assets }) => {
    const acacia = '75778c46-c2eb-433b-9880-54a755d54042'
    for (const uuid of [species, unarmed, acacia]) {
      await go(uuid, true)
      await expect(widget).toHaveAttribute('data-map-available', String(uuid === acacia))
      await expect(trigger).toBeHidden()
      await expect(dialog).toHaveCount(0)
    }
    assert.deepEqual(assets.filter(anatomyAsset), [], 'Another entry requested the thorny sidr module')
  })
})

test('both additional entries keep their ordinary model and open the garden on a separate request', async () => {
  await inReader(async ({ go, widget, dialog, plants, assets, specimen, stage, button }) => {
    for (const slug of ['palm', 'khuzama']) {
      const { uuid, sources } = examples[slug]
      const start = assets.length
      await go(uuid)
      await expect(widget.locator('.plant-view-trigger')).toBeVisible()
      await expect(widget.locator('.anatomy-view-trigger')).toBeVisible()
      await expect(dialog).toHaveCount(0)
      assert.deepEqual(assets.slice(start).filter(anatomyAsset), [], 'Opened the map without opening the dissection')
      await widget.locator('.anatomy-view-trigger').click()
      await expect(plants).toHaveValue(slug)
      await expect(dialog.locator('[data-entry-link]')).toHaveAttribute('href', sources.siwar.url)
      await button('close').click()
      await expect(widget.locator('.anatomy-view-trigger')).toBeFocused()
      await go(uuid, true)
      await expect(plants).toHaveValue(slug)
      await expectGarden(specimen, stage, 'large')
      await expect(button('expand')).toBeFocused()
    }
  })
})

test('opening above a stationary mouse does not select an organ until the pointer moves', async () => {
  await inReader(async ({ go, page, dialog, photo, card, glow, trigger, button }) => {
    await go(sidr, true)
    const trunk = await photographPoint(photo, gardenTreeHotspots.sidr.anchors.trunk)
    await page.mouse.move(trunk.x, trunk.y)
    await expect(card).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(card).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(trigger).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(button('expand')).toBeFocused()
    await photo.evaluate(img => img.decode())
    await expect(card).toBeHidden()
    await expect(glow).toBeHidden()
    const next = await photographPoint(photo, gardenTreeHotspots.sidr.anchors.branches)
    await page.mouse.move(next.x, next.y)
    await pointsAtTerm({ card, glow }, next, 'tree', 'branches')
  })
})

for (const width of [1280, 390, 320]) {
  const touch = width < 600
  test((touch ? 'touch' : 'mouse') + ' can pick each actual specimen in the same garden at ' + width + 'px', async () => {
    await inReader(async ({ go, page, dialog, stage, specimen, plants, card, glow, button }) => {
      await go(sidr, true)
      await expectGarden(specimen, stage, touch ? 'small' : 'large')
      await expect(button('expand')).toBeFocused()
      await expect(card).toBeHidden()
      const habitat = await pixels(stage, true)
      for (const [slug, id] of [['palm', 'fruits'], ['khuzama', 'flowers'], ['sidr', 'trunk']]) {
        const plant = examples[slug]
        const at = await photographPoint(specimen(slug), plant.hotspots.anchors[id])
        const before = await colorAt(stage, at)
        const originalTop = (await stage.boundingBox()).y
        if (touch) await page.touchscreen.tap(at.x, at.y)
        else await page.mouse.move(at.x, at.y)
        await pointsAtTerm({ card, glow }, at, 'tree', id, plant)
        await expect(plants).toHaveValue(slug)
        await expect(stage).toHaveAttribute('data-featured', slug)
        await expect(stage).toHaveAttribute('data-over-part', /.*/)
        await expect.poll(async () => whiteFraction(await pixels(stage, true)),
          { message: 'The garden must visibly whiten for ' + slug }).toBeGreaterThan(whiteFraction(habitat) + .35)
        const color = await colorAt(stage, at)
        const newTop = (await stage.boundingBox()).y
        assert.ok(Math.abs(newTop - originalTop) <= 2, 'Changing the plant moved the picture from ' + originalTop + ' to ' + newTop)
        assert.ok(Math.max(...before.map((channel, i) => Math.abs(channel - color[i]))) < 55,
          'The active organ should stay beneath the pointer in color: ' + slug + ' (' + before + ' → ' + color + ')')
        if (touch) await button('dismiss').tap()
        else {
          const outside = await point(stage, .02, .03)
          await page.mouse.move(outside.x, outside.y)
        }
        await expect(card).toBeHidden()
        await expect(stage).not.toHaveAttribute('data-over-part', /.*/)
        await expect.poll(async () => changed(habitat, await pixels(stage, true))).toBeLessThan(28)
      }
      assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'All plants must fit without horizontal page scrolling')
    }, touch, { width, height: width === 320 ? 568 : 844 })
  })
}

for (const touch of [false, true]) {
  test('a low flower stem keeps its ' + (touch ? 'touch' : 'hover') + ' card below the image edge and reachable', async () => {
    await inReader(async ({ go, page, dialog, stage, specimen, card, glow, button }) => {
      await go(khuzama, true)
      const activate = control => touch ? control.tap() : control.click()
      await activate(button('expand'))
      const stem = await photographPoint(specimen('khuzama'), khuzamaHotspots.anchors.stem)
      const initialFrame = await stage.boundingBox()
      if (touch) await page.touchscreen.tap(stem.x, stem.y)
      else await page.mouse.move(stem.x, stem.y)
      await expect(card.locator('[data-part-title]')).toHaveText(examples.khuzama.scenes.tree.parts.find(p => p.id === 'stem').name)
      await expect.poll(() => card.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight + 1)).toBe(true)
      const frame = await stage.boundingBox()
      const visibleStem = { x: stem.x + frame.x - initialFrame.x, y: stem.y + frame.y - initialFrame.y }
      await pointsAtTerm({ card, glow }, visibleStem, 'tree', 'stem', examples.khuzama)
      const box = await card.boundingBox()
      assert.ok(box.y + box.height > frame.y + frame.height, 'The low card must be free to extend beyond the image')
      const navigation = await dialog.locator('.sidr-navigation').boundingBox()
      assert.ok(navigation.y >= box.y + box.height - 1, 'The open card overlaps the controls below the picture')
      if (!touch) {
        await page.mouse.move(visibleStem.x, box.y - 3, { steps: 5 })
        // Pausing in the gap must work even after the usual hover dismissal delay.
        await new Promise(resolve => setTimeout(resolve, 350))
        await expect(card).toBeVisible()
        await page.mouse.move(visibleStem.x, box.y + 5, { steps: 3 })
        await expect(card).toHaveAttribute('data-part-id', 'stem')
        await expect(button('translate')).toBeVisible()
      }
      await activate(button('translate'))
      await expect(button('translate')).toHaveAttribute('aria-expanded', 'true')
      await expect(card.locator('[data-translation]')).toHaveText(examples.khuzama.scenes.tree.parts.find(p => p.id === 'stem').en)
      const lit = await glow.boundingBox()
      assert.ok((await card.boundingBox()).y >= lit.y + lit.height, 'Opening a translation moved the text over its organ')
      await activate(button('dismiss'))
      await expect(card).toBeHidden()
    }, touch, touch ? { width: 320, height: 568 } : { width: 1280, height: 860 })
  })
}

test('each fruit has its own physical cutaway, translations and source; switching can reassemble the specimen', async () => {
  await inReader(async ({ page, go, dialog, stage, canvas, card, button, scenes, plants, part }) => {
    await go(palm, true)
    for (const slug of ['palm', 'khuzama']) {
      const { fruit, scenes: allScenes, sources } = examples[slug]
      await plants.focus()
      await plants.selectOption(slug)
      await expect(scenes).toHaveValue('tree')
      await expect(card).toBeHidden()
      await expect(button('fruit')).toHaveText(fruit.shortcut)
      await button('fruit').focus()
      await page.keyboard.press('Enter')
      await expect(scenes).toHaveValue('fruit')
      await expect(button('rewind')).toBeDisabled()
      let previous = await pixels(canvas)
      for (let depth = 1; depth < fruit.layers.length; depth++) {
        await button('peel').click()
        await expect(stage).toHaveAttribute('data-layer', String(depth))
        await visiblyChanged(canvas, previous, 'Opening ' + slug + ' layer ' + depth)
        const organ = allScenes.fruit.parts.find(p => p.id === fruit.layers[depth])
        await expect(card.locator('[data-part-title]')).toHaveText(organ.name)
        await expect(card.locator('[data-sidr-source]')).toHaveAttribute('href', sources[organ.source].url)
        await expect(part(organ.id)).toHaveAttribute('aria-pressed', 'true')
        await expect(dialog.locator('[data-fruit-photo]')).toHaveAttribute('href', sources[fruit.references[depth]].url)
        previous = await pixels(canvas)
      }
      await expect(button('peel')).toBeDisabled()
      await capture(page, dialog, slug + '-seed-exposed-expanded.png')
      const finalPart = fruit.layers[fruit.layers.length - 1]
      await button('translate').click()
      await dialog.locator('[data-sidr-language]').selectOption('fr')
      const lastOrgan = allScenes.fruit.parts.find(p => p.id === finalPart)
      await expect(dialog.locator('[data-translation]')).toHaveText(lastOrgan.fr)
      await button('separate').click()
      await expect(part(finalPart)).toHaveAttribute('data-detached', /.*/)
      await button('rewind').click()
      await expect(part(finalPart)).not.toHaveAttribute('data-detached', /.*/)
      await button('assemble').click()
      await expect(scenes).toHaveValue('tree')
      await button('model').click()
      const whole = await pixels(canvas)
      await button('rotate-right').click()
      await visiblyChanged(canvas, whole, 'Rotating ' + slug + ' as genuine geometry')
      await scenes.selectOption('fruit')
      await expect(stage).toHaveAttribute('data-layer', '0')
      await expect(dialog.locator('[data-part][data-detached]')).toHaveCount(0)
    }
  })
})

test('a mouse click in the drawing dismisses the definition and suppresses the same hover', async () => {
  await inReader(async (reader) => {
    const { go, page, stage, card, glow, specimen } = reader
    await go(palm, true)
    const fruit = await photographPoint(specimen('palm'), gardenTreeHotspots.palm.anchors.fruits)
    const trunk = await photographPoint(specimen('sidr'), gardenTreeHotspots.sidr.anchors.trunk)
    const ground = await point(stage, .02, .03)
    await page.mouse.move(fruit.x, fruit.y)
    await pointsAtTerm({ card, glow }, fruit, 'tree', 'fruits', examples.palm)
    await page.mouse.click(fruit.x, fruit.y)
    await expect(card).toBeHidden()
    await expect(glow).toBeHidden()
    await page.mouse.move(fruit.x + 1, fruit.y)
    await expect(card).toBeHidden()
    await page.mouse.move(trunk.x, trunk.y)
    await pointsAtTerm({ card, glow }, trunk, 'tree', 'trunk')
    await page.mouse.click(ground.x, ground.y)
    await expect(card).toBeHidden()
    await expect(stage).not.toHaveAttribute('data-over-part', /.*/)
    await page.mouse.move(fruit.x, fruit.y)
    await pointsAtTerm({ card, glow }, fruit, 'tree', 'fruits', examples.palm)
    await dismissFruitCard(reader, false)
  })
})

test('a second tap anywhere in the drawing clears the pinned card; later intentional taps work', async () => {
  await inReader(async (reader) => {
    const { go, page, stage, specimen, card, glow } = reader
    await go(palm, true)
    const fruit = await photographPoint(specimen('palm'), gardenTreeHotspots.palm.anchors.fruits)
    const herb = await photographPoint(specimen('khuzama'), khuzamaHotspots.anchors.flowers)
    const trunk = await photographPoint(specimen('sidr'), gardenTreeHotspots.sidr.anchors.trunk)
    const leaves = await photographPoint(specimen('palm'), gardenTreeHotspots.palm.anchors.leaves)
    const ground = await Promise.all([[.02, .03], [.98, .03], [.02, .97]].map(([x, y]) => point(stage, x, y)))
    const tap = p => page.touchscreen.tap(p.x, p.y)
    for (const targets of [[fruit], [herb, trunk, leaves], ground]) {
      await tap(fruit)
      await pointsAtTerm({ card, glow }, fruit, 'tree', 'fruits', examples.palm)
      const box = await card.boundingBox()
      const next = targets.find(p => p.x < box.x || p.x > box.x + box.width || p.y < box.y || p.y > box.y + box.height)
      assert.ok(next, 'The second tap must reach the drawing, outside the card controls')
      await tap(next)
      await expect(card).toBeHidden()
      await expect(glow).toBeHidden()
      await expect(stage).not.toHaveAttribute('data-over-part', /.*/)
    }
    await tap(herb)
    await pointsAtTerm({ card, glow }, herb, 'tree', 'flowers', examples.khuzama)
    await dismissFruitCard(reader, true)
  }, true)
})

test('one missing foreground and a missing habitat still allow the surviving photographs and selected model', async () => {
  await inReader(async ({ context, page, go, stage, plants, specimen, scenes, button, card, glow }) => {
    await context.route('**/plant-view/garden/palm-*', route => route.abort())
    await context.route('**/plant-view/sidr/wadi-ground.*', route => route.abort())
    await go(palm, true)
    await expect(specimen('palm')).toBeHidden()
    await expect(specimen('sidr')).toBeVisible()
    await expect(specimen('khuzama')).toBeVisible()
    const at = await photographPoint(specimen('khuzama'), khuzamaHotspots.anchors.flowers)
    await page.mouse.move(at.x, at.y)
    await pointsAtTerm({ card, glow }, at, 'tree', 'flowers', examples.khuzama)
    await plants.selectOption('palm')
    await scenes.selectOption('root')
    await expect(stage).toHaveAttribute('data-mode', 'model')
    await button('rotate-left').click()
    await expect(stage.locator('canvas')).toBeVisible()
  })
})


test('the single share link opens the three plants immediately without choosing a map or a UUID', async () => {
  await inReader(async ({ page, dialog, stage, specimen, button, card, plants }) => {
    await page.goto(origin + '/?view=plants')
    await expect(dialog.getByRole('heading', { name: 'استكشف أجزاء النباتات' })).toBeVisible()
    await expectGarden(specimen, stage, 'large')
    await expect(button('expand')).toBeFocused()
    await expect(card).toBeHidden()
    await plants.selectOption('palm')
    await expect(button('fruit')).toHaveAccessibleName('افتح ثمرة التمر')
    await plants.selectOption('khuzama')
    await expect(button('fruit')).toHaveAccessibleName('افتح ثمرة الخزامى')
  })
})
