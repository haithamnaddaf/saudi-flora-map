// Phoenix dactylifera. The whole plant follows the Siwar gallery. Enlarged organs
// follow FAO, Date Palm Cultivation, ch. 1, including the separate male specimen.
import {
  TAU, UP, FRONT, Part, add, sub, scale, mix, dot, cross, unit, offset, horizontal,
  rgb, tint, seeded, frame, tube, taper, curve, blade, ellipsoid, outerSurface, sectionLayer,
} from './sidr-shapes.js'

const GOLDEN = Math.PI * (3 - Math.sqrt(5))
const leafGreen = rgb(0x718758)
const leafOlive = rgb(0x89915b)
const sheathTan = rgb(0x9f8665)
const rootBrown = rgb(0xa58763)
const ivory = rgb(0xeee2bc)
const cream = rgb(0xe8d7a1)
const amber = rgb(0xc88438)
const ochre = rgb(0xad763d)
const samples = (count, fn) => Array.from({ length: count }, (_, i) => fn(i / (count - 1), i))
const parts = (...ids) => Object.fromEntries(ids.map(id => [id, new Part(id)]))

// A folded, lanceolate pinna; the two sides are at different angles and contain
// distinct vertex colors so the center crease is visible when rotating a frond.
function pinna(part, base, end, facing, width, bend, color, detail = false) {
  const delta = sub(end, base), axis = unit(delta)
  const side = unit(cross(axis, Math.abs(dot(axis, facing)) > 0.97 ? FRONT : facing))
  const normal = unit(cross(side, axis))
  const position = (t, u) => {
    const arch = Math.sin(t * Math.PI)
    const breadth = width * arch ** 0.65 * (1.16 - 0.40 * t)
    return add(mix(base, end, t), add(scale(bend, arch), add(scale(side, breadth * u),
      scale(normal, breadth * (0.30 - 0.66 * Math.abs(u) + 0.12 * u * t)))))
  }
  blade(part, position, detail ? [0.10, 0.24, 0.42, 0.61, 0.80, 0.94] : [0.25, 0.58, 0.83],
    detail ? [-1, -0.07, 0, 0.07, 1] : [-1, 0, 1], (t, u) =>
      tint(color, 0.83 + 0.17 * (1 - Math.abs(u)) + 0.11 * t + 0.105 * u))
}

function scar(part, center, direction, width, height, depth, color) {
  const side = cross(UP, direction)
  const base = offset(center, UP, -height * 0.51)
  const top = offset(center, UP, height * 0.54)
  const ridge = add(center, add(scale(direction, depth), scale(UP, 0.115 * height)))
  const a = part.vertex(base, tint(color, 0.63))
  const b = part.vertex(offset(center, side, -width), tint(color, 0.83))
  const c = part.vertex(ridge, tint(color, 1.16))
  const d = part.vertex(offset(center, side, width), tint(color, 0.92))
  const e = part.vertex(top, tint(color, 1.01))
  part.tri(a, b, c); part.tri(a, c, d); part.tri(b, e, c); part.tri(c, e, d)
}

function trunk(part, origin, height, radius, lean, rng) {
  const center = t => add(origin, add(scale(UP, height * t), scale(lean, t ** 1.55)))
  const width = t => radius * (1 + 0.28 * Math.exp(-14 * t) + 0.19 * t ** 4 + 0.026 * Math.sin(t * 9))
  const path = samples(19, center)
  tube(part, path, samples(19, width), rgb(0x786246), 23, 0.040)
  const rows = Math.ceil(height / (radius * 0.84)), perRow = 9
  for (let row = 0; row < rows; row++) {
    const t = (row + 0.5) / rows
    for (let j = 0; j < perRow; j++) {
      const a = TAU * (j + 0.50 * (row % 2)) / perRow + 0.15 * t + 0.034 * (rng() - 0.5)
      const dir = horizontal(a)
      const color = mix(rgb(0x79664e), rgb(0xaf9670), 0.16 + 0.48 * t + 0.23 * rng())
      scar(part, offset(center(t), dir, width(t) * 0.98), dir, radius * (0.34 + 0.07 * rng()),
        height / rows * 1.24, radius * (0.115 + 0.13 * t), color)
    }
  }
  return center(1)
}

const frondTiers = [
  // Horizontal reach, arch, terminal height. The oldest leaves hang below the crown.
  [0.73, 0.14, -0.44], [0.91, 0.29, -0.08], [0.77, 0.30, 0.27],
  [0.54, 0.29, 0.53], [0.30, 0.19, 0.66],
]

