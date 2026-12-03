// An oblong, folded leaf catches light on one half and carries a pale midrib.
// A tile is one branching shoot, drawn with individual leaves and clear gaps.
// All tiles live locally and are reused at every depth of the tree crown.
const size = 256,
  cell = 128
let atlas

export function sidrSprigs() {
  if (atlas) return atlas
  const data = new Uint8Array(size * size * 4)
  let state = 7319
  function random() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
  function ink(x, y, color, alpha) {
    if (x < 0 || y < 0 || x >= size || y >= size || alpha <= 0) return
    const i = (y * size + x) * 4,
      a = Math.min(1, alpha),
      old = (data[i + 3] / 255) * (1 - a),
      both = a + old
    for (let k = 0; k < 3; k++) data[i + k] = (color[k] * a + data[i + k] * old) / both
    data[i + 3] = Math.round(255 * both)
  }
  function stem(ax, ay, bx, by, width, color) {
    const dx = bx - ax,
      dy = by - ay,
      d = dx * dx + dy * dy || 1
    for (let y = Math.floor(Math.min(ay, by) - width); y <= Math.ceil(Math.max(ay, by) + width); y++) {
      for (let x = Math.floor(Math.min(ax, bx) - width); x <= Math.ceil(Math.max(ax, bx) + width); x++) {
        const t = Math.max(0, Math.min(1, ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / d))
        const dist = Math.hypot(x + 0.5 - ax - t * dx, y + 0.5 - ay - t * dy)
        ink(x, y, color, width + 0.47 - dist)
      }
    }
  }
  function leaf(x, y, angle, length, width, gold) {
    const ca = Math.cos(angle),
      sa = Math.sin(angle),
      bend = random() - 0.5
    const light = Math.min(1, Math.max(0, gold + 0.43 * random() - 0.18))
    const color = [61 + 116 * light, 76 + 99 * light, 34 + 53 * light]
    const tx = x + length * ca,
      ty = y + length * sa
    for (
      let py = Math.floor(Math.min(y, ty) - width - 1);
      py <= Math.ceil(Math.max(y, ty) + width + 1);
      py++
    ) {
      for (
        let px = Math.floor(Math.min(x, tx) - width - 1);
        px <= Math.ceil(Math.max(x, tx) + width + 1);
        px++
      ) {
        const dx = px + 0.5 - x,
          dy = py + 0.5 - y,
          t = (dx * ca + dy * sa) / length
        if (t <= 0 || t >= 1) continue
        const s = Math.sin(Math.PI * t)
        const across = -dx * sa + dy * ca - 0.46 * bend * width * s,
          half = width * s ** 0.75 * (1.14 - 0.29 * t)
        const coverage = half - Math.abs(across) + 0.48
        if (coverage <= 0) continue
        const ridge = Math.max(0, 1 - Math.abs(across) / (width * 0.12 + 0.18))
        const tone =
          0.91 + 0.09 * (across > 0) + 0.17 * ridge * s + 0.045 * Math.cos((2.6 * across) / width + t * 2)
        ink(
          px,
          py,
          color.map((channel) => channel * tone),
          coverage,
        )
      }
    }
  }
  for (let tile = 0; tile < 4; tile++) {
    const left = (tile % 2) * cell,
      bottom = Math.floor(tile / 2) * cell
    const sway = random() * 0.17 - 0.085,
      dr = random() * 2,
      tint = 0.22 + tile * 0.12
    const stalk = (t) => [
      left + cell * (0.5 + sway * t + 0.026 * Math.sin(dr + t * 5)),
      bottom + cell * (0.065 + 0.84 * t),
    ]
    for (let k = 0; k < 12; k++) {
      const a = stalk(k / 12),
        b = stalk((k + 1) / 12)
      stem(...a, ...b, 1.08 - (0.72 * k) / 12, [111, 96, 62])
    }
    for (let j = 0; j < 11; j++) {
      const sign = j % 2 ? 1 : -1,
        t = 0.1 + j * 0.074,
        [ox, oy] = stalk(t)
      const spread = (0.14 + 0.18 * Math.sin(Math.PI * t) ** 0.76) * (0.89 + random() * 0.18)
      const tx = ox + cell * spread * sign,
        ty = oy + cell * (0.107 + 0.075 * random())
      stem(ox, oy, tx, ty, 0.61, [124, 114, 68])
      const direct = Math.atan2(ty - oy, tx - ox)
      for (let s = 0; s < 5; s++) {
        const f = 0.13 + s * 0.167,
          lx = ox + (tx - ox) * f,
          ly = oy + (ty - oy) * f
        const len = cell * (0.087 + 0.044 * random()) * (1 - 0.18 * t)
        leaf(
          lx,
          ly,
          direct + (s % 2 ? 1 : -1) * (0.55 + 0.47 * random()),
          len,
          len * (0.205 + 0.054 * random()),
          tint + 0.26 * t + 0.17 * random(),
        )
      }
      leaf(
        tx,
        ty,
        direct + 0.29 * (random() - 0.5),
        cell * (0.072 + 0.041 * random()),
        cell * 0.023,
        tint + 0.33 * t,
      )
    }
    const [ex, ey] = stalk(1)
    leaf(ex, ey, 1.4 + sway, cell * 0.066, cell * 0.015, tint + 0.36)
  }
  // Linear filtering/mipmaps average transparent texels. Premultiply before
  // upload so a thin sunlit leaf retains its colour at phone resolution.
  const gpuData = new Uint8Array(data)
  for (let i = 0; i < gpuData.length; i += 4) {
    const alpha = data[i + 3] / 255
    gpuData[i] = data[i] * alpha
    gpuData[i + 1] = data[i + 1] * alpha
    gpuData[i + 2] = data[i + 2] * alpha
  }
  atlas = { size, data, gpuData }
  return atlas
}

export function onSidrLeaf(uv, a, b, c, wa, wb) {
  const { size, data } = sidrSprigs(),
    wc = 1 - wa - wb
  const u = uv[a] * wa + uv[b] * wb + uv[c] * wc,
    v = uv[a + 1] * wa + uv[b + 1] * wb + uv[c + 1] * wc
  const x = Math.min(size - 1, Math.max(0, Math.floor(u * size))),
    y = Math.min(size - 1, Math.max(0, Math.floor(v * size)))
  return data[(y * size + x) * 4 + 3] >= 110
}
