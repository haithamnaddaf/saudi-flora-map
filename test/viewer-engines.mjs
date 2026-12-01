import assert from 'node:assert/strict'
import { mkdir, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { chromium, devices, expect, firefox, webkit } from '@playwright/test'
import { preview } from 'vite'

const engine = process.argv[2] ?? 'chromium'
const engines = { chromium, firefox, webkit, msedge: chromium }
assert.ok(Object.hasOwn(engines, engine), 'Choose chromium, firefox, webkit or msedge')
const dist = new URL('../dist/', import.meta.url)
const evidence = join(process.env.RUNNER_TEMP ?? tmpdir(), 'flora-viewer-evidence', engine)
const plants = [
  ['palm', '2e616c6d-d044-4ef3-981c-99b358724605'],
  ['acacia', '75778c46-c2eb-433b-9880-54a755d54042'],
  ['mangrove', 'bcd2ef39-7f1c-457d-8aa2-ce422c96f17d'],
  ['adenium', 'c3437b95-de08-4c35-bdcd-2429b81d3746'],
  ['lavender', '0eb38a71-2f5a-494d-890b-2a38b2d95014'],
]
const juniper = 'c1c50e15-45ff-42ba-8973-3d4a74aa0724'
const profiles = [{ name: 'desktop', viewport: { width: 1280, height: 800 } }]
const phone = engine === 'webkit' ? 'iPhone 13' : engine === 'chromium' ? 'Pixel 7' : null
for (const [width, height] of [[320, 568], [390, 844], [844, 390]]) {
  const device = phone && devices[phone + (width > height ? ' landscape' : '')]
  const label = engine === 'webkit' ? 'iphone-emulation' : engine === 'chromium' ? 'android-emulation' : 'desktop-resized'
  profiles.push({ name: label + '-' + width + 'x' + height, ...device, screen: { width, height }, viewport: { width, height } })
}
if (engine === 'webkit') profiles.push({ name: 'ipad-emulation', ...devices['iPad Mini'] })

let server, origin, browser
before(async () => {
  await mkdir(evidence, { recursive: true })
  server = await preview({ configFile: new URL('../vite.config.js', import.meta.url).pathname,
    preview: { host: '127.0.0.1', port: 0, strictPort: true }, logLevel: 'error' })
  origin = 'http://127.0.0.1:' + server.httpServer.address().port
  browser = await engines[engine].launch(engine === 'msedge' ? { channel: 'msedge' } : {})
  console.log('Browser: ' + engine + ' ' + browser.version() + ' on ' + process.platform)
})
after(async () => {
  try { await browser?.close() } finally { await server?.close() }
})

const isViewerResource = path => path.startsWith('/plant-view/') || /\/assets\/plant-viewer-[\w-]+\.(?:js|css)$/.test(path)
const spinPath = (slug, n, format = 'webp') => '/plant-view/spins/' + slug + '/' + n + '.' + format
const versionedAsset = path => origin + path + '?v=photo-1'
const modelPath = slug => '/plant-view/models/' + slug + '.glb'

async function withMap(profile, uuid, run, { block, setup } = {}) {
  const { name, defaultBrowserType, ...device } = profile
  const context = await browser.newContext({ ...device, locale: 'ar-SA', serviceWorkers: 'block' })
  const requests = [], external = [], errors = []
  try {
    if (setup) await setup(context)
    // No target URL is accepted from CI or the command line. Only the built reader on this loopback origin is reachable.
    await context.route('**/*', async route => {
      const url = new URL(route.request().url())
      if (url.origin !== origin) {
        external.push(url.origin)
        return route.abort('blockedbyclient')
      }
      requests.push({ path: url.pathname, request: route.request() })
      if (block?.(url.pathname)) return route.fulfill({ status: 503, body: 'This local asset is unavailable' })
      return route.continue()
    })
    const page = await context.newPage()
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(12_000)
    await page.goto(origin + '/?uuid=' + uuid)
    const widget = page.locator('saudi-flora-map')
    await expect(widget).toHaveAttribute('data-map-available', 'true')
    await page.evaluate(() => document.fonts.ready.then(() => true))
    await painted(page)
    assert.deepEqual(requests.filter(r => isViewerResource(r.path)).map(r => r.path), [], 'Eager viewer resources')
    const activate = button => device.hasTouch ? button.tap() : button.click()
    await run({ page, widget, activate, requests })
    assert.deepEqual(external, [], 'External requests attempted by the public reader')
    assert.deepEqual(errors, [], 'Unhandled page errors')
  } finally {
    await context.close()
  }
}

function painted(page) {
  return page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))))
}