function crownFrond(part, crown, azimuth, tier, size, rng) {
  const low = Math.floor(tier), high = Math.min(4, low + 1)
  const [extent, lift, endHeight] = mix(frondTiers[low], frondTiers[high], tier - low)
  const reach = size * extent * (0.89 + rng() * 0.20)
  const arch = size * lift * (0.84 + rng() * 0.27)
  const end = size * endHeight * (0.87 + rng() * 0.24)
  const sweep = 0.33 * (rng() - 0.50)
  const rib = t => add(crown, add(scale(horizontal(azimuth + sweep * t), 0.018 * size + reach * t),
    scale(UP, end * t + arch * Math.sin(Math.PI * t))))
  const old = tier < 0.60 && rng() > 0.48
  const hue = old ? mix(leafOlive, sheathTan, 0.23 + 0.41 * rng()) :
    mix(leafGreen, leafOlive, 0.08 + rng() * 0.59)
  tube(part, samples(11, rib), samples(11, t => size * (0.012 * (1 - t) ** 1.45 + 0.0014)),
    tint(old ? sheathTan : leafOlive, 1.08), 5)
  const pairs = Math.max(10, Math.round(28 * size ** 0.69))
  for (let i = 0; i < pairs; i++) {
    for (const sign of [-1, 1]) {
      const f = 0.09 + 0.885 * (i + 0.40 + (0.27 + 0.19 * rng()) * sign) / pairs
      const across = horizontal(azimuth + sweep * f + Math.PI / 2)
      const forward = unit(sub(rib(f + 0.006), rib(f - 0.006)))
      const pos = offset(rib(f), across, sign * size * 0.0028)
      const length = (0.14 + 0.145 * Math.sin(Math.PI * f)) * (1 - 0.70 * f * f) *
        size * (0.82 + 0.28 * rng())
      const distal = unit(add(scale(across, sign * (0.75 + 0.06 * tier)),
        add(scale(forward, 0.53 + 0.21 * f), scale(UP, 0.07 * tier - 0.27 * f +
        (rng() - 0.5) * 0.37))))
      if (f < 0.16) {
        tube(part, [pos, offset(pos, distal, length * 0.41)], [0.0036 * size, 0.0002 * size], leafOlive, 4)
      } else {
        const facing = unit(add(UP, scale(across, sign * (0.30 + 0.15 * Math.sin(i * 1.9)))))
        pinna(part, pos, offset(pos, distal, length), facing, size * (0.0125 - 0.0042 * f),
          scale(UP, size * (0.016 - 0.024 * f)), tint(hue, 0.88 + 0.23 * rng()))
      }
    }
  }
}

function fillCrown(part, crown, size, count, rng) {
  for (let i = 0; i < count; i++) {
    // Leaf age and insertion height vary continuously along the palm spiral.
    const tier = Math.min(4, Math.max(0, 4.48 * i / (count - 1) - 0.24 + (rng() - 0.50) * 0.29))
    const base = offset(crown, UP, size * (tier - 1.6) * 0.019)
    crownFrond(part, base, (i * GOLDEN + 0.075 * rng()) % TAU, tier, size, rng)
  }
}

function dateBunch(stalk, fruits, node, angle, size, rng) {
  const dir = horizontal(angle), side = horizontal(angle + Math.PI / 2)
  const arch = offset(offset(node, dir, size * 0.12), UP, size * 0.025)
  const shoulder = offset(offset(node, dir, size * 0.26), UP, -size * 0.085)
  taper(stalk, [node, arch, shoulder], size * 0.017, size * 0.008, ochre, 7, 3)
  for (let i = 0; i < 12; i++) {
    const a = i * GOLDEN, radial = add(scale(side, Math.cos(a)), scale(dir, Math.sin(a)))
    const base = offset(shoulder, radial, size * 0.019 * Math.sqrt(i / 12))
    const elbow = offset(offset(base, radial, size * 0.108), UP, -size * (0.08 + 0.03 * rng()))
    const tip = offset(offset(base, radial, size * (0.095 + rng() * 0.024)), UP,
      -size * (0.21 + 0.13 * rng()))
    const path = curve([base, elbow, tip], 3)
    tube(stalk, path, samples(path.length, t => size * (0.0044 - 0.0032 * t)), tint(ochre, 1.18), 5)
    for (let j = 1; j < 7; j++) {
      const c = mix(elbow, tip, (j - 0.65 + 0.13 * rng()) / 6)
      const sideOffset = horizontal(a + j * 2.46)
      const fruitBase = offset(c, sideOffset, size * 0.014)
      fruitBase[1] -= 0.008 * size
      const color = mix(rgb(0xb27632), rgb(0xb55428), 0.1 + 0.74 * rng())
      ellipsoid(fruits, fruitBase, [size * 0.012, size * 0.018, size * 0.011],
        tint(color, 0.87 + 0.33 * rng()), 7, 3)
    }
  }
}

function wholePalm() {
  const g = parts('roots', 'trunk', 'leaves', 'offshoots', 'bunches', 'fruits')
  const rng = seeded(853701), base = [0, -0.80, 0]
  const crown = trunk(g.trunk, base, 1.40, 0.073, [0.054, 0, -0.017], rng)
  fillCrown(g.leaves, crown, 1, 46, rng)
  for (const [a, s] of [[0.23, 0.80], [1.75, 1.04], [3.15, 0.84], [4.70, 0.75]])
    dateBunch(g.bunches, g.fruits, offset(crown, UP, -0.078), a, s, rng)

  // Separate young basal axes reproduce the close lower crowns in the Siwar grove.
  for (const [a, size, height] of [[2.98, 0.39, 0.27], [5.38, 0.28, 0.16]]) {
    const start = offset(base, horizontal(a), 0.045)
    const end = trunk(g.offshoots, start, height, size * 0.067, scale(horizontal(a), size * 0.28), rng)
    fillCrown(g.offshoots, end, size, 14, rng)
  }
  for (let i = 0; i < 28; i++) {
    const t = i / 28, angle = i * GOLDEN
    const dir = horizontal(angle), start = offset(base, dir, 0.028 + 0.050 * rng())
    const length = 0.26 + 0.34 * rng(), drop = 0.18 + 0.40 * t
    const mid = offset(offset(start, dir, length * 0.43), UP, -drop * 0.40)
    const tip = offset(offset(start, horizontal(angle + 0.21), length), UP, -drop)
    taper(g.roots, [start, mid, tip], 0.018 - 0.005 * t, 0.003, tint(rootBrown, 0.85 + rng() * 0.29), 6, 2)
    const twig = offset(offset(mid, horizontal(angle + 0.68), 0.13), UP, -0.09)
    taper(g.roots, [mid, mix(mid, twig, 0.35), twig], 0.005, 0.001, sheathTan, 4, 1)
  }
  return g
}

