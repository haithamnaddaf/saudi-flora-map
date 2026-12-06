import assert from 'node:assert/strict'
import test from 'node:test'
import { verticalAnatomy } from '../reader/src/anatomy-disassembly.js'
import { gardenProfiles } from '../reader/src/garden-profiles.js'
import { createSidrRenderer } from '../reader/src/sidr-renderer.js'

const pitch = 5
const angle = pitch * Math.PI / 180

function screenBox({ positions }) {
  let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]
    const y = Math.cos(angle) * positions[i + 1] - Math.sin(angle) * positions[i + 2]
    left = Math.min(left, x); right = Math.max(right, x)
    bottom = Math.min(bottom, y); top = Math.max(top, y)
  }
  return { left, right, bottom, top }
}

test('the fixed longitudinal layout gives every organ a separate visible silhouette and the roots the lowest tier', () => {
  for (const [species, profile] of Object.entries(gardenProfiles)) {
    const whole = profile.build('tree')
    const laidOut = verticalAnatomy(whole, profile.build, pitch)
    assert.deepEqual(laidOut.map(part => part.id).sort(), profile.scenes.tree.parts.map(part => part.id).sort())
    const boxes = laidOut.map(screenBox)
    assert.equal(laidOut.at(-1).id, 'roots')
    for (let i = 0; i < laidOut.length; i++) {
      const part = laidOut[i], a = boxes[i]
      assert.ok(part.positions.length > 0 && part.indices.length > 0)
      assert.equal(part.colors.length, part.positions.length)
      assert.ok(part.indices instanceof Uint16Array && part.indices.every(index => index < part.positions.length / 3))
      assert.ok(a.right > a.left && a.top > a.bottom)
      for (let j = 0; j < i; j++) {
        const b = boxes[j]
        assert.ok((a.bottom + a.top) / 2 < (b.bottom + b.top) / 2)
        assert.ok(a.right < b.left || a.left > b.right || a.top < b.bottom || a.bottom > b.top,
          species + '/' + part.id + ' collides with ' + laidOut[j].id)
      }
    }
  }
})

test('a tap can finish the unfolding immediately and select each actual organ on a narrow software canvas', t => {
  const frames = new Map()
  let sequence = 0
  const globals = {
    window: { devicePixelRatio: 1, addEventListener() {}, removeEventListener() {} },
    requestAnimationFrame: fn => { frames.set(++sequence, fn); return sequence },
    cancelAnimationFrame: id => frames.delete(id),
  }
  for (const [key, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key])
  }
  const bounds = { width: 276, height: 242 }
  const canvas = {
    parentElement: {},
    getBoundingClientRect: () => bounds,
    addEventListener() {}, removeEventListener() {},
    getContext: type => type === '2d' ? context : null,
  }
  const context = {
    canvas, putImageData() {},
    createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
  }
  const renderer = createSidrRenderer(canvas, false)
  for (const [species, profile] of Object.entries(gardenProfiles)) {
    renderer.setScene(profile.build('tree'), new Map(), pitch, false, { vertical: true, build: profile.build })
    const before = renderer.anchor('roots')
    assert.equal(renderer.finishUnfold(), true)
    assert.equal(renderer.finishUnfold(), false)
    const after = renderer.anchor('roots')
    assert.ok(after && (!before || after[1] > before[1] + 20), species + ' roots visibly unfold downwards')
    assert.equal(renderer.pick(0, 0, 6), null)
    for (const { id } of profile.scenes.tree.parts) {
      const mark = renderer.anchor(id)
      assert.ok(mark, species + '/' + id)
      assert.equal(renderer.pick(...mark), id)
      // Real touch events truncate/floor subpixel screen coordinates.
      assert.equal(renderer.pick(Math.floor(mark[0]) - .5, Math.floor(mark[1]) - .5, 6), id)
    }
  }
  renderer.dispose()
  const still = createSidrRenderer(canvas, true)
  still.setScene(gardenProfiles.palm.build('tree'), new Map(), pitch, false, { vertical: true, build: gardenProfiles.palm.build })
  assert.equal(still.finishUnfold(), false)
  still.dispose()
})