async function layout(dialog, expectedWidth) {
  const state = await dialog.evaluate(el => {
    const doc = el.ownerDocument, viewport = doc.documentElement
    const bounds = el.getBoundingClientRect()
    const smallButtons = [...el.querySelectorAll('button')].filter(b => b.getClientRects().length)
      .filter(b => { const r = b.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5 })
    return {
      width: innerWidth,
      pageFits: viewport.scrollWidth <= viewport.clientWidth + 1,
      dialogFits: el.scrollWidth <= el.clientWidth + 1 && bounds.left >= -1 && bounds.right <= innerWidth + 1,
      smallButtons: smallButtons.map(b => b.getAttribute('aria-label') || b.textContent),
    }
  })
  assert.deepEqual(state, { width: expectedWidth, pageFits: true, dialogFits: true, smallButtons: [] })
}

async function exactAsset(requests, path) {
  const matches = requests.filter(r => r.path === path)
  assert.equal(matches.length, 1, 'Expected one request for ' + path)
  const response = await matches[0].request.response()
  assert.ok(response?.ok(), path + ' did not load')
  const bytes = (await response.body()).length
  assert.equal(bytes, (await stat(new URL(path.slice(1), dist))).size, 'Wrong delivered file size for ' + path)
  return bytes
}

// Sample the browser's composited screenshot, including real WebGL pixels or the Canvas2D fallback.
// No platform-specific golden images. The crop excludes the angle badge and surrounding controls.
async function modelPixels(frame) {
  const png = await frame.screenshot({ scale: 'css', animations: 'disabled' })
  return frame.evaluate(async (_, encoded) => {
    const bytes = Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0))
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 80
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, image.width * .05, image.height * .04, image.width * .90, image.height * .78, 0, 0, 80, 80)
    image.close()
    const { data } = ctx.getImageData(0, 0, 80, 80)
    const luminance = []
    for (let i = 0; i < data.length; i += 4) luminance.push((data[i] + 2 * data[i + 1] + data[i + 2]) >> 2)
    return luminance
  }, png.toString('base64'))
}

function visualChange(previous, current, action) {
  const changed = current.filter((v, i) => Math.abs(v - previous[i]) >= 9).length
  assert.ok(changed > current.length * .005, action + ' did not visibly change the model (' + changed + ' sampled pixels)')
}

async function controlsFor(widget, activate) {
  const trigger = widget.locator('.plant-view-trigger')
  await expect(trigger).toBeVisible()
  await activate(trigger)
  const dialog = widget.locator('dialog.plant-view-dialog[open]')
  await expect(dialog).toBeVisible()
  return { trigger, dialog, frame: dialog.locator('.pv-frame'), image: dialog.locator('.pv-frame img'),
    model: dialog.locator('button[data-mode="model"]'), action: key => dialog.locator('button[data-action="' + key + '"]') }
}

