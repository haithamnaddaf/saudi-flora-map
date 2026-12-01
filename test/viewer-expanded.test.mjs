import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { before, test } from 'node:test'
import { build } from 'vite'
import { JSDOM } from 'jsdom'

const project = new URL('../', import.meta.url)
const src = new URL(existsSync(new URL('reader/src/', project)) ? 'reader/src/' : 'src/', project)
let openPlantViewer, openLegacyModal

before(async () => {
  // Bundle the source with its real inline CSS. Unit tests can run before a release build.
  async function load(name) {
    const [bundle] = await build({ configFile:false, logLevel:'silent',
      build:{ write:false, lib:{ entry:fileURLToPath(new URL(name + '.js', src)), formats:['es'] } } })
    const code = bundle.output.find(file => file.type === 'chunk').code
    return import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
  }
  openPlantViewer = (await load('plant-viewer')).openPlantViewer
  openLegacyModal = (await load('legacy-modal')).openLegacyModal
})

for (const native of [true, false]) {
  test((native ? 'Native' : 'Fallback') + ' dialog preserves the actual image caption and restores focus after expansion', async t => {
    const dom = new JSDOM('<body><button>الخريطة</button></body>', {url:'https://dictionary.example/entry'})
    const { window } = dom
    const { document } = window
    const trigger = document.querySelector('button')
    if (native) {
      window.HTMLDialogElement.prototype.showModal = function () { this.open = true }
      window.HTMLDialogElement.prototype.close = function () {
        this.open = false
        this.dispatchEvent(new window.Event('close'))
      }
    } else {
      window.HTMLDialogElement.prototype.showModal = undefined
    }
    const images = []
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'Image')
    Object.defineProperty(globalThis, 'Image', { configurable:true, value:function () {
      const image = new window.Image()
      images.push(image)
      return image
    } })
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, 'Image', previous)
      else delete globalThis.Image
      window.close()
    })
    const pending = Promise.withResolvers()
    const fetch = t.mock.method(globalThis, 'fetch', () => pending.promise)
    const sourceNote = 'صورة تقريبية مولّدة بالذكاء الاصطناعي بحسب المعجم.'
    const plant = native ? {name:'العدنة', scientificName:'Adenium obesum', slug:'adenium', feature:'أزهار وردية.'}
      : {name:'المانجروف الأبيض', scientificName:'Avicennia marina', slug:'mangrove', feature:'جذور تنفسية.', sourceNote}
    const view = openPlantViewer({ trigger, openLegacyModal, baseUrl:new URL('public/plant-view/', project), plant })
    t.after(() => view.close())
    const dialog = document.querySelector('dialog[open]')
    const find = selector => dialog.querySelector(selector)
    const expand = find('.pv-expand'), type = find('.pv-type')
    const model = find('button[data-mode="model"]')
    const escape = () => {
      if (!native) {
        document.dispatchEvent(new window.KeyboardEvent('keydown', {key:'Escape', bubbles:true, cancelable:true}))
      } else if (dialog.dispatchEvent(new window.Event('cancel', {cancelable:true}))) {
        dialog.close()
      }
    }

    images[0].onload()
    assert.equal(new URL(images[0].src).search, '?v=photo-1')
    assert.equal(type.textContent, 'صورة المعجم الأصلية')
    assert.equal(find('.pv-feature').hidden, native)
    assert.equal(find('.pv-feature').textContent, native ? '' : sourceNote)
    assert.equal(images[0].alt.includes(sourceNote), !native)
    find('[data-action="right"]').click()
    assert.equal(type.textContent, 'صورة المعجم الأصلية', 'Retain the caption while the next angle is pending')
    images[1].onload()
    assert.equal(type.textContent, 'زاوية معاد بناؤها من صورة المعجم')
    assert.ok(find('.pv-feature').hidden)
    assert.match(find('.pv-frame img').alt, /١٥ درجة/)
    model.click()
    assert.equal(type.textContent, 'زاوية معاد بناؤها من صورة المعجم', 'The source image remains visible while the model downloads')
    expand.focus()
    expand.click()
    assert.ok(dialog.hasAttribute('data-expanded'))
    assert.equal(expand.getAttribute('aria-controls'), find('.pv-stage').id)
    assert.equal(expand.getAttribute('aria-expanded'), 'true')
    assert.ok(find('.pv-tabs').hidden)
    assert.match(document.head.textContent, /overflow:hidden/)
    escape()
    assert.ok(dialog.open)
    assert.equal(expand.getAttribute('aria-expanded'), 'false')
    assert.equal(document.activeElement, expand)
    assert.equal(model.getAttribute('aria-pressed'), 'true')
    assert.equal(fetch.mock.callCount(), 1, 'Changing frame size must reuse the pending model')
    assert.equal(fetch.mock.calls[0].arguments[0].search, '?v=photo-1')
    assert.doesNotMatch(document.head.textContent, /overflow:hidden/)
    if (native) {
      expand.click()
      const fallback = new Promise(resolve => {
        const observer = new window.MutationObserver(() => {
          if (dialog.dataset.mode === 'spin') { observer.disconnect(); resolve() }
        })
        observer.observe(dialog, {attributes:true, attributeFilter:['data-mode']})
      })
      t.mock.method(console, 'warn', () => {})
      pending.resolve(new Response(null, {status:503}))
      await fallback
      assert.equal(dialog.hasAttribute('data-expanded'), false)
      assert.equal(document.activeElement, find('button[data-mode="spin"]'))
      assert.equal(type.textContent, 'زاوية معاد بناؤها من صورة المعجم')
      escape()
    } else {
      expand.click()
      find('.pv-close').click()
      pending.resolve(new Response(new ArrayBuffer(0)))
    }
    assert.equal(document.querySelector('dialog[open]'), null)
    assert.doesNotMatch(document.head.textContent, /overflow:hidden/)
    assert.equal(document.activeElement, trigger)
  })
}
