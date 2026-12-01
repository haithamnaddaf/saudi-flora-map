import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { before, test } from 'node:test'
import { build } from 'vite'
import { JSDOM } from 'jsdom'

const project = new URL('../', import.meta.url)
const src = new URL(existsSync(new URL('reader/src/plant-viewer.js', project)) ? 'reader/src/' : 'src/', project)
const media = new URL('public/plant-view/', project)
const plant = {name:'العدنة', scientificName:'Adenium obesum', slug:'adenium', initialPitch:20}
let openPlantViewer, openLegacyModal, modelBytes

before(async () => {
  async function load(name) {
    const [bundle] = await build({ configFile:false, logLevel:'silent',
      build:{ write:false, lib:{ entry:fileURLToPath(new URL(name + '.js', src)), formats:['es'] } } })
    const code = bundle.output.find(file => file.type === 'chunk').code
    return import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
  }
  openPlantViewer = (await load('plant-viewer')).openPlantViewer
  openLegacyModal = (await load('legacy-modal')).openLegacyModal
  modelBytes = await readFile(new URL('models/adenium.glb', media))
})

function fixture(t, fetchResponse, {native = true} = {}) {
  const { window } = new JSDOM('<body><button>الخريطة</button></body>', {url:'https://dictionary.example/entry'})
  const doc = window.document
  const trigger = doc.querySelector('button')
  if (native) {
    window.HTMLDialogElement.prototype.showModal = function () { this.open = true }
    window.HTMLDialogElement.prototype.close = function () {
      this.open = false
      this.dispatchEvent(new window.Event('close'))
    }
  } else {
    window.HTMLDialogElement.prototype.showModal = undefined
  }
  // The real renderer parses the real model. JSDOM has no drawing surface or
  // layout; the browser suite verifies actual pixels, gestures and dimensions.
  window.HTMLCanvasElement.prototype.getContext = kind => kind === '2d' ? {} : null
  const fetch = t.mock.method(globalThis, 'fetch', fetchResponse)
  const onClose = t.mock.fn()
  const view = openPlantViewer({ trigger, openLegacyModal, baseUrl:media, plant, onClose })
  const dialog = doc.querySelector('dialog[open]')
  const find = selector => dialog.querySelector(selector)
  const escape = () => {
    if (!native) {
      doc.dispatchEvent(new window.KeyboardEvent('keydown', {key:'Escape', bubbles:true, cancelable:true}))
    } else if (dialog.dispatchEvent(new window.Event('cancel', {cancelable:true}))) {
      dialog.close()
    }
  }
  t.after(() => { view.close(); window.close() })
  return { doc, trigger, dialog, find, escape, fetch, view, onClose }
}

for (const native of [true, false]) {
  test((native ? 'Native' : 'Fallback') + ' dialog opens the model directly and retains it through expansion', async t => {
    const pending = Promise.withResolvers()
    const { doc, trigger, dialog, find, escape, fetch } = fixture(t, () => pending.promise, { native })
    assert.ok(dialog.open)
    assert.equal(find('button[data-mode], .pv-tabs, img'), null)
    assert.equal(fetch.mock.callCount(), 1)
    const request = new URL(fetch.mock.calls[0].arguments[0])
    assert.ok(request.pathname.endsWith('/models/adenium.glb'))
    assert.equal(find('.pv-stage').getAttribute('aria-busy'), 'true')
    pending.resolve(new Response(modelBytes))
    await t.waitFor(() => assert.ok(find('canvas[role="img"]')))
    assert.match(find('canvas').getAttribute('aria-label'), /العدنة/)
    assert.equal(find('figcaption').textContent.trim(), 'رسم نباتي تقريبي')
    const canvas = find('canvas')
    const expand = find('.pv-expand')
    expand.focus()
    expand.click()
    assert.ok(dialog.hasAttribute('data-expanded'))
    assert.equal(expand.getAttribute('aria-controls'), find('.pv-stage').id)
    assert.equal(expand.getAttribute('aria-expanded'), 'true')
    assert.match(doc.head.textContent, /overflow:hidden/)
    escape()
    assert.ok(dialog.open)
    assert.equal(expand.getAttribute('aria-expanded'), 'false')
    assert.equal(doc.activeElement, expand)
    assert.equal(find('canvas'), canvas)
    assert.equal(fetch.mock.callCount(), 1)
    assert.doesNotMatch(doc.head.textContent, /overflow:hidden/)
    escape()
    assert.equal(doc.querySelector('dialog[open]'), null)
    assert.equal(doc.activeElement, trigger)
  })
}

test('a failed download can be retried in the same dialog', async t => {
  const replies = [new Response(null, {status:503}), new Response(modelBytes)]
  t.mock.method(console, 'warn', () => {})
  const { dialog, find, fetch } = fixture(t, () => Promise.resolve(replies.shift()))
  await t.waitFor(() => assert.equal(find('.pv-retry').hidden, false))
  assert.ok(find('[role="status"]').textContent.trim())
  assert.equal(find('img, canvas, button[data-mode]'), null)
  find('.pv-retry').click()
  await t.waitFor(() => assert.ok(find('canvas[role="img"]')))
  assert.equal(fetch.mock.callCount(), 2)
  assert.ok(fetch.mock.calls.every(call => new URL(call.arguments[0]).pathname.endsWith('/models/adenium.glb')))
  assert.ok(dialog.open)
  assert.equal(find('.pv-retry').hidden, true)
  assert.equal(find('figcaption').textContent.trim(), 'رسم نباتي تقريبي')
})

test('closing aborts an in-flight model and ignores its late response', async t => {
  const pending = Promise.withResolvers()
  const { doc, trigger, dialog, fetch, view, onClose } = fixture(t, () => pending.promise)
  const signal = fetch.mock.calls[0].arguments[1].signal
  assert.equal(signal.aborted, false)
  view.close()
  assert.equal(signal.aborted, true)
  pending.resolve(new Response(modelBytes))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(doc.querySelector('dialog[open]'), null)
  assert.equal(dialog.querySelector('canvas, img'), null)
  assert.equal(doc.activeElement, trigger)
  assert.equal(onClose.mock.callCount(), 1)
})