function roots() {
  const g = parts('adventitious', 'laterals', 'rootlets', 'root-cap')
  const rng = seeded(8291)
  for (let i = 0; i < 13; i++) {
    const a = i * GOLDEN, soil = offset([0, 0.62, 0], horizontal(a), 0.12 + 0.17 * rng())
    const reach = i === 0 ? 0.39 : 0.18 + 0.48 * rng(), drop = i === 0 ? 1.35 : 0.82 + 0.53 * rng()
    const dir = i === 0 ? horizontal(1.20) : horizontal(a), curl = horizontal(a + 0.75)
    const path = curve([soil, offset(offset(soil, dir, reach * 0.32), UP, -drop * 0.18),
      offset(offset(soil, dir, reach * 0.71), UP, -drop * 0.46),
      offset(offset(soil, curl, 0.08), dir, reach).map((n, k) => k === 1 ? n - drop : n)], 4)
    const width = i === 0 ? 0.040 : 0.021 + 0.015 * rng()
    tube(g.adventitious, path, samples(path.length, t => width * (1.02 - 0.43 * t)),
      tint(rootBrown, 0.84 + 0.31 * rng()), 9, 0.028)
    const tip = path[path.length - 1], forward = unit(sub(tip, path[path.length - 2]))
    tube(g['root-cap'], [tip, offset(tip, forward, 0.036), offset(tip, forward, 0.07)],
      [width * 0.59, width * 0.52, 0.001], ivory, 9)
    for (let j = 0; j < 5; j++) {
      const p = path[2 + j * 2], theta = a + (j % 2 ? -1 : 1) * (0.57 + 0.62 * rng())
      const v = offset(offset(p, horizontal(theta), 0.11 + rng() * 0.15), UP, -0.11 - rng() * 0.13)
      const knee = offset(mix(p, v, 0.55), horizontal(theta + 0.74), 0.035)
      taper(g.laterals, [p, knee, v], width * 0.31, 0.0034, tint(rootBrown, 1.16), 6, 2)
      for (const sign of [-1, 1]) {
        const b = mix(knee, v, 0.23 + 0.37 * rng())
        const e = offset(offset(b, horizontal(theta + sign * 0.70), 0.065 + 0.05 * rng()), UP, -0.054)
        taper(g.rootlets, [b, mix(b, e, 0.43), e], 0.0048, 0.0010, sheathTan, 4, 1)
      }
    }
  }
  return g
}

