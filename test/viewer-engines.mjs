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
  ['prickly-pear', 'a29bd48b-4cab-4ac9-851d-ef702fb3bdd9'],
  ['khuzama', 'f4fed0ca-96e4-4b9c-9474-e6e94f619a1a'],
  ['neom', '1617ad40-2151-48db-b580-d7a0088b903a'],
  ['wild-sidr', '21a57361-c893-4cc6-b292-78648ca6840d'],
  ['red-mangrove', '20dc5b54-4233-4ca2-abf2-5303fe58fe31'],
]
const withoutCoverage = new Set(['1617ad40-2151-48db-b580-d7a0088b903a', '20dc5b54-4233-4ca2-abf2-5303fe58fe31'])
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
const modelPath = slug => '/plant-view/models/' + slug + '.glb'

async function withMap(profile, uuid, run, { block, setup, clock = false, direct = false } = {}) {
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
      if (block && await block(url.pathname)) return route.fulfill({ status: 503, body: 'This local asset is unavailable' })
      return route.continue()
    })
    const page = await context.newPage()
    if (clock) await page.clock.install()
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(12_000)
    await page.goto(origin + '/?uuid=' + uuid + (direct ? '&view=3d' : ''))
    const widget = page.locator('saudi-flora-map')
    if (withoutCoverage.has(uuid)) await expect(widget.locator('.empty-state')).toContainText('لا تتوفر بيانات انتشار')
    await expect(widget).toHaveAttribute('data-map-available', String(!withoutCoverage.has(uuid)))
    await page.evaluate(() => document.fonts.ready.then(() => true))
    await painted(page)
    if (!direct) assert.deepEqual(requests.filter(r => isViewerResource(r.path)).map(r => r.path), [], 'Eager viewer resources')
    const activate = button => device.hasTouch ? button.tap() : button.click()
    await run({ page, widget, activate, requests })
    assert.deepEqual(requests.filter(r => r.path.includes('/spins/') || /\.(?:webp|jpg|jpeg)$/.test(r.path)).map(r => r.path), [],
      'A model-only viewer requested turntable photographs')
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
  await expect(trigger).toHaveAccessibleName('استعراض ثلاثي الأبعاد للنبتة')
  await expect(trigger).toBeVisible()
  await activate(trigger)
  const dialog = widget.locator('dialog.plant-view-dialog[open]')
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('.pv-tabs, button[data-mode], [role="tab"], img')).toHaveCount(0)
  return { trigger, dialog, frame:dialog.locator('.pv-frame'), stage:dialog.locator('.pv-stage'),
    action:key => dialog.locator('button[data-action="' + key + '"]') }
}

for (const profile of profiles) {
  test(engine + ' / ' + profile.name, async t => {
    for (const [slug, uuid] of plants) await t.test(slug, async inner => {
      await withMap(profile, uuid, async ({ page, widget, activate, requests }) => {
        const labels = await widget.locator('text[data-region-label]').evaluateAll(nodes => nodes.map(node => {
          const matrix = node.getScreenCTM()
          return { text: node.textContent, size: getComputedStyle(node).fontSize,
            horizontal: Math.abs(matrix.b) < 1e-5 && Math.abs(matrix.c) < 1e-5 }
        }))
        if (withoutCoverage.has(uuid)) {
          assert.equal(labels.length, 0)
        } else {
          assert.equal(labels.length, 13)
          assert.equal(new Set(labels.map(label => label.size)).size, 1)
          assert.ok(labels.every(label => label.horizontal && /^(منطقة |المنطقة الشرقية$)/.test(label.text)))
          assert.ok(labels.some(label => label.text === 'منطقة الحدود الشمالية'))
        }
        const selected = ['palm', 'adenium', 'prickly-pear', 'khuzama', 'neom', 'wild-sidr', 'red-mangrove'].includes(slug)
        const stem = join(evidence, profile.name + '-' + slug)
        if (slug === 'palm') await widget.screenshot({ path:stem + '-map.png', scale:'css' })
        const { trigger, dialog, frame, stage, action } = await controlsFor(widget, activate)
        const canvas = frame.locator('canvas[role="img"]')
        await expect(canvas).toBeVisible()
        await expect(stage).not.toHaveAttribute('aria-busy', 'true')
        await expect(dialog.locator('figcaption')).toHaveText('رسم نباتي تقريبي')
        const name = await dialog.getByRole('heading').innerText()
        await expect(canvas).toHaveAccessibleName(new RegExp(name))
        assert.deepEqual(requests.filter(r => r.path.startsWith('/plant-view/')).map(r => r.path).sort(),
          ['/plant-view/orbit.js', modelPath(slug)].sort(), 'Activation should load only the renderer and selected model')
        const modelBytes = await exactAsset(requests, modelPath(slug))
        assert.ok(modelBytes <= 2_000_000, 'The selected model exceeded the mobile size budget')
        await layout(dialog, profile.viewport.width)
        await painted(page)
        const initial = await modelPixels(frame)
        assert.ok(initial.filter(v => v < 210).length > initial.length * .01, 'The model canvas is blank')
        if (selected) await dialog.screenshot({ path:stem + '-first.png', scale:'css' })
        await activate(action('right'))
        await painted(page)
        const rotated = await modelPixels(frame)
        visualChange(initial, rotated, 'Rotating')
        if (slug === 'palm' && !profile.hasTouch) {
          await stage.focus()
          await page.keyboard.press('ArrowLeft')
          await painted(page)
          const keyboardView = await modelPixels(frame)
          visualChange(rotated, keyboardView, 'Keyboard rotation')
          await stage.scrollIntoViewIfNeeded()
          const box = await stage.boundingBox()
          const x = box.x + box.width / 2, y = box.y + box.height / 2
          await page.mouse.move(x, y)
          await page.mouse.down()
          await page.mouse.move(x - 58, y, { steps:6 })
          await page.mouse.up()
          await painted(page)
          visualChange(keyboardView, await modelPixels(frame), 'Dragging the model')
        }
        const beforeTilt = await modelPixels(frame)
        await activate(action('up'))
        await painted(page)
        const tilted = await modelPixels(frame)
        visualChange(beforeTilt, tilted, 'Tilting')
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
        const mount = dialog.locator('.pv-expand')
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
        inner.diagnostic('Selected GLB ' + modelBytes + ' bytes')
      })
    })
  })
}

