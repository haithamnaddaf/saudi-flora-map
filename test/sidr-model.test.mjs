import assert from 'node:assert/strict'
import test from 'node:test'
import { sidrScenes, sidrSources } from '../reader/src/sidr-content.js'
import { buildSidrScene } from '../reader/src/sidr-geometry.js'

test('the plant examples and the definitions of their parts each lead to the relevant references', () => {
  const speciesAccounts = new Set(['siwar', 'ncvc', 'riyadh', 'agroforestry', 'flora', 'doh', 'sidrFruit', 'sidrStone'])
  const cited = new Set()
  for (const scene of Object.values(sidrScenes)) {
    const sceneReferences = [scene.source, ...(scene.references || [])]
    for (const key of sceneReferences) {
      assert.ok(sidrSources[key]?.url, 'missing reference for scene ' + scene.name)
      cited.add(key)
    }
    for (const part of scene.parts) {
      assert.ok(!speciesAccounts.has(part.source), 'the general definition of ' + part.name + ' needs a morphology reference')
      cited.add(part.source)
    }
  }
  assert.deepEqual(cited, new Set(Object.keys(sidrSources)))
  assert.ok(sidrScenes.fruit.references.includes('sidrFruit'), 'Saudi photograph of the cut fruit')
  assert.equal(sidrScenes.fruit.source, 'sidrStone', 'photograph of the open endocarp and seeds')
})

test('every illustrated part of the thorny sidr has geometry, names, a source and a reachable scene', () => {
  const seen = new Set()
  function walk(key) {
    if (seen.has(key)) return
    seen.add(key)
    const scene = sidrScenes[key]
    assert.ok(scene?.name && scene.note)
    const meshes = buildSidrScene(key)
    assert.deepEqual(meshes.map(p => p.id).sort(), scene.parts.map(p => p.id).sort(), key)
    assert.equal(new Set(meshes.map(p => p.id)).size, meshes.length)
    for (const part of scene.parts) {
      assert.ok(part.name && part.term && part.en && part.fr && part.description)
      assert.equal(new URL(sidrSources[part.source].url).protocol, 'https:')
      if (part.detail) walk(part.detail)
    }
    for (const {id, positions, colors, indices} of meshes) {
      assert.ok(positions.length > 0 && positions.length % 3 === 0 && colors.length === positions.length, id)
      assert.ok(positions.every(Number.isFinite) && colors.every(x => x >= 0 && x <= 1), id)
      assert.ok(indices.length >= 3 && indices.length % 3 === 0 && indices.every(i => i < positions.length / 3), id)
      for (let i = 0; i < indices.length; i += 3) {
        const [a,b,c] = [indices[i],indices[i+1],indices[i+2]].map(k=>k*3)
        const ux=positions[b]-positions[a], uy=positions[b+1]-positions[a+1], uz=positions[b+2]-positions[a+2]
        const vx=positions[c]-positions[a], vy=positions[c+1]-positions[a+1], vz=positions[c+2]-positions[a+2]
        assert.ok(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)>0, id+' has a collapsed triangle')
      }
    }
  }
  walk('tree')
  assert.deepEqual([...seen].sort(), Object.keys(sidrScenes).sort())
  assert.equal(sidrScenes.corolla.parts.length, 5)
  assert.deepEqual(sidrScenes.corolla.parts.map(p=>p.id), ['petal-1','petal-2','petal-3','petal-4','petal-5'])
  assert.equal(sidrScenes.fruit.parts.find(p=>p.id==='seeds').detail,'seed')
  assert.match(sidrSources.siwar.url, /93d8965c-96bf-4874-887d-09f126d12a8c$/)
})