function stem() {
  const g = parts('leaf-bases', 'fibre', 'ground-tissue', 'bundles', 'xylem', 'phloem')
  const rng = seeded(88125), axis = g['ground-tissue']
  const topY = z => 0.22 - 0.62 * z
  const base = -0.71, radius = 0.57, ring = []
  const topColor = rgb(0xc1ae87)
  const center = axis.vertex([0, topY(0), 0], topColor)
  const bottomCenter = axis.vertex([0, base, 0], rgb(0x917b5d))
  for (let i = 0; i < 70; i++) {
    const a = TAU * i / 70, x = radius * Math.cos(a), z = radius * Math.sin(a)
    const p = [x, topY(z), z]
    ring.push([axis.vertex([x, base, z], tint(sheathTan, 0.89 + rng() * 0.16)),
      axis.vertex(p, tint(sheathTan, 0.94 + rng() * 0.15)),
      axis.vertex(p, tint(topColor, 0.91 + rng() * 0.14))])
  }
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length
    axis.quad(ring[i][0], ring[j][0], ring[j][1], ring[i][1])
    axis.tri(center, ring[j][2], ring[i][2]); axis.tri(bottomCenter, ring[i][0], ring[j][0])
  }
  for (let i = 0; i < 178; i++) {
    // Palm bundles are scattered throughout the tissue and more crowded peripherally.
    const a = i * GOLDEN + 0.1 * rng(), t = (i + 0.44) / 178
    const radial = radius * 0.94 * t ** 0.40
    const x = radial * Math.cos(a), z = radial * Math.sin(a), h = topY(z)
    if (Math.hypot(x - 0.21, z - 0.13) < 0.135) continue
    const r = 0.0095 + 0.006 * rng(), p = [x, h + 0.004, z]
    // Clipped tube ends follow the neighboring sloped section surface.
    const start = [x - 0.014, h - 0.19, z - 0.01]
    const visibleHeight = z < -0.29 && i % 5 === 0 ? 0.12 + rng() * 0.15 : 0
    const end = offset(p, UP, visibleHeight)
    const profile = []
    for (let j = 0; j < 8; j++) {
      const q = TAU * j / 8
      const dx = r * Math.cos(q), dz = r * Math.sin(q)
      profile.push([g.bundles.vertex([start[0] + dx, start[1], start[2] + dz], rgb(0x85643e)),
        g.bundles.vertex([end[0] + dx, end[1] - 0.62 * dz, end[2] + dz], tint(rgb(0x806749), 0.91 + j * 0.023))])
    }
    const cap = g.bundles.vertex(end, rgb(0x8a6e4c))
    for (let j = 0; j < 8; j++) {
      const k = (j + 1) % 8
      g.bundles.quad(profile[j][0], profile[k][0], profile[k][1], profile[j][1])
      g.bundles.tri(cap, profile[k][1], profile[j][1])
    }
  }

  // One locally enlarged bundle is opened longitudinally and continues from
  // the exposed cross section. The open side reveals independent tissue strands.
  const bx = 0.21, bz = 0.13, by = topY(bz), tall = 0.54, radial = 0.108
  const ringSections = samples(28, t => Math.PI * 0.75 + 1.45 * Math.PI * t)
  let prev
  for (const a of ringSections) {
    const x = bx + radial * Math.cos(a), z = bz + radial * Math.sin(a)
    const row = [g.bundles.vertex([x, by - 0.035, z], rgb(0x8a6e4b)),
      g.bundles.vertex([x, tall + 0.02 * Math.cos(a), z], rgb(0xaa8e60))]
    if (prev) g.bundles.quad(prev[0], prev[1], row[1], row[0])
    prev = row
  }
  for (const [x, z, r] of [[0, -0.016, 0.031], [-0.050, 0.008, 0.025]]) {
    const line = [[bx + x, by, bz + z], [bx + x - 0.003, tall - 0.04, bz + z], [bx + x, tall + 0.052, bz + z]]
    tube(g.xylem, line, r, rgb(0xb18750), 12)
    const c = line[line.length - 1]
    const hole = samples(14, t => [c[0] + r * 0.70 * Math.cos(TAU * t), c[1] + 0.0015, c[2] + r * 0.70 * Math.sin(TAU * t)])
    const dark = g.xylem.vertex(offset(c, UP, 0.0015), rgb(0x725736))
    const edge = hole.slice(0, -1).map(pt => g.xylem.vertex(pt, rgb(0x795739)))
    for (let j = 0; j < edge.length; j++) g.xylem.tri(dark, edge[j], edge[(j + 1) % edge.length])
  }
  for (let i = 0; i < 6; i++) {
    const a = i * GOLDEN, x = bx + 0.035 + 0.031 * Math.cos(a), z = bz + 0.015 + 0.027 * Math.sin(a)
    tube(g.phloem, [[x, by - 0.012, z], [x + 0.003, tall - 0.03, z], [x + 0.002, tall + 0.005 + rng() * 0.022, z]],
      [0.012, 0.011, 0.011], tint(rgb(0xcda47a), 0.91 + 0.19 * rng()), 8)
  }

  for (let row = 0; row < 3; row++) {
    const h = base + 0.055 + row * 0.166
    for (let j = 0; j < 13; j++) {
      const a = TAU * (j + 0.5 * (row % 2)) / 13, dir = horizontal(a)
      scar(g['leaf-bases'], [radius * 0.995 * dir[0], h, radius * 0.995 * dir[2]], dir,
        0.14, 0.20, 0.047 + 0.018 * rng(), mix(sheathTan, rgb(0x876b53), rng() * 0.65))
    }
  }
  for (let i = 0; i < 69; i++) {
    const angle = (i * GOLDEN) % TAU, h0 = -0.61 + 0.09 * rng(), rise = 0.14 + 0.085 * rng()
    const twist = (i % 2 ? -1 : 1) * (0.23 + 0.36 * rng())
    const path = samples(7, t => {
      const r = radius + 0.020 + 0.040 * Math.sin(Math.PI * t), a = angle + twist * t
      return [r * Math.cos(a), h0 + t * rise, r * Math.sin(a)]
    })
    tube(g.fibre, path, samples(7, t => 0.007 * (0.7 + 0.3 * Math.sin(Math.PI * t))),
      tint(rgb(0xb79c72), 0.82 + 0.33 * rng()), 4)
  }
  return g
}