test('direct links open the selected 3D model and return to its plant entry', async () => {
  for (const [slug, uuid] of plants.slice(-3)) {
    await withMap(profiles[0], uuid, async ({ page, widget, requests }) => {
      const dialog = widget.locator('dialog.plant-view-dialog[open]')
      await expect(dialog.locator('canvas[role="img"]')).toBeVisible()
      assert.deepEqual(requests.filter(r => r.path.endsWith('.glb')).map(r => r.path), [modelPath(slug)])
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
      await expect(widget.locator('.plant-view-trigger')).toBeFocused()
    }, { direct: true })
  }
})

test('Juniper has a map without a viewer trigger or any viewer download', async () => {
  await withMap(profiles[0], juniper, async ({ widget }) => {
    await expect(widget.locator('.plant-view-trigger')).toBeHidden()
    await expect(widget.locator('dialog.plant-view-dialog')).toHaveCount(0)
  })
})

for (const unavailable of ['model', 'renderer']) {
  test('Retry recovers a ' + unavailable + ' HTTP 503 in the same open dialog', async () => {
    const [slug, uuid] = plants[0]
    const blockedPath = unavailable === 'model' ? modelPath(slug) : '/plant-view/orbit.js'
    let offline = true
    await withMap(profiles[0], uuid, async ({ widget, activate, requests }) => {
      const { dialog, frame, stage, trigger } = await controlsFor(widget, activate)
      const retry = dialog.locator('.pv-retry')
      await expect(retry).toBeVisible()
      await expect(dialog.locator('[role="status"]')).toHaveText(/المجسّم/)
      await expect(stage).not.toHaveAttribute('aria-busy', 'true')
      await expect(frame.locator('canvas, img')).toHaveCount(0)
      const originalDialog = await dialog.elementHandle()
      offline = false
      await activate(retry)
      await expect(frame.locator('canvas[role="img"]')).toBeVisible()
      await expect(stage).not.toHaveAttribute('aria-busy', 'true')
      await expect(retry).toBeHidden()
      await expect(dialog.locator('figcaption')).toHaveText('رسم نباتي تقريبي')
      assert.ok(await originalDialog.evaluate(el => el.isConnected && el.hasAttribute('open')))
      assert.equal(requests.filter(r => r.path === blockedPath).length, 2)
      assert.equal(requests.filter(r => r.request.isNavigationRequest()).length, 1)
      await activate(dialog.locator('.pv-close'))
      await expect(trigger).toBeFocused()
    }, { block:path => offline && path === blockedPath })
  })
}