for (const profile of profiles) {
  test(engine + ' / ' + profile.name, async t => {
    for (const [slug, uuid] of plants) await t.test(slug, async inner => {
      await withMap(profile, uuid, async ({ page, widget, activate, requests }) => {
        const { trigger, dialog, frame, image, model, action } = await controlsFor(widget, activate)
        const labels = await widget.locator('text[data-region-label]').evaluateAll(nodes => nodes.map(node => {
          const matrix = node.getScreenCTM()
          return { text: node.textContent, size: getComputedStyle(node).fontSize,
            horizontal: Math.abs(matrix.b) < 1e-5 && Math.abs(matrix.c) < 1e-5 }
        }))
        assert.equal(labels.length, 13)
        assert.equal(new Set(labels.map(label => label.size)).size, 1)
        assert.ok(labels.every(label => label.horizontal && /^(منطقة |المنطقة الشرقية$)/.test(label.text)))
        assert.ok(labels.some(label => label.text === 'منطقة الحدود الشمالية'))
        const first = spinPath(slug, '00')
        await expect(image).toHaveAttribute('src', versionedAsset(first))
        await expect(image).toHaveJSProperty('naturalWidth', 600)
        await expect(image).toHaveJSProperty('naturalHeight', slug === 'acacia' ? 450 : 400)
        await expect(dialog.locator('.pv-type')).toHaveText('صورة المعجم الأصلية')
        if (slug === 'mangrove') await expect(dialog.locator('figcaption')).toContainText('مولّدة بالذكاء الاصطناعي')
        const preload = requests.filter(r => r.path.startsWith('/plant-view/')).map(r => r.path)
        assert.deepEqual(preload, [first], 'Opening the viewer should fetch a single plant image')
        const firstBytes = await exactAsset(requests, first)
        assert.ok(firstBytes <= 82_000, 'First photograph exceeded the 82 kB mobile budget')
        await layout(dialog, profile.viewport.width)
        const selected = slug === 'palm' || slug === 'adenium'
        const stem = join(evidence, profile.name + '-' + slug)
        if (selected) await dialog.screenshot({ path: stem + '-first.png', scale: 'css' })

        await activate(action('right'))
        await expect(image).toHaveAttribute('src', versionedAsset(spinPath(slug, '01')))
        await expect(dialog.locator('.pv-type')).toHaveText('زاوية معاد بناؤها من صورة المعجم')
        const permitted = ['00', '01', '02'].map(n => spinPath(slug, n))
        assert.ok(requests.filter(r => r.path.startsWith('/plant-view/')).every(r => permitted.includes(r.path)),
          'A spin step fetched another plant, a distant frame, or the 3D viewer')

        const stage = dialog.locator('.pv-stage')
        if (slug === 'palm' && !profile.hasTouch) {
          await stage.focus()
          await page.keyboard.press('ArrowLeft')
          await expect(image).toHaveAttribute('src', versionedAsset(first))
          await stage.scrollIntoViewIfNeeded()
          const box = await stage.boundingBox()
          const x = box.x + box.width / 2, y = box.y + box.height / 2
          await page.mouse.move(x, y)
          await page.mouse.down()
          await page.mouse.move(x - 58, y, { steps: 6 })
          await page.mouse.up()
          await expect(image).not.toHaveAttribute('src', versionedAsset(first))
        }
        await activate(model)
        await expect(dialog.locator('.pv-stage')).not.toHaveAttribute('aria-busy', 'true')
        await expect(model).toHaveAttribute('aria-pressed', 'true')
        await expect(frame.locator('canvas').first()).toBeVisible()
        await layout(dialog, profile.viewport.width)
        await painted(page)
        const initial = await modelPixels(frame)
        assert.ok(initial.filter(v => v < 210).length > initial.length * .01, 'The model canvas is blank')
        await activate(action('up'))
        await painted(page)
        const tilted = await modelPixels(frame)
        visualChange(initial, tilted, 'Tilting')
        await activate(action('plus'))
        await painted(page)
        const zoomed = await modelPixels(frame)
        visualChange(tilted, zoomed, 'Zooming')
        if (selected) await dialog.screenshot({ path: stem + '-zoom.png', scale: 'css' })
        if (slug === 'palm' && profile.hasTouch) {
          await stage.scrollIntoViewIfNeeded()
          const box = await stage.boundingBox()
          const x = box.x + box.width / 2, y = box.y + box.height / 2
          await page.touchscreen.tap(x, y)
          await page.touchscreen.tap(x, y)
          await painted(page)
          visualChange(zoomed, await modelPixels(frame), 'Double-tapping the model')
        }
        assert.deepEqual(requests.filter(r => r.path.endsWith('.glb')).map(r => r.path), [modelPath(slug)])
        const modelBytes = await exactAsset(requests, modelPath(slug))
        const mount = dialog.locator('.pv-expand')
        await expect(dialog.locator('.pv-type')).toHaveText('رسم نباتي تقريبي')
        const originalCanvas = await frame.locator('canvas').first().elementHandle()
        await activate(mount)
        await expect(mount).toHaveAttribute('aria-expanded', 'true')
        await painted(page)
        const expanded = await dialog.evaluate(el => {
          const panel = el.getBoundingClientRect(), stage = el.querySelector('.pv-stage').getBoundingClientRect()
          const commands = el.querySelector('.pv-controls').getBoundingClientRect()
          return { fills: Math.abs(panel.width - innerWidth) < 2 && Math.abs(panel.height - innerHeight) < 2,
            stageWide: stage.width >= innerWidth * .85, height: stage.height,
            controlsInView: commands.bottom <= innerHeight + 1 && commands.top >= 0,
            pageFits: el.scrollWidth <= el.clientWidth + 1 }
        })
        assert.ok(expanded.fills && expanded.stageWide && expanded.controlsInView && expanded.pageFits,
          'Expanded layout: ' + JSON.stringify(expanded))
        assert.ok(expanded.height >= profile.viewport.height * .36, 'The model stage failed to grow')
        assert.ok(await originalCanvas.evaluate(node => node.isConnected), 'Expanding should retain the model')
        if (selected) await dialog.screenshot({path:stem + '-expanded.png', scale:'css'})
        await page.keyboard.press('Escape')
        await expect(mount).toHaveAttribute('aria-expanded', 'false')
        await expect(dialog).toBeVisible()
        assert.equal(requests.filter(r => r.path === modelPath(slug)).length, 1, 'Resizing reloaded the GLB')
        await page.keyboard.press('Escape')
        await expect(dialog).toHaveCount(0)
        await expect(trigger).toBeFocused()
        inner.diagnostic('First WebP ' + firstBytes + ' bytes; selected GLB ' + modelBytes + ' bytes')
      })
    })
  })
}