function frond() {
  const g = parts('sheath', 'petiole', 'rachis', 'pinnae', 'spines'), rng = seeded(49532)
  const center = t => [-0.17 + 0.34 * t + 0.05 * Math.sin(2.5 * t),
    -0.95 + 1.82 * t, 0.05 * Math.sin(3.1 * t)]
  const direction = unit(sub(center(1), center(0)))
  const lateral = unit(cross(direction, FRONT))
  const sheath = g.sheath
  for (let side = -1; side <= 1; side += 2) {
    const pos = (t, u) => {
      const width = 0.135 * (1 - t) + 0.045
      const mid = center(0.078 + 0.12 * t)
      return add(mid, [side * width * (1 - 0.40 * Math.abs(u)), -0.14 * (1 - t),
        width * u + 0.03 * Math.sin(Math.PI * t)])
    }
    blade(sheath, pos, [0.04, 0.19, 0.42, 0.65, 0.85, 0.98], [-1, -0.5, 0, 0.5, 1],
      (t, u) => tint(sheathTan, 0.86 + 0.18 * t + 0.1 * Math.abs(u)))
  }
  tube(g.petiole, samples(7, t => center(t * 0.29)), samples(7, t => 0.047 - t * 0.016), rgb(0xada173), 10, 0.025)
  tube(g.rachis, samples(18, t => center(0.29 + t * 0.71)),
    samples(18, t => 0.031 * (1 - t) ** 0.84 + 0.0013), rgb(0x9a9f68), 9, 0.023)
  for (let j = 0; j < 8; j++) {
    const t = 0.112 + 0.026 * j
    for (const s of [-1, 1]) {
      const p = offset(center(t + s * 0.003), lateral, s * 0.020)
      const d = unit(add(scale(lateral, 0.76 * s), scale(direction, 0.85)))
      tube(g.spines, [p, offset(p, d, 0.047), offset(p, d, 0.105 + 0.014 * j)],
        [0.013, 0.0095, 0.0003], tint(leafOlive, 1.10), 5)
    }
  }
  for (let j = 0; j < 26; j++) {
    for (const sign of [-1, 1]) {
      const t = 0.33 + (j + 0.15 * sign) * 0.0248, p = center(t)
      const directionGroup = sign * (0.21 + 0.16 * Math.sin(j * 2.4))
      const distal = unit(add(scale(lateral, sign * (1.0 - 0.29 * t)),
        add(scale(direction, 0.34 + 0.19 * t), scale(FRONT, directionGroup))))
      const len = (0.405 + 0.12 * Math.sin(Math.PI * (t - 0.13))) * (1 - 0.73 * t ** 3)
      pinna(g.pinnae, p, offset(p, distal, len), unit(add(FRONT, scale(lateral, sign * 0.29))),
        0.013 + 0.012 * Math.sin(t * Math.PI), add(scale(UP, 0.044), scale(FRONT, 0.013)),
        tint(leafGreen, 0.87 + rng() * 0.20), true)
    }
  }
  return g
}

function inflorescence() {
  const g = parts('spathe', 'peduncle', 'rachillae', 'pistillate-flowers')
  const rng = seeded(32158), bottom = [-0.22, -0.87, -0.01], shoulder = [-0.02, -0.16, 0]
  taper(g.peduncle, [bottom, [-0.18, -0.54, -0.012], shoulder, [0, 0.28, 0]],
    0.070, 0.023, rgb(0xb29f65), 13, 4, 0.019)
  // Two gaping margins on the same longitudinally split bract. Its narrow tip
  // and concave midsection remain visible behind the flower-bearing strands.
  for (const side of [-1, 1]) {
    const scaleSide = side < 0 ? 1 : 0.63
    const at = (t, u) => {
      const w = 0.16 * Math.sin(Math.PI * t) ** 0.62 * scaleSide
      return [-0.145 + side * (0.03 + 0.30 * Math.sin(Math.PI * t * 0.81) + 0.19 * t) + u * w,
        -0.60 + 1.48 * t, -0.20 * Math.sin(Math.PI * t) - w * Math.abs(u) * 0.85 + 0.04 * u]
    }
    blade(g.spathe, at, [0.04, 0.12, 0.25, 0.41, 0.59, 0.77, 0.91, 0.97],
      [-1, -0.77, -0.51, -0.24, 0, 0.24, 0.51, 0.77, 1], (t, u) =>
        tint(mix(rgb(0x9b8053), rgb(0xa79766), t), 0.78 + 0.17 * Math.abs(u) + 0.16 * Math.abs(Math.cos(12 * u))))
  }
  for (let i = 0; i < 23; i++) {
    const a = i * GOLDEN, dir = horizontal(a), f = i / 22
    const start = [-0.03 + f * 0.04, -0.12 + f * 0.36, -0.01]
    const span = 0.20 + 0.21 * (1 - f) + 0.09 * rng()
    const rise = 0.32 + 0.23 * f + 0.10 * rng()
    const elbow = offset(offset(start, dir, span * 0.30), UP, rise * 0.64)
    const tip = offset(offset(start, dir, span), UP, rise)
    const path = curve([start, elbow, tip], 6)
    tube(g.rachillae, path, samples(path.length, t => 0.013 * (1 - 0.70 * t)),
      tint(rgb(0xbfad71), 0.93 + 0.18 * rng()), 6)
    for (let j = 2; j < path.length; j++) {
      const p = offset(path[j], horizontal(a + j * 2.5), 0.017)
      ellipsoid(g['pistillate-flowers'], p, [0.018, 0.020, 0.017],
        tint(ivory, 0.90 + rng() * 0.19), 7, 4)
    }
  }
  return g
}

