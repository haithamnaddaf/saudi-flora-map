import assert from 'node:assert/strict'
import test from 'node:test'
import { buildPalmScene, buildPalmTrunkWitness } from '../reader/src/palm-anatomy-geometry.js'
import { createSidrRenderer } from '../reader/src/sidr-renderer.js'

const views = {
  ventral: ['seed-coat','groove','date-thread'],
  dorsal: ['seed-coat','dorsal-pit'],
  section: ['seed-coat','groove','endosperm','embryo'],
  germination: ['seed-coat','dorsal-pit','cotyledonary-petiole'],
  membrane: ['date-seed','membrane'],
}
const build = mode => buildPalmScene(mode === 'membrane' ? 'fruit' : 'seed', 2, mode)

test('the fixed seed faces, small germination pore and fruit membrane use distinct compact geometry', () => {
  for (const [mode, ids] of Object.entries(views)) {
    const meshes = build(mode)
    assert.deepEqual(meshes.map(mesh => mesh.id), ids)
    assert.ok(meshes.reduce((n, mesh) => n + mesh.positions.length/3, 0) < 8000)
    for (const { id, positions, colors, indices } of meshes) {
      assert.ok(positions.length > 0 && positions.every(Number.isFinite), mode+'/'+id)
      assert.equal(colors.length, positions.length)
      assert.ok(indices.length > 0 && indices instanceof Uint16Array)
      assert.ok(indices.every(index => index < positions.length/3))
      if (mode === 'section') continue
      for (let i=0; i<indices.length; i+=3) {
        const a=indices[i]*3, b=indices[i+1]*3, c=indices[i+2]*3
        const ux=positions[b]-positions[a], uy=positions[b+1]-positions[a+1], uz=positions[b+2]-positions[a+2]
        const vx=positions[c]-positions[a], vy=positions[c+1]-positions[a+1], vz=positions[c+2]-positions[a+2]
        assert.ok(Math.hypot(uy*vz-uz*vy, uz*vx-ux*vz, ux*vy-uy*vx) > 0, mode+'/'+id)
      }
    }
  }
  assert.deepEqual(buildPalmScene('seed'), build('section'), 'Existing callers keep the internal section')
  const unbroken = build('dorsal')[0], germinating = build('germination')[0]
  assert.equal(unbroken.positions.length, germinating.positions.length)
  const removed = (unbroken.indices.length-germinating.indices.length)/3
  assert.ok(removed > 0 && removed < 20, 'The testa only opens locally, under the emerging petiole')
  assert.deepEqual(buildPalmTrunkWitness(), buildPalmScene('tree').filter(mesh => mesh.id === 'trunk'))
})

test('seed organs survive touch rounding and the transparent sheet leaves the seed opaque in the software renderer', t => {
  const frames = new Map()
  let width = 232, height = 278, sequence = 0, pixels
  const globals = {
    window: { addEventListener() {}, removeEventListener() {}, devicePixelRatio: 1 },
    requestAnimationFrame: cb => { frames.set(++sequence, cb); return sequence },
    cancelAnimationFrame: id => frames.delete(id),
  }
  for (const [key,value] of Object.entries(globals)) {
    const prev = Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{ configurable:true,value })
    t.after(() => prev ? Object.defineProperty(globalThis,key,prev) : delete globalThis[key])
  }
  const canvas = {
    parentElement: {}, getBoundingClientRect: () => ({ width,height }),
    getContext: type => type === '2d' ? context : null, addEventListener() {}, removeEventListener() {},
  }
  const context = {
    canvas, putImageData(frame) { pixels = frame.data },
    createImageData: (w,h) => ({ width:w,height:h,data:new Uint8ClampedArray(w*h*4) }),
  }
  const renderer = createSidrRenderer(canvas,true)
  for (const [w,h] of [[232,278],[276,242],[390,300]]) {
    width=w; height=h
    renderer.resize()
    for (const [mode, ids] of Object.entries(views)) {
      renderer.setScene(build(mode),new Map(),4)
      for (const id of ids) {
        const at = renderer.anchor(id)
        assert.ok(at,mode+'/'+id)
        assert.equal(renderer.pick(...at),id)
        if (['date-thread','groove','dorsal-pit','cotyledonary-petiole'].includes(id))
          assert.equal(renderer.pick(Math.floor(at[0])-.45,Math.floor(at[1])-.45,6),id,mode+'/'+id+' at '+w)
      }
      if (mode === 'membrane') {
        const pending = [...frames.values()]
        frames.clear()
        for (const paint of pending) paint(performance.now())
        let sheet=0, seed=0, empty=0
        for (let i=3; i<pixels.length; i+=4) {
          if (pixels[i] === Math.round(.62*255)) sheet++
          else if (pixels[i] === 255) seed++
          else if (!pixels[i]) empty++
        }
        assert.ok(sheet > 200 && seed > 300 && empty > 500, 'Transparent free edge and opaque seed at '+w)
      }
    }
  }
  renderer.dispose()
})
