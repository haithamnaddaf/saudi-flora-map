import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { khuzamaScenes, khuzamaSources, khuzamaFruit } from '../reader/src/khuzama-anatomy-content.js'
import { buildKhuzamaScene } from '../reader/src/khuzama-anatomy-geometry.js'
import { palmScenes, palmSources, palmFruit } from '../reader/src/palm-anatomy-content.js'
import { buildPalmScene } from '../reader/src/palm-anatomy-geometry.js'
import { gardenTreeHotspots } from '../reader/src/garden-tree-hotspots.js'
import { khuzamaHotspots } from '../reader/src/garden-herb-hotspots.js'
import { masks } from '../reader/src/garden-masks.js'
import { pickLandscape } from '../reader/src/sidr-picking.js'

const examples = [
  {
    name: 'date palm', uuid: '2e616c6d-d044-4ef3-981c-99b358724605',
    scenes: palmScenes, sources: palmSources, fruit: palmFruit, build: buildPalmScene,
    stages: ['skin', 'pulp', 'membrane', 'date-seed', 'embryo'],
    essential: { tree: ['leaves', 'trunk', 'offshoots', 'bunches', 'fruits'], root: ['adventitious'],
      stem: ['bundles', 'xylem', 'phloem'], leaf: ['rachis', 'pinnae', 'spines'],
      inflorescence: ['spathe', 'rachillae'], female: ['carpels', 'ovule'], male: ['anthers', 'pollen'],
      fruit: ['membrane', 'date-seed', 'endosperm'], qitmir: ['membrane', 'date-seed'], seed: ['groove', 'endosperm', 'embryo'] },
  },
  {
    name: 'Horwoodia', uuid: 'f4fed0ca-96e4-4b9c-9474-e6e94f619a1a',
    scenes: khuzamaScenes, sources: khuzamaSources, fruit: khuzamaFruit, build: buildKhuzamaScene,
    stages: ['wing', 'fruit-wall', 'seed', 'embryo'],
    essential: { tree: ['roots', 'stem', 'leaves', 'flowers', 'fruits'], fruit: ['wing', 'fruit-wall', 'seed', 'embryo'] },
  },
]

for (const { name, uuid, build, scenes, sources, fruit, stages, essential } of examples) {
  test(name + ' has species-specific, explorable anatomy with definitions, translations and real geometry', () => {
    assert.equal(new URL(sources.siwar.url).searchParams.get('id'), uuid)
    for (const [sceneId, ids] of Object.entries(essential)) {
      const present = new Set(scenes[sceneId].parts.map(part => part.id))
      for (const id of ids) assert.ok(present.has(id), name + '/' + sceneId + ' lacks ' + id)
    }
    for (const [sceneId, scene] of Object.entries(scenes)) {
      const meshes = build(sceneId)
      const partIds = scene.parts.map(part => part.id).sort()
      assert.equal(new Set(partIds).size, partIds.length)
      assert.deepEqual(meshes.map(mesh => mesh.id).sort(), partIds, name + '/' + sceneId)
      for (const key of [scene.source, ...(scene.references || [])]) assert.ok(sources[key]?.url, key)
      for (const part of scene.parts) {
        for (const key of ['name', 'description', 'term', 'en', 'fr']) assert.ok(part[key]?.trim(), part.id + '.' + key)
        assert.equal(new URL(sources[part.source].url).protocol, 'https:')
        if (part.detail) assert.ok(scenes[part.detail], part.id + ' links to missing scene ' + part.detail)
      }
      for (const { id, positions, colors, indices } of meshes) {
        assert.ok(positions.length >= 9 && positions.length % 3 === 0 && positions.every(Number.isFinite), id + ' positions')
        assert.ok(colors.length === positions.length && colors.every(value => value >= 0 && value <= 1), id + ' colors')
        assert.ok(indices.length >= 3 && indices.length % 3 === 0 &&
          indices.every(index => Number.isInteger(index) && index >= 0 && index < positions.length / 3), id + ' triangles')
      }
    }
  })

  test(name + ' opens the layers of its own fruit and offers a source at every stage', () => {
    assert.deepEqual(fruit.layers, stages)
    assert.equal(fruit.actions.length, stages.length - 1)
    for (const list of [fruit.titles, fruit.references, fruit.referenceLabels]) assert.equal(list.length, stages.length)
    const shapes = new Set()
    for (const [stage, id] of fruit.layers.entries()) {
      assert.ok(scenes.fruit.parts.some(part => part.id === id))
      assert.ok(sources[fruit.references[stage]]?.url)
      const hash = createHash('sha256')
      for (const mesh of build('fruit', stage)) {
        hash.update(mesh.id)
        hash.update(mesh.positions)
        hash.update(mesh.indices)
      }
      shapes.add(hash.digest('hex'))
    }
    assert.equal(shapes.size, stages.length, 'Each cut must change the mesh itself')
  })
}

test('the visible anchors identify the correct organ in the three photographs', () => {
  const unitFrame = { x: 0, y: 0, w: 1, h: 1 }
  const clearGaps = { sidr: [.15, .22], palm: [.65, .60], khuzama: [.6, .35] }
  for (const [slug, data] of Object.entries({ ...gardenTreeHotspots, khuzama: khuzamaHotspots })) {
    assert.ok(data.ratio > 0)
    const { bits, width, height } = masks[slug]
    const alpha = Buffer.from(bits, 'base64'), stride = Math.ceil(width / 8)
    assert.equal(alpha.length, stride * height)
    function visibleAt([u, v]) {
      const x = Math.floor(u * width), y = Math.floor(v * height)
      return (alpha[y * stride + (x >> 3)] & (128 >> (x % 8))) !== 0
    }
    assert.equal(visibleAt(clearGaps[slug]), false, 'Space between branches must let a pointer through: ' + slug)
    for (const [id, anchor] of Object.entries(data.anchors)) {
      assert.equal(anchor.length, 2)
      assert.ok(anchor.every(value => value > 0 && value < 1), slug + '/' + id)
      assert.equal(visibleAt(anchor), true, 'This anchor must coincide with an opaque organ: ' + slug + '/' + id)
      const hit = pickLandscape(unitFrame, data.regions, anchor[0], anchor[1]) || data.defaultPart
      assert.equal(hit, id, slug + '/' + id)
    }
  }
})