function flowerEnvelope(g, female) {
  const shell = g.calyx, baseY = -0.45, n = 42
  const throat = [], seat = []
  const basal = shell.vertex([0, baseY - 0.015, 0], tint(leafOlive, 0.90))
  for (let j = 0; j < n; j++) {
    const a = TAU * j / n, ca = Math.cos(a), sa = Math.sin(a)
    const scallop = (1 + Math.cos(3 * a - 0.48)) * 0.5
    const radius = female ? 0.38 : 0.29
    seat.push(shell.vertex([radius * 0.66 * ca, baseY, radius * 0.66 * sa], rgb(0xb2ac79)))
    throat.push(shell.vertex([radius * ca, baseY + 0.10 + 0.145 * scallop, radius * sa],
      tint(female ? rgb(0xc6c58d) : rgb(0xddd4ad), 0.9 + 0.15 * scallop)))
  }
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n
    shell.tri(basal, seat[j], seat[k]); shell.quad(seat[j], throat[j], throat[k], seat[k])
  }
  for (let j = 0; j < 3; j++) {
    const angle = TAU * j / 3 + 0.67, outward = horizontal(angle), side = horizontal(angle + Math.PI/2)
    const pos = (t, u) => {
      const arch = Math.sin(Math.PI * t) ** 0.69
      const r = female ? 0.17 + 0.23 * Math.sin(t * Math.PI / 2) : 0.16 + 0.55 * t
      const width = (female ? 0.19 : 0.22) * arch
      const yl = female ? -0.389 + 0.43 * t : -0.39 + 0.46 * t - 0.15 * t * t
      return add([0, yl + 0.036 * Math.abs(u) * arch, 0], add(scale(outward, r - 0.035 * u * u * arch),
        scale(side, width * u)))
    }
    blade(g.petals, pos, [0.07, 0.19, 0.37, 0.56, 0.76, 0.91, 0.97],
      [-1, -0.69, -0.33, 0, 0.33, 0.69, 1], (t, u) =>
        tint(female ? cream : ivory, 0.89 + 0.12 * t + 0.035 * Math.cos(6 * u) + 0.02 * Math.abs(u)))
  }
}

// Tilt the longitudinal axis towards the visitor while keeping true depth.
function inclineFlower(g) {
  const c = Math.cos(0.97), s = Math.sin(0.97)
  for (const part of Object.values(g)) {
    const vertices = part.positions
    for (let k = 0; k < vertices.length; k += 3) {
      const y = vertices[k + 1], z = vertices[k + 2]
      vertices[k + 1] = c * y - s * z
      vertices[k + 2] = s * y + c * z
    }
  }
  return g
}

function femaleFlower() {
  const g = parts('calyx', 'petals', 'carpels', 'stigmas', 'ovule')
  flowerEnvelope(g, true)
  const carpelColor = rgb(0xc5bd7a)
  for (let j = 0; j < 3; j++) {
    const a = Math.PI / 2 + j * TAU / 3
    const pos = [0.137 * Math.cos(a), -0.035, 0.137 * Math.sin(a)]
    const surface = (h, angle) => {
      const r = Math.sqrt(Math.max(0, 1 - h * h)) * (1 - 0.21 * h)
      return add(pos, [r * 0.162 * Math.cos(angle), 0.239 * h, r * 0.156 * Math.sin(angle)])
    }
    if (!j) {
      const cavity = (h, angle) => add(pos, scale(sub(surface(h, angle), pos), 0.74))
      sectionLayer(g.carpels, cavity, surface, (h, angle, inner) =>
        tint(inner ? rgb(0xd4c18f) : carpelColor, 0.95 + 0.06 * Math.cos(angle) + 0.06 * h),
        () => rgb(0xdfce9c), 2.94, 6.24, 22, 16, 2)
      ellipsoid(g.ovule, [pos[0], -0.045, pos[2] + 0.025], [0.075, 0.115, 0.068], ivory, 14, 9)
    } else {
      outerSurface(g.carpels, surface, (h, angle) => tint(carpelColor, 0.96 + 0.072 * h + 0.032 * Math.sin(3 * angle)), 26, 15)
    }
    const start = [pos[0], 0.164, pos[2]], elbow = offset(offset(start, horizontal(a), 0.055), UP, 0.071)
    const tip = offset(offset(elbow, horizontal(a), 0.072), UP, -0.002)
    taper(g.stigmas, [start, elbow, tip], 0.033, 0.007, rgb(0xc4a655), 9, 3)
  }
  return inclineFlower(g)
}

function maleFlower() {
  const g = parts('calyx', 'petals', 'filaments', 'anthers', 'pollen'), rng = seeded(37321)
  flowerEnvelope(g, false)
  for (let j = 0; j < 6; j++) {
    const a = 0.40 + j * TAU / 6, outward = horizontal(a), across = horizontal(a + Math.PI/2)
    const stem = offset([0, -0.27, 0], outward, 0.112)
    const end = offset([0, 0.073 + 0.055 * (j % 2), 0], outward, 0.245)
    taper(g.filaments, [stem, offset(mix(stem, end, 0.46), outward, 0.024), end],
      0.022, 0.015, rgb(0xe3cf94), 9, 3)
    for (const s of [-1, 1]) {
      const pos = offset(offset(end, UP, 0.035), across, s * 0.026)
      ellipsoid(g.anthers, pos, [0.029, 0.087, 0.034], tint(rgb(0xcbab61), 1.02 + rng() * 0.10),
        13, 8, [across, UP, outward])
      for (let k = 0; k < 7; k++) {
        const grain = offset(offset(offset(pos, UP, (-0.68 + k * 0.235) * 0.087), outward, 0.031),
          across, s * (0.003 + rng() * 0.010))
        ellipsoid(g.pollen, grain, [0.008, 0.013, 0.0065], rgb(0xe2ba5a), 7, 5,
          [across, UP, outward])
      }
    }
  }
  return inclineFlower(g)
}

const grooveAngle = 2.10
const dorsalAngle = grooveAngle + Math.PI
// A longitudinal slice including the channel at one margin and the dorsal
// germination pore at the opposite margin. Kept sectors face away from +Z.
const seedCut = [grooveAngle - 0.36, dorsalAngle - 0.065]
const skinCut = [2.77, 5.95], fleshCut = [2.59, 5.76], membraneCut = [2.49, 5.70]
const whole = [0, TAU]