test('Juniper has a map without a viewer trigger or any viewer download', async () => {
  await withMap(profiles[0], juniper, async ({ widget }) => {
    await expect(widget.locator('.plant-view-trigger')).toBeHidden()
    await expect(widget.locator('dialog.plant-view-dialog')).toHaveCount(0)
  })
})

test('A browser denied WebP shows the same angle as a 384px JPEG and keeps spinning', async () => {
  const [slug, uuid] = plants[0]
  const first = spinPath(slug, '00'), jpeg = n => spinPath(slug, n, 'jpg')
  await withMap(profiles[0], uuid, async ({ widget, activate, requests }) => {
    const { dialog, image, action } = await controlsFor(widget, activate)
    await expect(image).toHaveAttribute('src', versionedAsset(jpeg('00')))
    await expect(image).toHaveJSProperty('naturalWidth', 384)
    await expect(image).toHaveJSProperty('naturalHeight', 256)
    assert.deepEqual(requests.filter(r => r.path.startsWith('/plant-view/')).map(r => r.path), [first, jpeg('00')])
    await exactAsset(requests, jpeg('00'))
    for (const [direction, n] of [['right', '01'], ['right', '02'], ['left', '01']]) {
      await activate(action(direction))
      await expect(image).toHaveAttribute('src', versionedAsset(jpeg(n)))
      await expect(image).toHaveJSProperty('naturalWidth', 384)
    }
    await expect(dialog.locator('.pv-retry')).toBeHidden()
    await expect(dialog.locator('[data-mode="spin"]')).toHaveAttribute('aria-pressed', 'true')
    assert.ok(!requests.some(r => r.path.endsWith('.glb') || r.path.endsWith('/orbit.js')))
  }, { block: path => path.startsWith('/plant-view/spins/') && path.endsWith('.webp') })
})

