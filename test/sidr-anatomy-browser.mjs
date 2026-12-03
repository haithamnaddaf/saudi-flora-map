import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { chromium, expect, firefox, webkit } from '@playwright/test'
import { preview } from 'vite'
import { sidrScenes, sidrSources } from '../reader/src/sidr-content.js'
import { sidrLandscape } from '../reader/src/sidr-landscape.js'

const engine = process.argv[2] ?? 'chromium'
const browsers = { chromium, firefox, webkit, msedge: chromium }
assert.ok(Object.hasOwn(browsers, engine), 'Choose chromium, firefox, webkit or msedge')
const evidenceDir = join(process.env.RUNNER_TEMP ?? tmpdir(), 'flora-viewer-evidence', engine)
const sidr = '93d8965c-96bf-4874-887d-09f126d12a8c'
const species = '27ba4959-9004-42dd-b039-6900d272bc14'
const unarmed = 'e62f4d16-f3a8-428e-bb11-2cdce57e61f7'
const palm = '2e616c6d-d044-4ef3-981c-99b358724605'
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
const anatomyAsset = path => /(?:sidr|anatomy)[^/]*\.(?:m?js|css|json|glb|bin)$|\/(?:sidr|anatomy)\//i.test(path)
const textFor = (scene, id) => sidrScenes[scene].parts.find(part => part.id === id)

let server, browser, origin
before(async () => {
  await mkdir(evidenceDir, { recursive: true })
  server = await preview({ configFile: new URL('../vite.config.js', import.meta.url).pathname,
    preview: { host: '127.0.0.1', port: 0, strictPort: true }, logLevel: 'error' })
  origin = 'http://127.0.0.1:' + server.httpServer.address().port
  browser = await browsers[engine].launch({ channel: engine === 'msedge' ? 'msedge' : undefined,
    executablePath: process.env.FLORA_TEST_BROWSER_EXECUTABLE })
  console.log('Sidr anatomy: ' + engine + ' ' + browser.version())
})
after(async () => {
  try { await browser?.close() } finally { await server?.close() }
})