test('unavailable graphics contexts expose an accessible error and recover on retry', async () => {
  const [slug, uuid] = plants[0]
  await withMap(profiles[0], uuid, async ({ page, widget, activate, requests }) => {
    const { dialog, frame, stage } = await controlsFor(widget, activate)
    const retry = dialog.locator('.pv-retry')
    await expect(retry).toBeVisible()
    await expect(dialog.locator('[role="status"]')).toHaveText(/المجسّم/)
    await expect(stage).not.toHaveAttribute('aria-busy', 'true')
    await expect(frame.locator('canvas, img')).toHaveCount(0)
    await page.evaluate(() => { window.restoreCanvasContexts() })
    await activate(retry)
    await expect(frame.locator('canvas[role="img"]')).toBeVisible()
    await expect(retry).toBeHidden()
    assert.ok(requests.some(r => r.path === modelPath(slug)))
  }, { setup:context => context.addInitScript(() => {
    const prototype = HTMLCanvasElement.prototype
    const previous = prototype.getContext
    prototype.getContext = () => null
    window.restoreCanvasContexts = () => { prototype.getContext = previous }
  }) })
})

test('without WebGL the selected GLB renders in Canvas2D and can be rotated', async () => {
  const [, uuid] = plants[0]
  await withMap(profiles[0], uuid, async ({ page, widget, activate }) => {
    const { frame, stage, action } = await controlsFor(widget, activate)
    await expect(frame.locator('canvas[role="img"]')).toBeVisible()
    await expect(stage).not.toHaveAttribute('aria-busy', 'true')
    await painted(page)
    const first = await modelPixels(frame)
    assert.ok(first.filter(v => v < 210).length > first.length * .01)
    await activate(action('right'))
    await painted(page)
    visualChange(first, await modelPixels(frame), 'Software-rendered rotation')
  }, { setup:context => context.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind.includes('webgl') ? null : original.call(this, kind, ...args)
    }
  }) })
})

if (engine === 'chromium') {
  test('Retry starts a new renderer request while an older module is still stalled', async () => {
    const [, uuid] = plants[0]
    const slow = Promise.withResolvers()
    let rendererRequests = 0
    await withMap(profiles[0], uuid, async ({ page, widget, activate, requests }) => {
      try {
        const { dialog, stage, frame } = await controlsFor(widget, activate)
        await expect.poll(() => rendererRequests).toBe(1)
        await expect(stage).toHaveAttribute('aria-busy', 'true')
        // Simulate a full minute without waiting a minute in real time. Only the
        // first renderer response is held; the selected GLB can finish normally.
        await page.clock.fastForward(60_000)
        const retry = dialog.locator('.pv-retry')
        await expect(retry).toBeVisible()
        await activate(retry)
        await expect(frame.locator('canvas[role="img"]')).toBeVisible()
        await expect(stage).not.toHaveAttribute('aria-busy', 'true')
        const urls = requests.filter(r => r.path === '/plant-view/orbit.js').map(r => r.request.url())
        assert.equal(urls.length, 2)
        assert.equal(new Set(urls).size, 2, 'A still-pending module URL must be bypassed on retry')
        const late = page.waitForResponse(response => response.url() === urls[0])
        slow.resolve()
        await late
        await painted(page)
        await expect(retry).toBeHidden()
        await expect(frame.locator('canvas[role="img"]')).toBeVisible()
      } finally {
        slow.resolve()
      }
    }, { clock:true, block:async path => {
      if (path !== '/plant-view/orbit.js' || ++rendererRequests !== 1) return false
      await slow.promise
      return true
    } })
  })

  test('Without native showModal the model portal traps focus and returns it to the map', async () => {
    const [, uuid] = plants[0]
    await withMap(profiles[0], uuid, async ({ page, widget, activate }) => {
      const trigger = widget.getByRole('button', { name:'استعراض ثلاثي الأبعاد للنبتة' })
      await activate(trigger)
      const portal = page.locator('[data-flora-modal-portal]')
      const dialog = portal.locator('dialog.plant-view-dialog[open]')
      await expect(dialog).toBeVisible()
      await expect(dialog.locator('.pv-frame canvas[role="img"]')).toBeVisible()
      await expect(dialog.locator('.pv-stage')).not.toHaveAttribute('aria-busy', 'true')
      await expect(dialog.locator('.pv-close')).toBeFocused()
      const buttons = dialog.locator('button:visible:enabled')
      const first = buttons.first(), last = buttons.last()
      await first.focus()
      await page.keyboard.press('Shift+Tab')
      await expect(last).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(first).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(portal).toHaveCount(0)
      await expect(trigger).toBeFocused()
    }, { setup:context => context.addInitScript(() => {
      Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable:true, value:undefined })
    }) })
  })
}
