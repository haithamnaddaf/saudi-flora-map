import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { chromium, expect, firefox, webkit } from '@playwright/test'
import { preview } from 'vite'
import { sidrScenes, sidrSources } from '../reader/src/sidr-content.js'
import { gardenProfiles } from '../reader/src/garden-profiles.js'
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
  sidr: { uuid: sidr, scenes: sidrScenes, sources: sidrSources, hotspots: gardenTreeHotspots.sidr, fruit: gardenProfiles.sidr.fruit },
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
async function pixels(surface, standalone = false) {
  const png = await surface.screenshot({
    scale: 'css', animations: 'disabled',
    style: standalone ? undefined : '[data-sidr-card], [data-glow], .sidr-caption, .sidr-viewport :not(canvas) { visibility: hidden !important }' +
      '.sidr-viewport canvas { visibility: visible !important }',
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

async function center(element) {
  const box = await element.boundingBox()
  assert.ok(box && box.width > 0 && box.height > 0, 'The target must be visible')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

const photoTargets = { sidr: 'trunk', palm: 'fruits', khuzama: 'flowers' }

async function enterFromPhotograph(reader, slug, touch) {
  const { page, specimen, stage, scenes, plants, canvas, card } = reader
  const at = await photographPoint(specimen(slug), examples[slug].hotspots.anchors[photoTargets[slug]])
  if (touch) await page.touchscreen.tap(at.x, at.y)
  else await page.mouse.click(at.x, at.y)
  await expect(plants).toHaveValue(slug)
  await expect(scenes).toHaveValue('tree')
  await expect(stage).toHaveAttribute('data-exploded', /.*/)
  await expect(canvas).toBeVisible()
  await expect(card).toBeHidden()
}

async function expectName(reader, organ) {
  const { card, glow, button } = reader
  await expect(card, 'Name missing for ' + organ.id).toBeVisible()
  await expect(glow).toBeVisible()
  await expect(card.locator('[data-part-title]')).toHaveText(organ.name)
  assert.equal((await card.innerText()).trim(), organ.name, 'A compact card should only show the Arabic organ name')
  await expect(button('definition')).toHaveAttribute('aria-expanded', 'false')
  await expect(button('definition')).toHaveAccessibleName(/تعريف|شرح/)
  await expect(card.locator('[data-definition-body]')).toBeHidden()
  for (const selector of ['[data-part-text]', '[data-part-term]', '[data-sidr-source]', '[data-translation]', '[data-act="translate"]', '[data-act="quran"]']) {
    await expect(card.locator(selector)).toBeHidden()
  }
  const target = await button('definition').boundingBox()
  assert.ok(target.width >= 43.9 && target.height >= 43.9, 'The small arrow needs a 44px hit area: ' + target.width + ' × ' + target.height)
}

async function openDefinition(reader, organ, profile, touch = false) {
  const { card, button } = reader
  await expectName(reader, organ)
  const arrow = button('definition')
  await (touch ? arrow.tap() : arrow.click())
  await expect(arrow).toHaveAttribute('aria-expanded', 'true')
  const body = card.locator('[data-definition-body]')
  await expect(body).toBeVisible()
  await expect(body).toHaveAttribute('id', await arrow.getAttribute('aria-controls'))
  await expect(body.locator('[data-part-text]')).toHaveText(organ.description)
  await expect(body.locator('[data-sidr-source]')).toHaveAttribute('href', profile.sources[organ.source].url)
  await expect(button('translate')).toBeVisible()
}

async function expectAnchored(reader) {
  const { card, glow } = reader
  const mark = await center(glow)
  const box = await card.boundingBox()
  assert.ok(box.y >= mark.y + 6, 'Text must stay below the organ')
  assert.ok(box.x <= mark.x + 2 && box.x + box.width >= mark.x - 2, 'The card should align with the organ')
  const viewport = card.page().viewportSize()
  assert.ok(box.x >= -1 && box.x + box.width <= viewport.width + 1, 'The card must fit the viewport horizontally')
}

async function inspectRenderedPart(reader, slug, id, touch, organ = examples[slug].scenes.tree.parts.find(p => p.id === id)) {
  const { page, stage, card, glow, part, button } = reader
  await (touch ? part(id).tap() : part(id).click())
  await expectName(reader, organ)
  await expectAnchored(reader)
  const box = await stage.boundingBox(), anchor = await center(glow)
  const relative = { x: (anchor.x - box.x) / box.width, y: (anchor.y - box.y) / box.height }
  assert.ok(relative.x >= 0 && relative.x <= 1 && relative.y >= 0 && relative.y <= 1,
    slug + ' ' + id + ' falls outside the drawing')
  // Remove the chip selection and pick the same illustrated surface by its actual screen position.
  const away = await point(stage, .02, .03)
  if (touch) await page.touchscreen.tap(away.x, away.y)
  else await page.mouse.click(away.x, away.y)
  await expect(card).toBeHidden()
  const hit = await point(stage, relative.x, relative.y)
  if (touch) await page.touchscreen.tap(hit.x, hit.y)
  else await page.mouse.move(hit.x, hit.y)
  await expectName(reader, organ)
  await expectAnchored(reader)
  const lit = await center(glow)
  assert.ok(Math.hypot(lit.x - hit.x, lit.y - hit.y) < 8, 'The glow must follow the actual surface')
  await expect(button('definition')).toBeVisible()
  return relative
}

test('ordinary entry lazy-loads the keyboard-accessible garden and restores the origin on close', async () => {
  await inReader(async ({ page, go, dialog, stage, trigger, widget, canvas, ground, specimen, button, card, assets }) => {
    await go(sidr)
    await noCoverage(widget)
    await expect(trigger).toBeVisible()
    await expect(dialog).toHaveCount(0)
    assert.deepEqual(assets.filter(anatomyAsset), [])
    await trigger.focus()
    await page.keyboard.press('Enter')
    assert.ok(await dialog.evaluate(el => el.matches(':modal')))
    await expect(button('expand')).toBeFocused()
    await expect(card).toBeHidden()
    await expectGarden(specimen, stage, 'large')
    await ground.evaluate(img => img.decode())
    assert.ok((await ground.evaluate(img => img.currentSrc)).endsWith('/sidr/wadi-ground.webp'))
    assert.ok(assets.some(anatomyAsset))
    assert.ok(await dialog.locator('[data-sidr-status]').evaluate(el => el.getAttribute('aria-live') === 'polite' || el.getAttribute('role') === 'status'))
    await capture(page, dialog, 'garden-first.png')
    await button('explode').focus()
    await page.keyboard.press('Enter')
    await expect(stage).toHaveAttribute('data-exploded', /.*/)
    await expect(canvas).toBeVisible()
    await button('expand').click()
    await expect(button('expand')).toHaveAttribute('aria-expanded', 'true')
    await button('expand').click()
    await expect(button('expand')).toHaveAttribute('aria-expanded', 'false')
    await button('assemble').focus()
    await page.keyboard.press('Space')
    await expect(stage).not.toHaveAttribute('data-exploded', /.*/)
    await expectGarden(specimen, stage, 'large')
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(trigger).toBeFocused()
    await noCoverage(widget)
  })
})

test('the garden keeps its half-white valley behind the plants through hover, dissection and reassembly', async () => {
  await inReader(async reader => {
    const { go, page, ground, stage, card, specimen, part, button } = reader
    await go(sidr, true)
    await expectGarden(specimen, stage, 'large')
    // Compare composited output to the same natural pixels without the veil, at distinct sites.
    const corners = [[.025, .11], [.955, .07], [.035, .91], [.965, .91]]
    const uncovered = await groundSamples(stage, corners, true)
    const reference = await groundSamples(stage, corners)
    assert.ok(uncovered.some(rgb => rgb.some(value => value < 182)), 'The exposed terrain should supply a measurable dark sample')
    for (let i = 0; i < reference.length; i++) {
      for (let channel = 0; channel < 3; channel++) {
        const expected = (255 + uncovered[i][channel]) / 2
        assert.ok(Math.abs(reference[i][channel] - expected) <= 6,
          'Expected a fifty-percent white blend at ' + corners[i] + ': ' + reference[i] + ' from ' + uncovered[i])
      }
    }
    const stable = async () => {
      const current = await groundSamples(stage, corners)
      for (let i = 0; i < reference.length; i++) {
        assert.ok(reference[i].every((c, j) => Math.abs(c - current[i][j]) <= 6),
          'The valley blinked at ' + corners[i] + ': ' + reference[i] + ' to ' + current[i])
      }
    }
    const at = await photographPoint(specimen('palm'), gardenTreeHotspots.palm.anchors.fruits)
    await page.mouse.move(at.x, at.y)
    await expect(reader.glow).toBeVisible()
    await expect(card).toBeHidden()
    await stable()
    await enterFromPhotograph(reader, 'palm', false)
    await stable()
    await part('fruits').click()
    await expect(card).toBeVisible()
    await stable()
    await button('definition').click()
    await stable()
    await button('assemble').click()
    await expect(ground).toBeVisible()
    await stable()
  })
})

async function groundSamples(stage, coordinates, clear = false) {
  const bytes = await stage.screenshot({ scale: 'css', animations: 'disabled',
    style: '[data-sidr-card], [data-glow] {visibility:hidden!important}' +
      (clear ? '.sidr-landscape [data-terrain]::after {visibility:hidden!important}' : '') })
  return stage.evaluate(async (_, { bytes, coordinates }) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + bytes
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const ctx = canvas.getContext('2d')
    return coordinates.map(([x, y]) => {
      ctx.drawImage(image, Math.round(x * image.width) - 2, Math.round(y * image.height) - 2, 5, 5, 0, 0, 1, 1)
      return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3)
    })
  }, { bytes: bytes.toString('base64'), coordinates })
}


test('a stationary pointer enters the garden with no preselected specimen or open name', async () => {
  await inReader(async ({ page, go, photo, button, dialog, card, glow, trigger }) => {
    await go(sidr, true)
    const at = await photographPoint(photo, gardenTreeHotspots.sidr.anchors.trunk)
    await page.mouse.move(at.x, at.y)
    await expect(glow).toBeVisible()
    await expect(card).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(trigger).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(button('expand')).toBeFocused()
    await photo.evaluate(img => img.decode())
    await expect(card).toBeHidden()
    await expect(glow).toBeHidden()
    const branch = await photographPoint(photo, gardenTreeHotspots.sidr.anchors.branches)
    await page.mouse.move(branch.x, branch.y)
    await expect(glow).toBeVisible()
    await expect(card).toBeHidden()
  })
})

if (engine === 'chromium' || engine === 'msedge') {
  test('a native touch drag over the plant never rotates or explodes it', async () => {
    await inReader(async reader => {
      const { context, page, go, stage, specimen, card } = reader
      await go(palm, true)
      const session = await context.newCDPSession(page)
      const drag = async start => {
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
        for (let i = 1; i <= 5; i++) {
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchMove', touchPoints: [{ x: start.x + 9 * i, y: start.y + 2 * i }],
          })
        }
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      }
      try {
        const fruit = await photographPoint(specimen('palm'), gardenTreeHotspots.palm.anchors.fruits)
        await drag(fruit)
        await expect(stage).not.toHaveAttribute('data-exploded', /.*/)
        await expect(card).toBeHidden()
        await enterFromPhotograph(reader, 'palm', true)
        const before = await pixels(reader.canvas)
        await drag(await point(stage, .05, .05))
        await expect(stage).toHaveAttribute('data-exploded', /.*/)
        await expect(card).toBeHidden()
        await expect.poll(async () => changed(before, await pixels(reader.canvas)), {
          message: 'Swiping the study view changed the visible plant',
        }).toBeLessThanOrEqual(24)
      } finally { await session.detach() }
    }, true)
  })
}