async function inReader(run, touch = false) {
  const viewport = touch ? { width: 390, height: 844 } : { width: 1280, height: 860 }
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
    const photo = dialog.locator('img[data-sidr-landscape]')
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
    await run({ page, context, dialog, canvas, photo, card, glow, scenes, button, part, widget, trigger, go, assets })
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
  const overlays = '[data-sidr-card], [data-glow] { visibility: hidden !important }'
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

// Convert a known part in the source photograph to CSS pixels, including any cover crop on a phone.
async function photographPoint(photo, [u, v]) {
  await photo.scrollIntoViewIfNeeded()
  await photo.evaluate(img => img.decode())
  return photo.evaluate((img, [u, v]) => {
    const bounds = img.getBoundingClientRect()
    const style = getComputedStyle(img)
    const scale = Math.max(bounds.width / img.naturalWidth, bounds.height / img.naturalHeight)
    const width = img.naturalWidth * scale, height = img.naturalHeight * scale
    const [xp, yp] = style.objectPosition.split(' ').map(value => parseFloat(value) / 100)
    return { x: bounds.x + (bounds.width - width) * xp + width * u,
      y: bounds.y + (bounds.height - height) * yp + height * v }
  }, [u, v])
}

async function pointsAtTerm({card, glow}, position, scene, id) {
  const content = textFor(scene, id)
  await expect(card).toBeVisible()
  await expect(glow).toBeVisible()
  await expect(card.locator('[data-part-title]')).toHaveText(content.name)
  await expect(card.locator('[data-part-text]')).toHaveText(content.description)
  await expect(card.locator('[data-sidr-source]')).toHaveAttribute('href', sidrSources[content.source].url)
  const rect = await glow.boundingBox()
  assert.ok(Math.hypot(rect.x + rect.width / 2 - position.x, rect.y + rect.height / 2 - position.y) < 7,
    'The center of the glow must coincide with the exact pointer location')
  const note = await card.boundingBox()
  const distanceX = Math.max(note.x - position.x, 0, position.x - note.x - note.width)
  const distanceY = Math.max(note.y - position.y, 0, position.y - note.y - note.height)
  const distance = Math.hypot(distanceX, distanceY)
  assert.ok(distance >= 4 && distance < 105, 'The card must sit near the selected surface, keeping the glow and the surface itself visible')
  const viewport = await card.page().viewportSize()
  assert.ok(note.x >= -1 && note.x + note.width <= viewport.width + 1 && note.y >= -1 && note.y + note.height <= viewport.height + 1,
    'The entire definition should remain readable without scrolling away from the part')
}

test('ordinary entry keeps the map empty and opens the anatomy only on request', async () => {
  await inReader(async ({ page, go, dialog, trigger, widget, canvas, photo, button, assets }) => {
    await go(sidr)
    await expect(trigger).toBeVisible()
    await noCoverage(widget)
    await expect(dialog).toHaveCount(0)
    assert.deepEqual(assets.filter(anatomyAsset), [], 'Lazy model files were loaded with the empty map')
    await trigger.focus()
    await page.keyboard.press('Enter')
    await expect(dialog).toBeVisible()
    assert.ok(await dialog.evaluate(el => el.matches(':modal')), 'This entry must present a native modal dialog')
    await expect(photo).toBeVisible()
    await photo.evaluate(img => img.decode())
    assert.ok((await photo.evaluate(img => img.currentSrc)).endsWith(sidrLandscape.desktop.file))
    assert.deepEqual(await photo.evaluate(img => [img.naturalWidth, img.naturalHeight]),
      [sidrLandscape.desktop.width, sidrLandscape.desktop.height])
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
  await inReader(async ({ page, go, dialog, photo, card, glow, button }) => {
    await go(sidr, true)
    const stage = dialog.locator('.sidr-viewport')
    await expect(photo).toBeVisible()
    await expect(card).toBeHidden()
    await expect(glow).toBeHidden()
    const trunk = await photographPoint(photo, sidrLandscape.anchors.trunk)
    await page.mouse.move(trunk.x, trunk.y)
    await pointsAtTerm({ card, glow }, trunk, 'tree', 'trunk')
    await capture(page, dialog, 'sidr-trunk-pointer-first.png')
    const sky = await point(stage, .09, .12)
    await page.mouse.move(sky.x, sky.y)
    await expect(glow).toBeHidden()
    await expect(card).toBeHidden()
    const bark = await photographPoint(photo, sidrLandscape.anchors.bark)
    await page.mouse.move(bark.x, bark.y)
    await pointsAtTerm({ card, glow }, bark, 'stem', 'bark')
    await page.mouse.move(sky.x, sky.y)
    await expect(card).toBeHidden()
    const leaves = await photographPoint(photo, sidrLandscape.anchors.leaves)
    await page.mouse.move(leaves.x, leaves.y)
    await pointsAtTerm({ card, glow }, leaves, 'tree', 'leaves')
    // A second leafy branch far across the same canopy must keep its card within reach.
    const otherLeaves = await photographPoint(photo, [.24, .5])
    await page.mouse.move(otherLeaves.x, otherLeaves.y)
    await pointsAtTerm({ card, glow }, otherLeaves, 'tree', 'leaves')
    await page.mouse.move(sky.x, sky.y)
    await expect(card).toBeHidden()
    await page.mouse.click(trunk.x, trunk.y)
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

test('photo and WebGL failures leave interactive anatomy available with older browser built-ins', async () => {
  await inReader(async ({ context, go, dialog, canvas, photo, scenes, part, card }) => {
    const failed = []
    await context.addInitScript(() => {
      Object.hasOwn = undefined
      Array.prototype.at = undefined
      const getContext = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl' || type === 'webgl2' ? null : getContext.call(this, type, ...args)
      }
    })
    await context.route('**/plant-view/sidr/wadi-*', route => {
      failed.push(new URL(route.request().url()).pathname)
      return route.abort()
    })
    await go(sidr, true)
    await expect(canvas).toBeVisible()
    await expect(photo).toBeHidden()
    assert.ok(failed.some(path => path.endsWith('.webp')), 'The test must exercise the selected photograph failure')
    assert.ok(failed.some(path => path.endsWith('.jpg')), 'The compatibility JPEG should be attempted before falling back to geometry')
    await scenes.selectOption('root')
    await part('main-root').click()
    await expect(card.locator('[data-part-title]')).toHaveText(textFor('root', 'main-root').name)
    await expect(dialog.locator('button[data-act="separate"]')).toBeVisible()
    await scenes.selectOption('fruit')
    const initial = await pixels(canvas)
    await dialog.locator('[data-act="peel"]').click()
    await visiblyChanged(canvas, initial, 'The software renderer opening a fruit without WebGL')
  })
})

test('the JPEG photograph stays interactive when the selected WebP is unavailable', async () => {
  await inReader(async ({ context, page, go, photo, card, glow, dialog, button, assets }) => {
    const attemptedWebp = []
    await context.route('**/plant-view/sidr/wadi-*.webp', route => {
      attemptedWebp.push(route.request().url())
      return route.abort()
    })
    await go(sidr, true)
    await expect.poll(() => photo.evaluate(img => img.currentSrc)).toMatch(/\/wadi-fallback\.jpg$/)
    const trunk = await photographPoint(photo, sidrLandscape.anchors.trunk)
    assert.deepEqual(await photo.evaluate(img => [img.naturalWidth, img.naturalHeight]),
      [sidrLandscape.fallback.width, sidrLandscape.fallback.height])
    await page.mouse.move(trunk.x, trunk.y)
    await pointsAtTerm({ card, glow }, trunk, 'tree', 'trunk')
    await button('model').click()
    await expect(photo).toBeHidden()
    await expect(dialog.locator('.sidr-viewport')).toHaveCSS('background-image', /wadi-ground\.jpg/)
    await expect.poll(() => assets.some(file => file.endsWith('/wadi-ground.jpg'))).toBe(true)
    assert.ok(!attemptedWebp.some(url => url.endsWith('/wadi-ground.webp')), 'A reader already using JPEG should request its compatible landscape directly')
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
      await page.mouse.click(p.x, p.y)
      const active = dialog.locator('[data-part][aria-pressed="true"]')
      if (await active.count()) {
        selected = await active.getAttribute('data-part')
        assert.equal(selected, hit.id)
        surface = p
        break
      }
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
  await inReader(async ({ page, context, go, canvas, photo, card, glow, scenes, button, part, dialog, trigger, assets }) => {
    await go(sidr)
    await trigger.tap()
    await expect(dialog).toBeVisible()
    await expect(photo).toBeVisible()
    const trunk = await photographPoint(photo, sidrLandscape.anchors.trunk)
    assert.ok((await photo.evaluate(img => img.currentSrc)).endsWith(sidrLandscape.mobile.file))
    assert.deepEqual(await photo.evaluate(img => [img.naturalWidth, img.naturalHeight]),
      [sidrLandscape.mobile.width, sidrLandscape.mobile.height])
    assert.ok(!assets.some(path => path.endsWith(sidrLandscape.desktop.file)), 'A narrow phone downloaded the desktop panorama')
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
    const before = await pixels(photo, true)
    const stage = dialog.locator('.sidr-viewport')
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

test('the parent species, unarmed variety, and a mapped palm never load the sidr anatomy', async () => {
  await inReader(async ({ go, widget, dialog, trigger, assets }) => {
    for (const uuid of [species, unarmed, palm]) {
      await go(uuid, true)
      await expect(widget).toHaveAttribute('data-map-available', String(uuid === palm))
      await expect(trigger).toBeHidden()
      await expect(dialog).toHaveCount(0)
    }
    assert.deepEqual(assets.filter(anatomyAsset), [], 'Another entry requested the thorny sidr module')
  })
})
