// Positions are in row heights. Successive crown organs alternate sides of
// the stem so tiny representative samples have room to be enlarged.
const crownOrder = ['flowers', 'fruits', 'leaves', 'thorns', 'branches']
const palmOrder = ['leaves', 'fruits', 'bunches', 'offshoots']
const fruitSurface = new Set(['skin', 'calyx', 'wing', 'fruit-wall'])
const radians = Math.PI / 180

// The twig model repeats a straight and a hooked spine at each node. Keep the
// two connected surfaces at its first node, in their actual relative positions.
function firstSpine(mesh) {
  const { indices, positions, colors } = mesh
  const connected = new Set([indices[0]])
  let previous
  do {
    previous = connected.size
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i], b = indices[i + 1], c = indices[i + 2]
      if (connected.has(a) || connected.has(b) || connected.has(c)) {
        connected.add(a).add(b).add(c)
      }
    }
  } while (connected.size !== previous)
  const vertices = [...connected]
  const remap = new Map(vertices.map((index, i) => [index, i]))
  function select(values) {
    const result = new Float32Array(vertices.length * 3)
    vertices.forEach((vertex, i) => result.set(values.subarray(vertex * 3, vertex * 3 + 3), i * 3))
    return result
  }
  return {
    positions: select(positions), colors: select(colors),
    indices: indices.filter(i => connected.has(i)).map(i => remap.get(i)),
  }
}

function sampleOrgan(mesh, whole, build) {
  switch (mesh.id) {
    case 'leaves': return build('leaf')
    case 'flowers': return build('flower')
    case 'fruits': return build('fruit', 0).filter(part => fruitSurface.has(part.id))
    case 'thorns': return build('twig').filter(part => part.id.endsWith('-spine')).map(firstSpine)
    // Dates stay attached to their strands in the bunch sample; a single
    // enlarged date in its own slot can be opened to the seed.
    case 'bunches': return whole.filter(part => part.id === 'bunches' || part.id === 'fruits')
    default: return [mesh]
  }
}

function placeOrgan(id, samples, column, y, maxWidth, maxHeight, roll, cp, sp) {
  const n = samples.reduce((sum, mesh) => sum + mesh.positions.length, 0)
  const positions = new Float32Array(n), colors = new Float32Array(n)
  const IndexArray = n / 3 > 65535 ? Uint32Array : Uint16Array
  const indices = new IndexArray(samples.reduce((sum, mesh) => sum + mesh.indices.length, 0))
  let vertexOffset = 0, indexOffset = 0
  let left = Infinity, bottom = Infinity, near = Infinity, right = -Infinity, top = -Infinity, far = -Infinity
  const cr = Math.cos(roll * radians), sr = Math.sin(roll * radians)
  for (const mesh of samples) {
    colors.set(mesh.colors, vertexOffset)
    for (const index of mesh.indices) indices[indexOffset++] = index + vertexOffset / 3
    for (let i = 0; i < mesh.positions.length; i += 3) {
      const sx = mesh.positions[i], sy = mesh.positions[i + 1], sz = mesh.positions[i + 2]
      const py = cp * sy - sp * sz, depth = sp * sy + cp * sz
      const dx = cr * sx - sr * py, dy = sr * sx + cr * py
      positions[vertexOffset + i] = dx
      positions[vertexOffset + i + 1] = dy
      positions[vertexOffset + i + 2] = depth
      left = Math.min(left, dx); right = Math.max(right, dx)
      bottom = Math.min(bottom, dy); top = Math.max(top, dy)
      near = Math.min(near, depth); far = Math.max(far, depth)
    }
    vertexOffset += mesh.positions.length
  }
  const scale = Math.min(maxWidth / Math.max(.001, right - left), maxHeight / Math.max(.001, top - bottom))
  const x = column((right - left) * scale / 2)
  const cx = (left + right) / 2, cy = (bottom + top) / 2, cz = (near + far) / 2
  for (let i = 0; i < n; i += 3) {
    const py = y + (positions[i + 1] - cy) * scale, depth = (positions[i + 2] - cz) * scale
    positions[i] = x + (positions[i] - cx) * scale
    positions[i + 1] = cp * py + sp * depth
    positions[i + 2] = -sp * py + cp * depth
  }
  // At the start of the short opening motion, the organs still share a
  // compact, upright axis. The same offsets also feed software picking.
  const foldedOffset = [-.75 * x, -.58 * y * cp, .58 * y * sp]
  return { id, positions, colors, indices, foldedOffset }
}

export function verticalAnatomy(meshes, build, pitch) {
  const byId = new Map(meshes.map(mesh => [mesh.id, mesh]))
  const mainAxis = ['trunk', 'stem', 'roots']
  const crown = byId.has('bunches') ? palmOrder : crownOrder
  const sorted = [...new Set([...crown, ...byId.keys()].filter(id => byId.has(id) && !mainAxis.includes(id))),
    ...mainAxis.filter(id => byId.has(id))]
  const cp = Math.cos(pitch * radians), sp = Math.sin(pitch * radians)
  const spread = Math.min(1.55, sorted.length * .21)
  let side = 0, innerEdge = 0, stemAxis = 0
  return sorted.map((id, row) => {
    const mesh = byId.get(id)
    const axial = mainAxis.includes(id)
    const uprightStem = id === 'trunk' || id === 'stem'
    function column(halfWidth) {
      if (!axial) {
        side = row % 2 ? -1 : 1
        innerEdge = spread - halfWidth
        return side * spread
      }
      // A flowering herb's naked shoots fan wider than a palm trunk.
      // Clear the adjacent crown sample and keep its roots on the same axis.
      if (uprightStem) stemAxis = side * Math.min(0, innerEdge - halfWidth - .14)
      return stemAxis
    }
    const y = (sorted.length - 1) / 2 - row + (uprightStem ? .29 : 0)
    const samples = sampleOrgan(mesh, meshes, build)
    const roll = id === 'leaves' ? -48 : id === 'fruits' ? -14 : 0
    const height = id === 'roots' ? 1.13 : uprightStem ? 1.32 : 1.46
    return placeOrgan(id, samples.length ? samples : [mesh], column, y,
      axial ? 2.85 : 2.45, height, roll, cp, sp)
  })
}