for (const width of [1280, 390, 320]) {
  const touch = width < 600
  test('all three real specimens open into identifiable vertical tiers at ' + width + 'px', async () => {
    await inReader(async reader => {
      const { go, page, dialog, ground, stage, specimen, button, assets } = reader
      await go(sidr, true)
      await expectGarden(specimen, stage, touch ? 'small' : 'large')
      if (touch) {
        assert.ok((await ground.evaluate(img => img.currentSrc)).endsWith('/garden/wadi-small.webp'))
        assert.ok(!assets.some(path => path.endsWith('-large.webp')), 'Desktop cutouts were downloaded on a phone')
      }
      for (const [slug, profile] of Object.entries(examples)) {
        await enterFromPhotograph(reader, slug, touch)
        const positions = new Map()
        for (const organ of profile.scenes.tree.parts) {
          positions.set(organ.id, await inspectRenderedPart(reader, slug, organ.id, touch))
        }
        const heights = [...positions.values()].map(p => p.y).sort((a, b) => a - b)
        assert.ok(heights.at(-1) - heights[0] > .45, slug + ' should use the height of the frame')
        assert.ok(positions.get('roots').y >= heights.at(-1) - .025, slug + ' roots should be the lowest organ')
        const step = Math.min(...heights.slice(1).map((height, i) => height - heights[i]))
        assert.ok(step > .015, slug + ' organs must occupy distinguishable vertical levels: ' + heights)
        await capture(page, dialog, slug + '-' + width + '-exploded-expanded.png')
        await (touch ? button('assemble').tap() : button('assemble').click())
        await expect(stage).not.toHaveAttribute('data-exploded', /.*/)
        await expectGarden(specimen, stage, touch ? 'small' : 'large')
      }
      assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'The anatomy overflows horizontally')
    }, touch, { width, height: width === 320 ? 568 : 844 })
  })
}

