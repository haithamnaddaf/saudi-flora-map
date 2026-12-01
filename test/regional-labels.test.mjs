import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { mountMap } from '../reader/src/map.js'
import { regionCoverageValue } from '../reader/src/regional-coverage.js'

const regions = JSON.parse(await readFile(new URL('../public/data/saudi-regions.json', import.meta.url), 'utf8'))
const reference = {
  'SA-01': 'منطقة الرياض', 'SA-02': 'منطقة مكة المكرمة', 'SA-03': 'منطقة المدينة المنورة',
  'SA-04': 'المنطقة الشرقية', 'SA-05': 'منطقة القصيم', 'SA-06': 'منطقة حائل',
  'SA-07': 'منطقة تبوك', 'SA-08': 'منطقة الحدود الشمالية', 'SA-09': 'منطقة جازان',
  'SA-10': 'منطقة نجران', 'SA-11': 'منطقة الباحة', 'SA-12': 'منطقة الجوف', 'SA-14': 'منطقة عسير',
}

test('all thirteen reader labels use the full reference names on one horizontal baseline at a uniform size', () => {
  const dom = new JSDOM('<!doctype html><html lang="ar" dir="rtl"><body></body></html>', { pretendToBeVisual: true })
  const { document } = dom.window
  let width = 320
  dom.window.SVGElement.prototype.getBoundingClientRect = () => ({ width, height: width * 500 / 590 })
  const map = mountMap(document.body, regions)
  try {
    const coverage = new Map(regions.map(region => [region.id, regionCoverageValue(region, 1, 3, true)]))
    const census = new Map([...coverage].map(([id, value]) => [id, { ...value, label: value.label + '، إحصاء ٢٠٢٤' }]))
    for (const regionalValues of [coverage, census]) {
      map.update({ regionalValues, documented: Object.keys(reference) })
      for (width of [288, 320, 390, 768, 1280]) {
        dom.window.dispatchEvent(new dom.window.Event('resize'))
        for (const changeView of [() => map.reset(), () => map.fitArea('SA-11')]) {
          changeView()
          const labels = [...document.querySelectorAll('[data-region-label]')]
          assert.equal(labels.length, Object.keys(reference).length)
          assert.equal(new Set(labels.map(label => label.getAttribute('font-size'))).size, 1)
          const screenSize = Number(labels[0].getAttribute('font-size')) * width / map.getViewState().viewBox[2]
          assert.ok(screenSize >= 12 - 0.01 && screenSize <= 16 + 0.01)
          for (const label of labels) {
            const id = label.getAttribute('data-region-label')
            assert.equal(label.textContent, reference[id])
            assert.equal(label.children.length, 0)
            assert.equal(label.hasAttribute('transform'), false)
            assert.equal(label.getAttribute('text-anchor'), 'middle')
            assert.ok(document.querySelector('[data-region="' + id + '"]').getAttribute('aria-label').startsWith(reference[id] + '، '))
          }
        }
      }
    }
  } finally {
    map.destroy()
    dom.window.close()
  }
})