// Elastic creases deepen irregularly at either end of a fully coloured date.
function peelCreases(h, a) {
  const drift = 1.1 * Math.sin(4.2 * h + a) + 1.05 * Math.sin(6 * h - 2 * a)
  const first = ((1 + Math.cos(14 * a + 2.2 * h + drift)) * 0.5) ** 5
  const second = ((1 + Math.cos(9 * a - 5.2 * h + 1.35 * Math.sin(5 * a + 4 * h))) * 0.5) ** 5
  const weight = 0.56 + 0.44 * Math.sin(5.1 * a + 4.7 * h)
  return (first * (0.59 + 0.41 * weight) + second * (0.15 + 0.35 * (1 - weight))) *
    (0.72 + 0.52 * Math.abs(h) ** 1.4)
}

function dateProfile(h, a) {
  const rad = Math.sqrt(Math.max(0, 1 - h * h)) ** 0.78
  const taper = 0.97 + 0.12 * h - 0.055 * h * h
  const folds = 0.020 * Math.sin(14 * a + 3.2 * h + 0.64 * Math.sin(3 * a + 5 * h)) +
    0.010 * Math.cos(21 * a - 5.3 * h)
  const endFolds = (0.015 + 0.027 * Math.abs(h) ** 2) * Math.sin(9 * a + 3 * h)
  const r = rad * taper * (1 + (0.47 * folds + 0.70 * endFolds - 0.054 * peelCreases(h, a)) * rad)
  return [0.034 * h + 0.021 * (1 - h * h) + 0.469 * r * Math.cos(a), 0.804 * h,
    0.015 * h * h + 0.401 * r * Math.sin(a)]
}

function seedProfile(h, a) {
  const rad = Math.sqrt(Math.max(0, 1 - h * h)) ** 0.84
  const taper = 1.02 - 0.12 * h * h - 0.045 * h
  const angle = Math.atan2(Math.sin(a - grooveAngle), Math.cos(a - grooveAngle))
  const furrow = Math.exp(-((angle - 0.051 * Math.sin(3.2 * h)) ** 2) / (0.027 + 0.011 * rad)) *
    rad ** 0.88
  const r = rad * taper * (1 - 0.35 * furrow + 0.009 * Math.sin(8 * a + 2.5 * h) * rad)
  return [0.010 * h + 0.205 * r * Math.cos(a), -0.012 + 0.587 * h, 0.165 * r * Math.sin(a)]
}

function kernelShade(h, a) {
  const delta = Math.atan2(Math.sin(a - grooveAngle), Math.cos(a - grooveAngle))
  const furrow = Math.exp(-(delta ** 2) / 0.038) * (1 - h * h)
  const fibers = 0.031 * Math.sin(36 * a + 7 * h) + 0.021 * Math.cos(19 * a - 2.6 * h)
  const lip = Math.exp(-((Math.abs(delta) - 0.25) ** 2) / 0.012) * (1 - h * h)
  return tint(rgb(0x966342), 1.025 + fibers + 0.042 * h - 0.51 * furrow + 0.10 * lip)
}

function coatInterior(h, a) {
  return scale(seedProfile(h, a), 0.949)
}

function drawKernel(g, coat, split, separateGroove = false) {
  sectionLayer(coat, coatInterior, seedProfile, (h, a, inside) => inside ? rgb(0xcc9f76) : kernelShade(h, a),
    () => rgb(0xaa7c55), ...(split ? seedCut : whole), 58, 29, 2)
  const cavity = (h, a) => scale(seedProfile(h, a), 0.002)
  const fill = (h, a) => scale(coatInterior(h, a), 0.9993)
  // A fine-grained, dense albumen fills the seed. The embryo sits radially near
  // the dorsal pore, opposite the longitudinal furrow. FAO, chapter 1, fig. 9.
  sectionLayer(g.endosperm, cavity, fill, (h, a) =>
    tint(rgb(0xded0a9), 0.97 + 0.025 * Math.sin(8 * a - 3 * h)),
    (p, h, a, band) => tint(rgb(0xe4d7b5), 0.972 + 0.039 * band +
      0.028 * Math.sin(62 * p[1] - 29 * p[2]) * Math.cos(49 * p[0] + 17 * h)),
    ...(split ? seedCut : whole), 47, 27, 7)
  const skinPoint = seedProfile(0.022, dorsalAngle)
  const direction = unit([skinPoint[0], 0, skinPoint[2]]), flat = unit(cross(direction, UP))
  const nearPore = offset(skinPoint, direction, -0.009)
  const innerTip = offset(nearPore, direction, -0.074)
  // Only the modest brown cap of the enclosed embryo and its cream axis occupy
  // this blind pocket; there are no seed-shaped bodies inside the endosperm.
  const center = mix(nearPore, innerTip, 0.52)
  ellipsoid(g.embryo, center, [0.0225, 0.028, 0.046], rgb(0xb69760), 18, 11, [flat, UP, direction])
  ellipsoid(g.embryo, mix(nearPore, innerTip, 0.65), [0.0205, 0.022, 0.031], rgb(0xc5ac77),
    16, 10, [flat, UP, direction])
  if (!separateGroove) return
  // Match the depressed ventral surface exactly. A separate flush strip makes
  // the fold selectable without putting a raised cord onto the seed.
  let previous
  for (let j = 0; j <= 29; j++) {
    const h = -0.88 + 1.76 * j / 29
    const shift = 0.051 * Math.sin(3.2 * h), width = 0.13 * (1 - 0.55 * h * h), row = []
    for (let k = 0; k < 7; k++) {
      const angle = grooveAngle + shift + width * (k - 3) / 3
      const q = seedProfile(h, angle)
      // Sub-millimetric offset avoids coincident triangles in the groove.
      q[0] += 0.0015 * Math.cos(angle); q[2] += 0.0015 * Math.sin(angle)
      row.push(g.groove.vertex(q, tint(kernelShade(h, angle), 0.95)))
    }
    if (previous) for (let k = 0; k < row.length - 1; k++)
      g.groove.quad(previous[k], row[k], row[k + 1], previous[k + 1])
    previous = row
  }
}