test('all nine sidr scenes retain their individual organs, botanical references and translations', async () => {
  await inReader(async reader => {
    const { go, dialog, canvas, scenes, button, part, widget, card } = reader
    await go(sidr, true)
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
    await button('assemble').click()
    await expect(dialog.locator('a[data-entry-link]')).toHaveAttribute('href', siwarUrl)
    assert.ok((await dialog.locator('[data-scene-sources] a').evaluateAll(links => links.map(a => a.href))).includes(ncvcUrl))
    const leaf = textFor('tree', 'leaves')
    await part('leaves').click()
    await openDefinition(reader, leaf, examples.sidr)
    assert.notEqual(sidrSources[leaf.source].url, siwarUrl, 'The leaf definition needs a general botanical source')
    await button('translate').click()
    const language = card.locator('[data-sidr-language]'), translation = card.locator('[data-translation]')
    for (const [key, word] of [['en', 'Leaves'], ['fr', 'Feuilles']]) {
      await language.selectOption(key)
      await expect(translation).toHaveText(word)
      await expect(translation).toHaveAttribute('lang', key)
    }
    await button('definition').click()
    await expectName(reader, leaf)
    await part('flowers').click()
    await openDefinition(reader, textFor('tree', 'flowers'), examples.sidr)
    await button('detail').click()
    await expect(scenes).toHaveValue('flower')
    await part('petals').click()
    await openDefinition(reader, textFor('flower', 'petals'), examples.sidr)
    await button('detail').click()
    await expect(scenes).toHaveValue('corolla')
    for (const id of organs.corolla) {
      await part(id).click()
      await expectName(reader, textFor('corolla', id))
      await expect(part(id)).toHaveAttribute('aria-pressed', 'true')
    }
    await button('assemble').click()
    await expect(scenes).toHaveValue('tree')
    await scenes.selectOption('seed')
    await part('cotyledons').click()
    await openDefinition(reader, textFor('seed', 'cotyledons'), examples.sidr)
  })
})

test('keyboard and physical drag leave the anatomy camera fixed', async () => {
  await inReader(async reader => {
    const { page, go, canvas, stage, dialog, button, part, glow } = reader
    await go(sidr, true)
    await enterFromPhotograph(reader, 'sidr', false)
    for (const name of ['model', 'rotate-left', 'rotate-right', 'tilt-up', 'tilt-down']) {
      await expect(button(name)).toBeHidden()
    }
    await expect(dialog.getByRole('button', { name: /تدوير|أدِر|إمالة/ })).toHaveCount(0)
    // Compare actual pickable surfaces relative to the stage. Arrow keys can scroll the
    // native dialog, which changes a page screenshot while preserving the camera.
    const silhouette = async () => {
      const anchors = []
      for (const id of ['roots', 'branches', 'leaves']) {
        await part(id).click()
        const box = await stage.boundingBox(), lit = await center(glow)
        anchors.push([(lit.x - box.x) / box.width, (lit.y - box.y) / box.height])
      }
      return anchors
    }
    const original = await silhouette()
    const expectSameCamera = async reason => {
      const actual = await silhouette()
      for (let i = 0; i < original.length; i++) {
        assert.ok(Math.hypot(actual[i][0] - original[i][0], actual[i][1] - original[i][1]) < .006, reason)
      }
    }
    await stage.focus()
    for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(key)
    await expectSameCamera('Arrow keys changed projected surfaces')
    await pointerDrag(page, await point(canvas, .04, .08), 77, 22)
    await expectSameCamera('Background dragging changed projected surfaces')
    await part('trunk').click()
    const lit = await center(glow)
    await pointerDrag(page, lit, 70, -30)
    await expectSameCamera('Dragging a real organ moved its projected surface')
    await expect(dialog.locator('[data-part][data-detached]')).toHaveCount(0)
  })
})