test('After both image formats fail, Retry restores the angle in the same open viewer', async () => {
  const [slug, uuid] = plants[0], first = spinPath(slug, '00'), backup = spinPath(slug, '00', 'jpg')
  let blockImages = true
  await withMap(profiles[0], uuid, async ({ widget, activate, requests }) => {
    const { dialog, image } = await controlsFor(widget, activate)
    const retry = dialog.locator('.pv-retry')
    await expect(retry).toBeVisible()
    await expect(dialog.locator('.pv-status')).toContainText('تعذّر تحميل هذه الزاوية')
    const attempts = () => requests.filter(r => r.path.startsWith('/plant-view/spins/')).map(r => r.path)
    assert.deepEqual(attempts(), [first, backup])
    const originalDialog = await dialog.elementHandle()
    blockImages = false
    await activate(retry)
    await expect(image).toHaveAttribute('src', versionedAsset(first))
    await expect(image).toHaveJSProperty('naturalWidth', 600)
    await expect(retry).toBeHidden()
    assert.deepEqual(attempts(), [first, backup, first])
    assert.ok(await originalDialog.evaluate(el => el.isConnected && el.hasAttribute('open')))
    assert.equal(requests.filter(r => r.request.isNavigationRequest()).length, 1)
  }, { block: path => blockImages && (path === first || path === backup) })
})

test('A model 503 returns to the turntable and the same viewer can retry the model', async () => {
  const [slug, uuid] = plants[0], glb = modelPath(slug)
  let blockModel = true
  await withMap(profiles[0], uuid, async ({ widget, activate, requests }) => {
    const { trigger, dialog, image, frame, model } = await controlsFor(widget, activate)
    await expect(image).toHaveJSProperty('naturalWidth', 600)
    await activate(model)
    await expect(dialog.locator('.pv-status')).toContainText('تعذّر تشغيل المجسّم')
    await expect(dialog.locator('[data-mode="spin"]')).toHaveAttribute('aria-pressed', 'true')
    blockModel = false
    await activate(model)
    await expect(frame.locator('canvas').first()).toBeVisible()
    await expect(model).toHaveAttribute('aria-pressed', 'true')
    assert.equal(requests.filter(r => r.path === glb).length, 2)
    await activate(dialog.locator('.pv-close'))
    await expect(trigger).toBeFocused()
  }, { block: path => blockModel && path === glb })
})

for (const policy of ['connection-missing', 'saveData-undeclared', 'saveData-enabled']) {
  test('No speculative frame with ' + policy, async () => {
    const [slug, uuid] = plants[0]
    await withMap(profiles[0], uuid, async ({ page, widget, activate, requests }) => {
      const { image, action } = await controlsFor(widget, activate)
      const requested = () => requests.filter(r => r.path.startsWith('/plant-view/spins/')).map(r => r.path)
      const expected = [spinPath(slug, '00')]
      await expect(image).toHaveAttribute('src', versionedAsset(expected[0]))
      for (const n of ['01', '02']) {
        await activate(action('right'))
        expected.push(spinPath(slug, n))
        await expect(image).toHaveAttribute('src', versionedAsset(spinPath(slug, n)))
        await painted(page)
        assert.deepEqual(requested(), expected)
      }
    }, { setup: context => context.addInitScript(value => {
      const connection = value === 'connection-missing' ? undefined : value === 'saveData-enabled' ? { saveData: true } : {}
      Object.defineProperty(navigator, 'connection', { configurable: true, value: connection })
    }, policy) })
  })
}

if (engine === 'chromium') {
  test('Without native showModal the portal opens, traps focus and returns focus after Escape', async () => {
    const [, uuid] = plants[0]
    await withMap(profiles[0], uuid, async ({ page, widget, activate }) => {
      const trigger = widget.locator('.plant-view-trigger')
      await activate(trigger)
      const portal = page.locator('[data-flora-modal-portal]')
      const dialog = portal.locator('dialog.plant-view-dialog[open]')
      await expect(dialog).toBeVisible()
      await expect(dialog.locator('.pv-frame img')).toHaveJSProperty('naturalWidth', 600)
      const close = dialog.locator('.pv-close')
      await expect(close).toBeFocused()
      await page.keyboard.press('Shift+Tab')
      await expect(dialog.locator('[data-action="reset"]')).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(close).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(portal).toHaveCount(0)
      await expect(trigger).toBeFocused()
    }, { setup: context => context.addInitScript(() => {
      Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: undefined })
    }) })
  })
}