function dateFruit(stage) {
  const g = parts('skin', 'pulp', 'membrane', 'date-seed', 'endosperm', 'embryo', 'calyx')
  const innerSkin = (h, a) => scale(dateProfile(h, a), 0.982)
  function skinShade(h, a, inner) {
    if (inner) return rgb(0xc49463)
    const ripples = 0.075 * Math.sin(14 * a + 3.2 * h + 0.64 * Math.sin(3 * a + 5 * h)) +
      0.032 * Math.sin(22 * a - 4 * h) + 0.027 * Math.cos(10 * a - 9 * h)
    const patches = 0.48 + 0.19 * h + 0.14 * Math.sin(3 * a + 2.7 * h) +
      0.085 * Math.cos(4 * a - 3.1 * h) + 0.061 * Math.cos(6.7 * h + a)
    const base = mix(rgb(0x743c2b), rgb(0xb47248), patches)
    return tint(base, 1.045 + 0.68 * ripples - 0.17 * peelCreases(h, a))
  }
  sectionLayer(g.skin, innerSkin, dateProfile, skinShade, () => rgb(0xba865c),
    ...(stage >= 1 ? skinCut : whole), 83, 37, 2)
  const cavity = (h, a) => scale(seedProfile(h, a), 1.049)
  const outerFlesh = (h, a) => scale(innerSkin(h, a), 0.998)
  function cutFlesh(point, h, a, band) {
    const fibre = Math.sin(45 * point[0] + 16 * h + 11 * a) * Math.cos(29 * point[2] - 7 * h)
    return tint(mix(rgb(0xe8cd98), rgb(0xd1945d), 0.10 + 0.62 * band), 0.99 + 0.034 * fibre)
  }
  sectionLayer(g.pulp, cavity, outerFlesh, (h, a, inside) => inside ? rgb(0xddbd83) :
    cutFlesh(outerFlesh(h, a), h, a, 0.86), cutFlesh, ...(stage >= 2 ? fleshCut : whole),
    stage === 0 ? 83 : 48, stage === 0 ? 37 : 28, 8)
  const membraneInner = (h, a) => scale(seedProfile(h, a), 1.012)
  const membraneOuter = (h, a) => scale(seedProfile(h, a), 1.046)
  sectionLayer(g.membrane, membraneInner, membraneOuter, (h, a) =>
    tint(rgb(0xe8d2ab), 0.974 + 0.04 * Math.sin(21 * a + 6.5 * h)), () => rgb(0xf0debf),
    ...(stage >= 2 ? membraneCut : whole), 41, 23, 2)
  drawKernel(g, g['date-seed'], stage >= 3)

  // Calyx retained at the fruit's attachment end; its three papery lobes clasp
  // the shoulder rather than forming a leafy crown.
  const b = g.calyx, row = [], c = b.vertex([0.024, 0.831, 0], rgb(0x917748))
  for (let j = 0; j < 48; j++) {
    const a = TAU * j / 48, lobe = (0.5 + 0.5 * Math.cos(3 * a + 0.65)) ** 0.76
    const h = 0.939 - lobe * 0.084, p = dateProfile(h, a)
    const r = 0.137
    row.push([b.vertex([0.024 + r * 0.75 * Math.cos(a), 0.813 + 0.007 * Math.cos(a), r * 0.63 * Math.sin(a)],
      tint(rgb(0xab9261), 0.92 + 0.08 * lobe)),
      b.vertex([p[0] * 1.016, p[1] + 0.003, p[2] * 1.016], tint(rgb(0xb29b65), 0.92 + lobe * 0.10))])
  }
  for (let j = 0; j < row.length; j++) {
    const k = (j + 1) % row.length
    b.tri(c, row[k][0], row[j][0]); b.quad(row[j][0], row[k][0], row[k][1], row[j][1])
  }
  return g
}

function seed() {
  const g = parts('seed-coat', 'groove', 'endosperm', 'embryo')
  drawKernel(g, g['seed-coat'], true, true)
  return g
}

const scenes = {
  tree: wholePalm, root: roots, stem, leaf: frond, inflorescence, female: femaleFlower, male: maleFlower,
  fruit: dateFruit, seed,
}

export function buildPalmScene(sceneId, fruitStage = 3) {
  if (!Object.prototype.hasOwnProperty.call(scenes, sceneId)) throw new RangeError('Unknown date palm anatomy scene: ' + String(sceneId))
  return Object.values(scenes[sceneId](fruitStage)).map(part => part.finish())
}