for (const touch of [false, true]) {
  test('the ' + (touch ? 'touch' : 'mouse') + ' disclosure sits below the indicated part and clicking the drawing dismisses it', async () => {
    await inReader(async reader => {
      const { page, context, dialog, stage, go, glow, card, part, button } = reader
      const activate = control => touch ? control.tap() : control.click()
      await go(khuzama, true)
      await activate(button('expand'))
      await enterFromPhotograph(reader, 'khuzama', touch)
      const profile = examples.khuzama, organ = profile.scenes.tree.parts.find(p => p.id === 'roots')
      await inspectRenderedPart(reader, 'khuzama', organ.id, touch)
      if (!touch) {
        const mark = await center(glow), box = await card.boundingBox()
        await page.mouse.move(mark.x, box.y - 2, { steps: 5 })
        // Longer than the hover-leave delay; slow movement across the gap must still reach the arrow.
        await new Promise(resolve => setTimeout(resolve, 350))
        await expect(card).toBeVisible()
        await expect(card.locator('[data-part-title]')).toHaveText(organ.name)
      }
      await openDefinition(reader, organ, profile, touch)
      await expectAnchored(reader)
      const box = await card.boundingBox(), viewport = page.viewportSize()
      assert.ok(box.y >= -1 && box.y + box.height <= viewport.height + 1, 'The expanded definition should be visible on a short screen')
      const source = card.locator('[data-sidr-source]')
      const expectedSource = new URL(profile.sources[organ.source].url)
      const destination = new URL(expectedSource)
      destination.hash = ''
      // The explicit tap follows the original source; fixture contents keep the test offline.
      await context.route(destination.href, route => route.fulfill({ contentType: 'text/html', body: '<title>مرجع الجزء</title>' }))
      const [reference] = await Promise.all([page.waitForEvent('popup'), activate(source)])
      await expect(reference).toHaveURL(expectedSource.href)
      await reference.close()
      await activate(button('translate'))
      await expect(card.locator('[data-translation]')).toHaveText(organ.en)
      await expectAnchored(reader)
      const drawing = await point(stage, .04, .06)
      if (touch) await page.touchscreen.tap(drawing.x, drawing.y)
      else await page.mouse.click(drawing.x, drawing.y)
      await expect(card).toBeHidden()
      await expect(glow).toBeHidden()
      await expect(stage).toHaveAttribute('data-exploded', /.*/)
      await activate(part('stem'))
      await expectName(reader, profile.scenes.tree.parts.find(p => p.id === 'stem'))
      await capture(page, dialog, 'khuzama-' + (touch ? 'touch' : 'mouse') + '-name-first.png')
      await openDefinition(reader, profile.scenes.tree.parts.find(p => p.id === 'stem'), profile, touch)
      await glow.scrollIntoViewIfNeeded()
      const onStem = await center(glow)
      if (touch) await page.touchscreen.tap(onStem.x, onStem.y)
      else await page.mouse.click(onStem.x, onStem.y)
      await expect(card).toBeHidden()
      await expect(glow).toBeHidden()
    }, touch, touch ? { width: 320, height: 568 } : { width: 1280, height: 860 })
  })
}

