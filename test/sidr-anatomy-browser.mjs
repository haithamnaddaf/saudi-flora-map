import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { chromium, expect, firefox, webkit } from '@playwright/test'
import { preview } from 'vite'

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
    await run({ page, context, dialog, canvas, scenes, button, part, widget, trigger, go, assets })
    assert.deepEqual(external, [], 'The viewer fetched an external dependency')
    assert.deepEqual(errors, [], 'Uncaught reader errors')
  } finally {
    await context.close()
  }
}

// Read the composited canvas crop, so this also covers WebGL implementations that clear their drawing buffers.
// Downsampled luminance allows every engine to use its native antialiasing without platform golden images.
async function pixels(canvas) {
  const png = await canvas.screenshot({ scale: 'css', animations: 'disabled' })
  return canvas.evaluate(async (_canvas, encoded) => {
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

test('ordinary entry keeps the map empty and opens the anatomy only on request', async () => {
  await inReader(async ({ page, go, dialog, trigger, widget, canvas, button, assets }) => {
    await go(sidr)
    await expect(trigger).toBeVisible()
    await noCoverage(widget)
    await expect(dialog).toHaveCount(0)
    assert.deepEqual(assets.filter(anatomyAsset), [], 'Lazy model files were loaded with the empty map')
    await trigger.focus()
    await page.keyboard.press('Enter')
    await expect(dialog).toBeVisible()
    assert.ok(await dialog.evaluate(el => el.matches(':modal')), 'This entry must present a native modal dialog')
    await expect(canvas).toBeVisible()
    assert.ok(assets.some(anatomyAsset), 'Opening the anatomy should fetch its lazy viewer')
    const status = dialog.locator('[data-sidr-status]')
    assert.ok(await status.evaluate(el => el.getAttribute('aria-live') === 'polite' || el.getAttribute('role') === 'status'))
    const original = await pixels(canvas)
    await capture(page, dialog, 'sidr-tree-first.png')
    await button('rotate-right').focus()
    await page.keyboard.press('Enter')
    await visiblyChanged(canvas, original, 'Keyboard rotation')
    const rotated = await pixels(canvas)
    await button('rotate-left').click()
    await visiblyChanged(canvas, rotated, 'Reverse rotation')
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

test('all nine scenes, the Siwar and NCVC records, translations, and individually detachable petals', async () => {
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
    await part('leaves').click()
    const source = dialog.locator('a[data-sidr-source]')
    await expect(source).toBeVisible()
    await expect(source).toHaveAttribute('href', siwarUrl)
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
    await expect(source).toHaveAttribute('href', ncvcUrl)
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

test('dragging a real fruit surface detaches it, and Assemble restores it', async () => {
  await inReader(async ({ page, go, canvas, scenes, dialog, part, button }) => {
    await go(sidr, true)
    await scenes.selectOption('fruit')
    // Locate a surface by actually picking the drawing. A button click only supplies a deliberately different starting selection.
    let surface, selected
    for (const [rx, ry] of [[.5,.5], [.42,.45], [.6,.45], [.35,.53], [.62,.57], [.48,.67]]) {
      await part('seeds').click()
      const p = await point(canvas, rx, ry)
      await page.mouse.click(p.x, p.y)
      selected = await dialog.locator('[data-part][aria-pressed="true"]').getAttribute('data-part')
      if (selected !== 'seeds') { surface = p; break }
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

test('a narrow touch viewport supports taps and direct touch rotation', async () => {
  await inReader(async ({ page, context, go, canvas, scenes, button, part, dialog, trigger }) => {
    await go(sidr)
    await trigger.tap()
    await expect(dialog).toBeVisible()
    await scenes.selectOption('tree')
    await part('trunk').tap()
    await expect(part('trunk')).toHaveAttribute('aria-pressed', 'true')
    await button('separate').tap()
    await expect(part('trunk')).toHaveAttribute('data-detached', /.*/)
    await button('assemble').tap()
    const before = await pixels(canvas)
    if (engine === 'chromium' || engine === 'msedge') {
      // Playwright exposes taps on every engine. Chromium's input protocol also sends a native multipoint touch stream.
      const session = await context.newCDPSession(page)
      const p = await point(canvas, .07, .15)
      try {
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] })
        for (let step = 1; step <= 6; step++) {
          await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
          await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x + step * 11, y: p.y + step * 3 }] })
        }
        await session.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]})
      } finally { await session.detach() }
    } else await button('rotate-right').tap()
    await visiblyChanged(canvas, before, 'Touch rotation')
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