test('a keyboard reader can learn an organ, collapse its definition and reassemble without a pointer', async () => {
  await inReader(async reader => {
    const { page, go, stage, button, part, card, dialog } = reader
    await go(palm, true)
    await expect(button('expand')).toBeFocused()
    await button('explode').focus()
    await page.keyboard.press('Enter')
    await expect(stage).toHaveAttribute('data-exploded', /.*/)
    await part('fruits').focus()
    await page.keyboard.press('Space')
    const organ = palmScenes.tree.parts.find(p => p.id === 'fruits')
    await expectName(reader, organ)
    await expect(button('definition')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(button('definition')).toHaveAttribute('aria-expanded', 'true')
    await expect(card.locator('[data-part-text]')).toHaveText(organ.description)
    await page.keyboard.press('Space')
    await expectName(reader, organ)
    await button('assemble').focus()
    await page.keyboard.press('Enter')
    await expect(stage).not.toHaveAttribute('data-exploded', /.*/)
    await expect(card).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
  })
})

test('every fruit opens through real reversible surfaces to its own seeds or embryo', async () => {
  await inReader(async reader => {
    const { page, go, canvas, card, dialog, stage, scenes, plants, part, button } = reader
    await go(sidr, true)
    for (const [slug, profile] of Object.entries(examples)) {
      const { fruit } = profile
      await plants.selectOption(slug)
      await expect(button('fruit')).toHaveAccessibleName(fruit.shortcut)
      await button('fruit').click()
      await expect(scenes).toHaveValue('fruit')
      await expect(button('rewind')).toBeDisabled()
      const intact = await pixels(canvas)
      let before = intact
      for (let depth = 1; depth < fruit.layers.length; depth++) {
        await button('peel').click()
        await expect(stage).toHaveAttribute('data-layer', String(depth))
        await visiblyChanged(canvas, before, slug + ' cutaway ' + depth)
        const organ = profile.scenes.fruit.parts.find(p => p.id === fruit.layers[depth])
        await expect(part(organ.id)).toHaveAttribute('aria-pressed', 'true')
        await openDefinition(reader, organ, profile)
        await expect(dialog.locator('[data-fruit-photo]')).toHaveAttribute('href', profile.sources[fruit.references[depth]].url)
        if (depth === fruit.layers.length - 1) {
          await button('translate').click()
          await card.locator('[data-sidr-language]').selectOption('fr')
          await expect(card.locator('[data-translation]')).toHaveText(organ.fr)
          await capture(page, dialog, slug + '-seed-exposed-expanded.png')
        }
        before = await pixels(canvas)
      }
      await expect(button('peel')).toBeDisabled()
      for (let depth = fruit.layers.length - 2; depth >= 0; depth--) {
        const last = await pixels(canvas)
        await button('rewind').click()
        await expect(stage).toHaveAttribute('data-layer', String(depth))
        await visiblyChanged(canvas, last, 'Restoring ' + slug + ' cutaway ' + depth)
      }
      await button('assemble').click()
      await expect(scenes).toHaveValue('tree')
      await scenes.selectOption('fruit')
      await expect.poll(async () => changed(intact, await pixels(canvas)), { message: 'Reassembly must restore the intact ' + slug + ' fruit' }).toBeLessThanOrEqual(24)
    }
  })
})

test('small-screen portrait and landscape retain the active scene and a usable name and definition control', async () => {
  await inReader(async reader => {
    const { page, dialog, stage, go, scenes, part, button, card, canvas } = reader
    await go(palm, true)
    await enterFromPhotograph(reader, 'palm', true)
    await button('fruit').tap()
    await button('peel').tap()
    const organ = palmScenes.fruit.parts.find(p => p.id === 'pulp')
    await expectName(reader, organ)
    await button('expand').tap()
    await expect(button('expand')).toHaveAttribute('aria-expanded', 'true')
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(canvas).toBeVisible()
    await expect(stage).toHaveAttribute('data-layer', '1')
    await expect(scenes).toHaveValue('fruit')
    await expect(part('pulp')).toHaveAttribute('aria-pressed', 'true')
    await openDefinition(reader, organ, examples.palm, true)
    await expectAnchored(reader)
    await expect(card.locator('[data-part-text]')).toBeInViewport()
    assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
    await capture(page, dialog, 'palm-landscape-expanded.png')
    await button('close').tap()
  }, true)
})

test('WebGL and image failures leave every species and cutaway available with older browser built-ins', async () => {
  await inReader(async reader => {
    const { context, go, dialog, stage, canvas, photo, scenes, plants, part, button } = reader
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
    assert.ok(failed.some(path => path.endsWith('.webp')))
    assert.ok(failed.some(path => path.endsWith('/sidr-fallback.png')))
    for (const [slug, profile] of Object.entries(examples)) {
      if (slug !== 'sidr') await plants.selectOption(slug)
      await part('roots').click()
      await expect(stage).toHaveAttribute('data-exploded', /.*/)
      await openDefinition(reader, profile.scenes.tree.parts.find(p => p.id === 'roots'), profile)
      await scenes.selectOption('fruit')
      const whole = await pixels(canvas)
      await button('peel').click()
      await visiblyChanged(canvas, whole, slug + ' fruit without WebGL')
      await expect(dialog.locator('[data-part-title]')).toHaveText(profile.scenes.fruit.parts.find(p => p.id === profile.fruit.layers[1]).name)
    }
  })
})

test('a PNG cutout and a JPEG valley still allow dissection', async () => {
  await inReader(async reader => {
    const { context, go, photo, ground, stage, assets } = reader
    await context.route('**/plant-view/garden/sidr-*.webp', route => route.abort())
    await context.route('**/plant-view/sidr/wadi-ground.webp', route => route.abort())
    await go(sidr, true)
    await expect.poll(() => photo.evaluate(img => img.currentSrc)).toMatch(/\/sidr-fallback\.png$/)
    await expect.poll(() => ground.evaluate(img => img.currentSrc)).toMatch(/\/wadi-ground\.jpg$/)
    await enterFromPhotograph(reader, 'sidr', false)
    await expect(stage.locator('canvas')).toBeVisible()
    assert.ok(assets.some(file => file.endsWith('/wadi-ground.jpg')))
  })
})

test('a missing foreground and habitat leave sibling specimens and selected anatomy usable', async () => {
  await inReader(async reader => {
    const { context, go, specimen, plants, stage, scenes, button } = reader
    await context.route('**/plant-view/garden/palm-*', route => route.abort())
    await context.route('**/plant-view/sidr/wadi-ground.*', route => route.abort())
    await go(palm, true)
    await expect(specimen('palm')).toBeHidden()
    await expect(specimen('sidr')).toBeVisible()
    await expect(specimen('khuzama')).toBeVisible()
    await enterFromPhotograph(reader, 'khuzama', false)
    await button('assemble').click()
    await plants.selectOption('palm')
    await button('explode').click()
    await scenes.selectOption('root')
    await expect(stage.locator('canvas')).toBeVisible()
  })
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

const witnessAsset = url => /quran|witness/i.test(url)
const seedFaces = {
  section: ['endosperm', 'embryo'],
  ventral: ['groove', 'date-thread'],
  dorsal: ['dorsal-pit'],
  germination: ['cotyledonary-petiole'],
}

function normalArabic(value) {
  return value.normalize('NFD').replace(/[\u0640\p{M}]/gu, '').replace(/ٱ/g, 'ا').trim()
}

async function openPartWitness(reader, id, touch = false) {
  const { part, card, button, dialog } = reader
  const chip = part(id)
  const activate = locator => touch ? locator.tap() : locator.click()
  await activate(chip)
  const organ = { id, name: (await chip.innerText()).trim() }
  await expectName(reader, organ)
  await activate(button('definition'))
  await expect(card.locator('[data-part-text]')).toBeVisible()
  const toggle = button('quran')
  await expect(toggle).toBeVisible()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await activate(toggle)
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  const panel = dialog.locator('[data-palm-quran]')
  await expect(panel).toBeVisible()
  await expect(panel.locator('select[data-witness-select]')).toBeVisible()
  return panel
}

test('Quranic witnesses do not load on ordinary maps or appear in unrelated botanical definitions', async () => {
  await inReader(async reader => {
    const { assets, go, dialog, card, scenes, plants, part, button } = reader
    for (const profile of Object.values(examples)) {
      await go(profile.uuid)
      await expect(dialog).toHaveCount(0)
      assert.ok(!assets.some(witnessAsset), 'The map should not fetch Quranic illustrations or content')
    }
    await go(sidr, true)
    const panel = dialog.locator('[data-palm-quran]')
    for (const [slug, scene, id] of [['sidr', 'fruit', 'seeds'], ['khuzama', 'seed', 'cotyledons'], ['palm', 'root', 'laterals']]) {
      await plants.selectOption(slug)
      await scenes.selectOption(scene)
      const chip = part(id)
      await chip.click()
      await expectName(reader, { id, name: (await chip.innerText()).trim() })
      await button('definition').click()
      await expect(card.locator('[data-part-text]')).toBeVisible()
      await expect(button('quran')).toBeHidden()
      await expect(panel).toBeHidden()
    }
  })
})

test('date-seed faces change the physical geometry and keep the groove, filament, pit and emerging cotyledon distinct', async () => {
  await inReader(async reader => {
    const { go, dialog, scenes, canvas, part, card, button } = reader
    await go(palm, true)
    await scenes.selectOption('seed')
    const views = dialog.locator('button[data-seed-view]')
    await expect(views.first()).toBeVisible()
    const all = await views.evaluateAll(buttons => buttons.map(b => b.dataset.seedView))
    assert.deepEqual([...all].sort(), Object.keys(seedFaces).sort())
    let previous
    for (const [face, ids] of Object.entries(seedFaces)) {
      const selectFace = dialog.locator('button[data-seed-view="' + face + '"]')
      await selectFace.click()
      await expect(selectFace).toHaveAttribute('aria-pressed', 'true')
      await expect(scenes).toHaveValue('seed')
      await expect(card).toBeHidden()
      if (previous) await visiblyChanged(canvas, previous, 'Date seed face ' + face)
      for (const id of ids) await expect(part(id)).toBeVisible()
      if (face !== 'ventral') await expect(part('date-thread')).toBeHidden()
      if (face === 'ventral' || face === 'section') await expect(part('dorsal-pit')).toBeHidden()
      const focusId = ids[ids.length - 1], name = (await part(focusId).innerText()).trim()
      await inspectRenderedPart(reader, 'palm', focusId, false, { id: focusId, name })
      previous = await pixels(canvas)
    }
    await button('assemble').click()
    await expect(views.first()).toBeHidden()
  })
})

// Stable chapter/verse pairs and short distinctive strings avoid deriving each
// expectation from the same content file that populated the UI.
const witnessVerses = {
  trunk: [[19, 23, 'جذع النخلة'], [20, 71, 'جذوع النخل']],
  base: [[54, 20, 'أعجاز نخل منقعر'], [69, 7, 'أعجاز نخل خاوية']],
  spadix: [[50, 10, 'طلع نضيد'], [26, 148, 'طلعها هضيم']],
  spathe: [[55, 11, 'ذات الأكمام'], [41, 47, 'ثمرات من أكمامها']],
  bunch: [[6, 99, 'قنوان دانية']],
  stalk: [[36, 39, 'كالعرجون القديم']],
  rutab: [[19, 25, 'رطبا جنيا']],
  qitmir: [[35, 13, 'من قطمير']],
  thread: [[4, 49, 'فتيلا'], [4, 77, 'فتيلا'], [17, 71, 'فتيلا']],
  pit: [[4, 53, 'نقيرا'], [4, 124, 'نقيرا']],
  nawa: [[6, 95, 'فالق الحب والنوى']],
}

async function expectDrawnWitness(panel) {
  const canvas = panel.locator('[data-witness-canvas]')
  await expect(canvas).toBeVisible()
  await expect(canvas).toHaveAccessibleName(/.{10,}/u)
  const box = await canvas.boundingBox()
  assert.ok(box.width >= 150 && box.height >= 84, 'The witness should have room for a recognizable illustration')
  await expect.poll(async () => {
    const sample = await pixels(canvas, true)
    const sorted = [...sample].sort((a, b) => a - b)
    return sorted[Math.floor(sorted.length * .99)] - sorted[Math.floor(sorted.length * .03)]
  }, { message: 'The witness illustration has no visible drawing' }).toBeGreaterThan(24)
  return canvas
}

async function expectScientificWitness(panel, key) {
  await expect(panel).toHaveAttribute('data-current-witness', key)
  await expect(panel.locator('[data-witness-verses] blockquote')).toHaveCount(witnessVerses[key].length)
  const copy = await panel.innerText()
  assert.equal(copy, copy.normalize('NFC'), 'Witness text must use normalized Arabic')
  const normalized = normalArabic(copy)
  for (const [, , words] of witnessVerses[key]) {
    assert.ok(normalized.includes(normalArabic(words)), key + ' should display the quoted phrase ' + words)
  }
  const verses = panel.locator('a[data-verse-link]')
  const references = witnessVerses[key]
  await expect(verses).toHaveCount(references.length)
  const urls = await verses.evaluateAll(links => links.map(a => a.href))
  const actual = urls.map(href => {
    const url = new URL(href)
    assert.equal(url.origin, 'https://quran.ksu.edu.sa')
    const match = url.pathname.match(/\/sura(\d+)-aya(\d+)\.html$/)
    assert.ok(match, 'Expected a direct chapter and verse in ' + href)
    return [Number(match[1]), Number(match[2])]
  })
  assert.deepEqual(actual.sort(), references.map(([chapter, aya]) => [chapter, aya]).sort(), key + ' should link each verse to its exact location')
  const disclosure = panel.locator('[data-interpretations] summary')
  await disclosure.click()
  const tafsir = panel.locator('a[data-tafsir]')
  await expect(tafsir).toHaveCount(2)
  await expect(tafsir.first()).toBeVisible()
  await expect(tafsir.last()).toBeVisible()
  const commentators = await tafsir.evaluateAll(links => links.map(a => ({ name: a.innerText.trim(), url: a.href })))
  assert.equal(new Set(commentators.map(c => c.url)).size, 2)
  assert.equal(new Set(commentators.map(c => c.name)).size, 2)
  for (const { name, url } of commentators) {
    assert.match(name, /[ء-ي]{3}/u)
    assert.equal(new URL(url).origin, 'https://quran.ksu.edu.sa')
    assert.ok(references.some(([chapter, aya]) => new URL(url).pathname.endsWith('/sura' + chapter + '-aya' + aya + '.html')),
      'The commentary should concern one of the displayed verses in ' + key)
  }
  await disclosure.click()
  const directions = {
    qitmir: ['الغشاء', 'سطح النواة'],
    thread: ['بطن النواة', 'الخيط'],
    pit: ['ظهر النواة', 'نقرة'],
    nawa: ['الإنبات', 'عنق الفلقة'],
  }
  const caption = normalArabic(await panel.locator('figcaption').innerText())
  for (const direction of directions[key] || []) {
    assert.ok(caption.includes(normalArabic(direction)), key + ' should identify the illustrated structure in its caption')
  }
  const scientific = panel.locator('a[data-visual-reference]')
  await expect(scientific).toBeVisible()
  await expect(scientific).toHaveAttribute('href', /^https:\/\//)
  return expectDrawnWitness(panel)
}

test('palm witnesses show the cited Quranic passage, its commentaries and a drawing without backtracking', async () => {
  await inReader(async reader => {
    const { page, context, go, dialog, plants, scenes, button } = reader
    await go(palm, true)
    let allowDownload
    const loading = new Promise(resolve => { allowDownload = resolve })
    await context.route('**/palm-quran-panel-*.js', async route => {
      await loading
      await route.continue()
    }, { times: 1 })
    const opening = openPartWitness(reader, 'trunk')
    try {
      await expect(dialog.locator('[data-palm-quran]')).toHaveAttribute('aria-busy', 'true')
    } finally {
      allowDownload()
    }
    const panel = await opening
    const choose = panel.locator('select[data-witness-select]')
    const options = await choose.locator('option').evaluateAll(all => all.map(o => o.value))
    assert.deepEqual([...options].sort(), Object.keys(witnessVerses).sort())
    await expect(panel.locator('[data-witness="trunk"]')).toBeVisible()
    await expect(panel.locator('[data-witness="base"]')).toBeVisible()
    await panel.locator('[data-witness="base"]').click()
    await expect(choose).toHaveValue('base')
    const distinctSeeds = new Map()
    for (const key of Object.keys(witnessVerses)) {
      await choose.selectOption(key)
      await expect(choose).toHaveValue(key)
      await expect(plants).toHaveValue('palm')
      const canvas = await expectScientificWitness(panel, key)
      if (['qitmir', 'thread', 'pit', 'nawa'].includes(key)) distinctSeeds.set(key, await pixels(canvas, true))
    }
    for (const [a, b] of [['thread', 'pit'], ['qitmir', 'thread'], ['qitmir', 'nawa']]) {
      assert.ok(changed(distinctSeeds.get(a), distinctSeeds.get(b)) > 32, a + ' and ' + b + ' must show different structures')
    }
    await choose.selectOption('qitmir')
    const link = panel.locator('a[data-verse-link]').first()
    const expected = new URL(await link.getAttribute('href')), requestURL = new URL(expected)
    requestURL.hash = ''
    await context.route(requestURL.href, route => route.fulfill({contentType: 'text/html', body: '<title>فاطر ١٣</title>'}))
    const [verse] = await Promise.all([page.waitForEvent('popup'), link.click()])
    await expect(verse).toHaveURL(expected.href)
    await verse.close()
    await button('quran').click()
    await expect(panel).toBeHidden()
    await expect(scenes).toHaveValue('tree')
  })
})

test('phases reveal the spathe, the aging stalk and the three date-ripening states as distinct illustrations', async () => {
  await inReader(async reader => {
    const { go, page, plants, scenes } = reader
    await go(palm, true)
    const panel = await openPartWitness(reader, 'bunches')
    const choose = panel.locator('select[data-witness-select]')
    for (const [key, phases] of [['spathe', ['closed', 'open']], ['stalk', ['fresh', 'old']], ['rutab', ['bisr', 'rutab', 'tamr']]]) {
      await choose.selectOption(key)
      const switches = panel.locator('button[data-witness-phase]')
      assert.deepEqual((await switches.evaluateAll(els => els.map(el => el.dataset.witnessPhase))).sort(), [...phases].sort())
      const images = []
      for (const phase of phases) {
        const option = panel.locator('[data-witness-phase="' + phase + '"]')
        await option.click()
        await expect(option).toHaveAttribute('aria-pressed', 'true')
        const canvas = await expectScientificWitness(panel, key)
        const current = await pixels(canvas, true)
        for (const image of images) assert.ok(changed(image, current) > 32, key + ' has identical illustrations across phases')
        images.push(current)
      }
    }
    await panel.locator('[data-witness-canvas]').scrollIntoViewIfNeeded()
    await page.screenshot({ path: join(evidenceDir, 'date-ripening-witness-expanded.png'), scale: 'css' })
    await plants.selectOption('khuzama')
    await expect(panel).toBeHidden()
    await expect(reader.button('quran')).toBeHidden()
    await expect(scenes).toHaveValue('tree')
  })
})

test('qitmir opens by name from the date palm and at its selected membrane from the shared link', async () => {
  await inReader(async ({ page, dialog, scenes, canvas, button, part, card, go }) => {
    await go(palm, true)
    await expect(button('qitmir')).toBeInViewport()
    await button('qitmir').click()
    await expect(scenes).toHaveValue('qitmir')
    await expect(card.locator('[data-part-title]')).toContainText('القطمير')
    await expect(part('membrane')).toHaveAttribute('aria-pressed', 'true')
    await button('fruit').click()
    await button('peel').click()
    await expect(button('peel')).toHaveAccessibleName(/اكشف القطمير/)
    await button('peel').click()
    await expect(part('membrane')).toHaveAttribute('aria-pressed', 'true')
    await expect(button('peel')).toHaveAccessibleName(/ارفع القطمير/)
    await button('definition').click()
    await button('detail').click()
    await expect(scenes).toHaveValue('qitmir')

    await page.goto(origin + '/?uuid=' + palm + '&view=anatomy&part=qitmir')
    await expect(scenes).toHaveValue('qitmir')
    await expect(canvas).toBeVisible()
    await expect(card.locator('[data-part-title]')).toBeInViewport()
    await expect(button('definition')).toBeFocused()
    await expect(dialog.locator('[data-palm-quran]')).toBeHidden()
    await button('definition').press('Enter')
    await button('quran').click()
    await expect(dialog.locator('[data-witness-select]')).toHaveValue('qitmir')
    await expect(dialog.locator('[data-verse-link]')).toHaveAttribute('href', /sura35-aya13\.html$/)

    await page.goto(origin + '/?uuid=' + khuzama + '&view=anatomy&part=qitmir')
    await expect(scenes).toHaveValue('tree')
    await expect(button('qitmir')).toBeHidden()
  })
})

for (const width of [320, 390]) {
  test('the small date-seed structures open their own witness by touch at ' + width + 'px', async () => {
    await inReader(async reader => {
      const { go, page, dialog, scenes, part, button, card } = reader
      await page.goto(origin + '/?uuid=' + palm + '&view=anatomy&part=qitmir')
      await expect(scenes).toHaveValue('qitmir')
      await expect(part('membrane')).toHaveAttribute('aria-pressed', 'true')
      await expect(card.locator('[data-part-title]')).toBeInViewport()
      await expect(reader.canvas).toBeInViewport()
      assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
      await capture(page, dialog, 'qitmir-direct-' + width + '-expanded.png')
      await go(palm, true)
      for (const [scene, face, id, key] of [
        ['fruit', null, 'membrane', 'qitmir'],
        ['seed', 'ventral', 'date-thread', 'thread'],
        ['seed', 'dorsal', 'dorsal-pit', 'pit'],
      ]) {
        await scenes.selectOption(scene)
        if (face) await dialog.locator('button[data-seed-view="' + face + '"]').tap()
        const name = (await part(id).innerText()).trim()
        await inspectRenderedPart(reader, 'palm', id, true, { id, name })
        await button('definition').tap()
        await expect(card.locator('[data-part-title]')).toHaveText(name)
        await button('quran').tap()
        const panel = dialog.locator('[data-palm-quran]')
        await expect(panel).toBeVisible()
        await expect(panel.locator('select[data-witness-select]')).toHaveValue(key)
        await expectScientificWitness(panel, key)
        await expect(panel.locator('[data-witness-word]')).toBeVisible()
        await expect(panel.locator('[data-witness="' + (key === 'pit' ? 'thread' : 'pit') + '"]')).toBeHidden()
        assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'No sideways scrolling on a narrow phone')
        const illustration = panel.locator('[data-witness-canvas]')
        await illustration.scrollIntoViewIfNeeded()
        await expect(illustration).toBeInViewport()
        const bounds = await illustration.boundingBox()
        assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1)
        if (key === 'pit') await page.screenshot({ path: join(evidenceDir, 'date-pit-' + width + '-expanded.png'), scale: 'css' })
        await panel.locator('[data-act="close-quran"]').tap()
        await expect(panel).toBeHidden()
      }
    }, true, { width, height: width === 320 ? 568 : 844 })
  })
}

test('the date witness is keyboard operable and renders through the canvas fallback', async () => {
  await inReader(async reader => {
    const { context, go, part, page, button, dialog } = reader
    await context.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        return type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl' ? null : original.call(this, type, ...args)
      }
    })
    await go(palm, true)
    await part('fruits').focus()
    await page.keyboard.press('Space')
    await expect(button('definition')).toBeFocused()
    await expect(button('quran')).toBeHidden()
    await page.keyboard.press('Enter')
    await button('quran').focus()
    await page.keyboard.press('Space')
    const panel = dialog.locator('[data-palm-quran]')
    await expect(panel).toBeVisible()
    await expectScientificWitness(panel, 'rutab')
    const ripening = panel.locator('[data-witness-phase="tamr"]')
    await ripening.focus()
    await page.keyboard.press('Enter')
    await expect(ripening).toHaveAttribute('aria-pressed', 'true')
    await expectDrawnWitness(panel)
    await panel.locator('[data-act="close-quran"]').focus()
    await page.keyboard.press('Enter')
    await expect(panel).toBeHidden()
    await expect(button('definition')).toHaveAttribute('aria-expanded', 'true')
  })
})
