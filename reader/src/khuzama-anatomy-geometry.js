// Horwoodia dicksoniae Turrill. Whole-plant proportions and colour follow the
// Siwar gallery. The reproductive sections follow Turrill's original figures.
import {
  TAU,
  UP,
  FRONT,
  Part,
  add,
  sub,
  scale,
  dot,
  cross,
  unit,
  offset,
  mix,
  horizontal,
  rgb,
  tint,
  seeded,
  frame,
  tube,
  taper,
  curve,
  blade,
  ellipsoid,
  sectionLayer,
} from './sidr-shapes.js'

const GOLDEN = Math.PI * (3 - Math.sqrt(5))
const green = rgb(0x687f5c),
  vein = rgb(0xa8ad78),
  olive = rgb(0x7c895f)
const earthen = rgb(0x916b4e),
  yellow = rgb(0xe9c742),
  ivory = rgb(0xeee1ad)
const plum = rgb(0x6a316f),
  lilac = rgb(0xc591d4)
const smallAcross = [-1, 0, 1],
  petalAcross = [-1, -0.7, -0.38, -0.14, 0, 0.14, 0.38, 0.7, 1]
const sample = (n) => Array.from({ length: n }, (_, i) => i / (n - 1))
const levels = (n) => sample(n).slice(1, -1)
const groups = (ids) => Object.fromEntries(ids.split(' ').map((id) => [id, new Part(id)]))

// Lobes narrow abruptly towards the midrib and widen again towards the large
// terminal lobe. Opposing sides differ slightly, as on the photographed leaves.
const lobed = [
  [0, 0],
  [0.075, 0.14],
  [0.145, 0.45],
  [0.19, 0.54],
  [0.25, 0.19],
  [0.34, 0.68],
  [0.4, 0.74],
  [0.47, 0.31],
  [0.55, 0.88],
  [0.6, 0.82],
  [0.655, 0.48],
  [0.72, 0.87],
  [0.79, 1],
  [0.87, 0.8],
  [0.94, 0.44],
  [1, 0],
]
function leafWidth(t) {
  if (t <= 0 || t >= 1) return 0
  const i = lobed.findIndex(([at]) => at >= t)
  const [t0, a] = lobed[i - 1],
    [t1, b] = lobed[i]
  const x = (t - t0) / (t1 - t0)
  return a + (b - a) * x * x * (3 - 2 * x)
}
function leafSurface(base, tip, breadth, normal, juvenile, bend) {
  const axis = unit(sub(tip, base))
  const side = unit(cross(Math.abs(dot(axis, normal)) > 0.96 ? FRONT : normal, axis))
  const face = unit(cross(axis, side)),
    length = Math.hypot(...sub(tip, base))
  return (t, u) => {
    const hump = Math.sin(Math.PI * t)
    const asym = Math.min(1, Math.max(0, t + 0.019 * u * Math.sin(3.8 * t) * hump))
    const width = (1 - juvenile) * leafWidth(asym) + juvenile * hump ** 0.78
    const center = offset(mix(base, tip, t), face, length * bend * hump)
    const raised = breadth * width * (0.12 * (1 - Math.abs(u)) + 0.11 * u * u * Math.sin(9 * t + u))
    return offset(offset(center, side, breadth * width * u), face, raised)
  }
}

function blossomPetal(part, center, normal, angle, length, index, detail) {
  const [ex, ey] = frame(normal)
  const radial = add(scale(ex, Math.cos(angle)), scale(ey, Math.sin(angle)))
  const side = add(scale(ex, -Math.sin(angle)), scale(ey, Math.cos(angle)))
  const hue = tint(lilac, 0.9 + 0.038 * (index % 4))
  const at = (t, u) => {
    const lift = Math.sin(Math.PI * t),
      claw = Math.min(1, Math.max(0, (t - 0.18) / 0.43))
    const spread = claw * claw * (3 - 2 * claw)
    const width = length * (0.048 + 0.305 * spread) * lift ** 0.62
    const r = (0.055 + 0.92 * t - 0.018 * t ** 4) * length
    const arch =
      length *
      (-0.2 +
        0.28 * Math.min(1, t * 2.2) +
        0.15 * t * t +
        0.071 * lift +
        0.072 * u * u * spread * lift +
        0.034 * t * t * Math.sin(index + u))
    return offset(
      offset(offset(center, radial, r), side, width * u + 0.02 * length * t * t * Math.cos(index)),
      normal,
      arch,
    )
  }
  const color = (t, u) => {
    const base = mix(plum, hue, Math.min(1, 0.1 + 1.2 * t))
    const midvein = Math.exp(-Math.abs(u) * 22)
    const fanveins = Math.exp(-Math.abs(Math.abs(u) - (0.03 + t * 0.37)) * 29)
    return tint(base, 1.0 + 0.093 * Math.abs(u) - (0.16 * midvein + 0.19 * fanveins) * Math.sin(Math.PI * t))
  }
  blade(
    part,
    at,
    detail ? levels(26) : [0.11, 0.31, 0.49, 0.67, 0.82, 0.93],
    detail ? petalAcross : [-1, -0.42, 0, 0.42, 1],
    color,
  )
  if (detail) {
    for (const line of [-2, -1, 0, 1, 2]) {
      const ts = sample(13),
        u = line * 0.22
      const pts = ts.map((x) => {
        const t = 0.28 + (0.62 - 0.056 * Math.abs(line)) * x
        return offset(at(t, u * x ** 0.74), normal, length * 0.0014)
      })
      tube(
        part,
        pts,
        ts.map((x) => length * (0.0011 + 0.0019 * Math.sin(x * Math.PI))),
        mix(plum, hue, 0.42 + 0.08 * Math.abs(line)),
        4,
      )
    }
  }
}

// Parametrise the strongly veined lateral wings; the thin margin dips to either
// side of the persistent style, producing the shallow notch seen in the type.
function wingPoint(sign, t, s) {
  const a = Math.asin(2 * t - 1),
    spread = Math.max(0.012, Math.cos(a) ** 0.96)
  const spreadAt = 0.652 + 0.03 * Math.cos(a + 0.25 * sign)
  const centralWing = 0.174 * spread + 0.086 * Math.exp(-14 * t) + 0.013 * Math.exp(-12 * (1 - t))
  const x = sign * (centralWing + s * spreadAt * spread)
  const y =
    -0.79 +
    1.56 * t +
    (0.092 * Math.sin(Math.PI * t) * (t - 0.5) + 0.05 * Math.sin(2 * a)) * s +
    0.167 * Math.exp(-14 * t) * Math.exp(-2.7 * s) +
    0.01 * s * Math.sin(6 * a + sign)
  const z =
    0.055 * spread * (1 - s * 0.75) +
    0.015 * s * Math.sin(16 * a + 2.4 * s) +
    0.024 * s * s * Math.cos(7.3 * a) +
    0.075 * s * s * Math.cos(a + 0.32 * sign)
  return [x, y, z]
}

// The two side wings join the central, near-quadrangular fruit body. Their
// veins spread outward from the ridge; neither wing is attached to the seed.
function fruitWings(part, center, right, up, normal, size, stage, mature, detailed) {
  const pale = mix(rgb(0x92a16b), rgb(0xd3c49a), mature)
  for (const sign of [-1, 1]) {
    const rows = [],
      n = detailed ? 42 : 13,
      across = detailed ? 9 : 4
    const kept = sign > 0 && stage >= 1 ? 0.22 : 1
    for (let k = 0; k <= n; k++) {
      const a = (k / n - 0.5) * Math.PI,
        t = (Math.sin(a) + 1) / 2
      const row = []
      for (let j = 0; j <= across; j++) {
        const s = (j / across) * kept
        const [x, y, z] = wingPoint(sign, t, s)
        const v = add(center, add(scale(right, x * size), scale(up, y * size)))
        const ridges = 0.08 * Math.cos(18 * a + s * 2.8) + 0.036 * Math.cos(33 * a + s)
        const surface = tint(pale, 0.94 + 0.08 * Math.abs(s) + s * ridges)
        const front = part.vertex(offset(v, normal, size * z), surface)
        const back = part.vertex(offset(v, normal, size * (z - 0.019 - 0.016 * (1 - s))), tint(surface, 0.9))
        row.push([front, back])
        if (k && j) {
          const prev = rows[k - 1]
          part.quad(prev[j - 1][0], row[j - 1][0], row[j][0], prev[j][0])
          part.quad(prev[j][1], row[j][1], row[j - 1][1], prev[j - 1][1])
        }
      }
      if (k) {
        for (const j of [0, across]) part.quad(rows[k - 1][j][0], rows[k - 1][j][1], row[j][1], row[j][0])
      } else {
        for (let j = 1; j <= across; j++) part.quad(row[j - 1][0], row[j][0], row[j][1], row[j - 1][1])
      }
      if (k === n)
        for (let j = 1; j <= across; j++) part.quad(row[j - 1][1], row[j][1], row[j][0], row[j - 1][0])
      rows.push(row)
    }
  }
}

function tree() {
  const g = groups('roots stem leaves flowers fruits')
  const rng = seeded(73902),
    soil = [0, -0.8, 0]
  taper(
    g.roots,
    [soil, [0.01, -0.94, -0.015], [-0.045, -1.14, 0.012], [-0.025, -1.39, -0.038]],
    0.023,
    0.0014,
    earthen,
    8,
    3,
    0.03,
  )
  for (let i = 0; i < 12; i++) {
    const a = GOLDEN * i,
      y = -0.85 - 0.034 * i,
      length = 0.12 + 0.065 * rng()
    const start = [-0.015, y, 0],
      end = offset([0, y - 0.13, 0.01], horizontal(a + 0.15), length)
    taper(
      g.roots,
      [start, offset([0, y - 0.04, 0], horizontal(a), length * 0.68), end],
      0.0058,
      0.0007,
      earthen,
      5,
      2,
    )
  }
  function foliage(start, direction, length, width, maturity) {
    const radial = horizontal(direction)
    const petiole = add(start, add(scale(radial, 0.14 * length), [0, 0.1 * length, 0]))
    const tip = add(petiole, add(scale(radial, length), [0, (0.09 + 0.42 * rng()) * length, 0]))
    const normal = unit([radial[0] * 0.23, 1, radial[2] * 0.23 + 0.18 * (rng() - 0.5)])
    const at = leafSurface(petiole, tip, width, normal, maturity, 0.12)
    taper(g.leaves, [start, petiole], 0.009, 0.004, vein, 5, 1)
    blade(
      g.leaves,
      at,
      lobed.slice(1, -1).map((row) => row[0]),
      [-1, -0.2, 0, 0.2, 1],
      (t, u) => tint(green, 0.89 + 0.14 * t + 0.13 * Math.exp(-Math.abs(u) * 10) + 0.058 * Math.abs(u)),
    )
  }
  function inflorescence(end, a, height, count, tone) {
    const axis = unit([0.42 * Math.cos(a), 0.85, 0.42 * Math.sin(a)]),
      top = offset(end, axis, height)
    taper(g.stem, [end, mix(end, top, 0.51), top], 0.009, 0.0025, tone, 6, 2)
    for (let k = 0; k < count + 3; k++) {
      const t = 0.09 + (0.87 * k) / (count + 2),
        angle = a + GOLDEN * k
      const p = mix(end, top, t),
        ray = horizontal(angle)
      const pedicelTip = add(
        p,
        add(scale(ray, (0.047 + 0.03 * (1 - t)) * (k < count ? 1 : 0.45)), [0, 0.037, 0]),
      )
      taper(g.stem, [p, pedicelTip], 0.0045, 0.0029, olive, 5, 1)
      const facing = unit([ray[0] * 0.52, 0.38 + 0.45 * rng(), ray[2] * 0.46 + 0.46])
      const radius = (0.055 + 0.016 * rng()) * (k < count ? 1 : 0.77)
      ellipsoid(g.flowers, pedicelTip, [radius * 0.17, radius * 0.48, radius * 0.2], tint(plum, 0.83), 6, 4)
      if (k >= count) continue
      const flowerBase = offset(pedicelTip, facing, radius * 0.23)
      for (let j = 0; j < 4; j++)
        blossomPetal(g.flowers, flowerBase, facing, a + 0.53 + (j * TAU) / 4, radius, k + j, false)
      ellipsoid(
        g.flowers,
        offset(flowerBase, facing, radius * 0.17),
        [radius * 0.13, radius * 0.17, radius * 0.12],
        yellow,
        7,
        4,
      )
    }
  }
  function shoot(base, a, reach, rise, size, ordinal, branch = false) {
    const ray = horizontal(a),
      tangent = horizontal(a + Math.PI / 2)
    const bend = (rng() - 0.5) * 0.25,
      joints = sample(6).map((t) =>
        add(
          base,
          add(
            scale(ray, reach * t),
            add(scale(tangent, bend * Math.sin(Math.PI * t)), [0, rise * (0.45 * t + 0.55 * t ** 1.8), 0]),
          ),
        ),
      )
    const path = curve(joints, 2),
      tone = tint(olive, 0.86 + 0.2 * rng())
    tube(
      g.stem,
      path,
      sample(path.length).map((t) => size * (0.017 - 0.011 * t)),
      tone,
      7,
      0.025,
    )
    const node = (t) => {
      const n = t * (path.length - 1),
        k = Math.floor(n)
      return mix(path[k], path[Math.min(k + 1, path.length - 1)], n - k)
    }
    const leafCount = branch ? 4 : 7
    for (let j = 0; j < leafCount; j++) {
      const t = 0.09 + (0.72 * j) / leafCount,
        angle = a + (j % 2 ? -1 : 1) * (1.2 + 0.47 * rng())
      const length = size * (0.21 - 0.074 * t + 0.035 * rng())
      foliage(node(t), angle, length, length * (0.23 + 0.09 * rng()), 0.14 + 0.7 * t)
    }
    if (ordinal % 3 === 1) {
      for (let k = 0; k < (branch ? 3 : 6); k++) {
        const p = node(0.48 + 0.071 * k),
          theta = a + GOLDEN * k
        const q = offset(add(p, [0, -0.025, 0]), horizontal(theta), 0.048)
        taper(g.stem, [p, q], 0.004, 0.003, olive, 5, 1)
        const radius = (0.07 + 0.017 * rng()) * size
        const normal = unit([Math.sin(theta * 0.48) * 0.66, 0.18 * Math.cos(theta), 0.9])
        const right = unit(cross(UP, normal)),
          top = unit(cross(normal, right))
        const center = offset(q, top, -0.68 * radius)
        fruitWings(g.fruits, center, right, top, normal, radius, 0, 0.25 + 0.65 * rng(), false)
        ellipsoid(g.fruits, center, [radius * 0.225, radius * 0.7, radius * 0.15], rgb(0x7e8051), 8, 5, [
          right,
          top,
          normal,
        ])
      }
    }
    inflorescence(node(1), a, size * 0.12, branch ? 2 : 3, tone)
    if (!branch && ordinal % 3 === 0)
      shoot(node(0.32), a + 0.82, 0.48 * reach + 0.07, 0.48 * rise, size * 0.73, ordinal + 1, true)
  }
  const stems = [
    [1.86, 0.39, 1.06],
    [0.87, 0.69, 0.81],
    [-0.12, 0.8, 0.45],
    [-0.78, 0.87, 0.35],
    [-1.48, 0.58, 0.42],
    [-2.35, 0.68, 0.48],
    [3.05, 0.63, 0.66],
    [2.43, 0.55, 0.53],
    [4.14, 0.28, 0.78],
  ]
  stems.forEach(([a, reach, height], i) => shoot(soil, a, reach, height, 1 - 0.08 * (i % 3), i))
  return g
}

const flowerNormal = unit([0.03, 0.36, 0.93]),
  flowerBase = [0, 0.17, 0.035]
function inflorescence() {
  const g = groups('axis pedicels buds open-flowers young-fruits')
  const point = (t) => [
    -0.13 + 0.28 * t + 0.05 * Math.sin(TAU * t),
    -0.93 + 1.66 * t,
    -0.12 + 0.09 * Math.sin(Math.PI * t),
  ]
  const spine = sample(32).map(point)
  tube(
    g.axis,
    spine,
    sample(32).map((t) => 0.027 - 0.019 * t),
    olive,
    9,
    0.032,
  )
  for (let i = 0; i < 12; i++) {
    const t = 0.11 + 0.075 * i,
      pos = point(t),
      angle = GOLDEN * i + 0.7
    const radial = horizontal(angle),
      len = 0.22 * (1 - 0.52 * t)
    const end = offset(add(pos, [0, 0.08, 0]), radial, len)
    const mid = offset(add(pos, [0, 0.018, 0]), radial, len * 0.64)
    taper(g.pedicels, [pos, mid, end], 0.014 - 0.006 * t, 0.007 - 0.003 * t, olive, 7, 3)
    if (i < 3) {
      const facing = unit([0.5 * Math.sin(angle), 0.13, 0.95]),
        right = unit(cross(UP, facing)),
        up = unit(cross(facing, right))
      const size = 0.14 + 0.015 * (2 - i),
        center = offset(end, up, -0.69 * size)
      fruitWings(g['young-fruits'], center, right, up, facing, size, 0, 0.19, false)
      ellipsoid(g['young-fruits'], center, [size * 0.22, size * 0.7, size * 0.15], rgb(0x819855), 10, 7, [
        right,
        up,
        facing,
      ])
    } else if (i < 8) {
      const facing = unit([radial[0] * 0.5, 0.39 + 0.16 * t, 0.73 + 0.12 * radial[2]])
      const base = offset(end, facing, 0.046)
      const normal = unit(sub(base, end)),
        [ex, ez] = frame(normal)
      ellipsoid(g['open-flowers'], mix(end, base, 0.46), [0.022, 0.056, 0.019], rgb(0x867175), 10, 6, [
        ex,
        normal,
        ez,
      ])
      for (let k = 0; k < 4; k++)
        blossomPetal(g['open-flowers'], base, facing, angle + (k * TAU) / 4, 0.16 - 0.035 * t, k, false)
      ellipsoid(g['open-flowers'], offset(base, facing, 0.025), [0.016, 0.022, 0.016], yellow, 8, 6)
    } else {
      const axis = unit([radial[0] * 0.32, 0.8, 0.28 + radial[2] * 0.17]),
        [x, z] = frame(axis)
      const size = 0.07 - 0.006 * (i - 8),
        tip = offset(end, axis, size * 0.56)
      ellipsoid(g.buds, tip, [0.33 * size, size, 0.31 * size], rgb(0x8a727c), 10, 7, [x, axis, z])
      for (let k = 0; k < 4; k++) {
        const a = (k * TAU) / 4,
          side = add(scale(x, Math.cos(a)), scale(z, Math.sin(a)))
        const line = sample(8).map((v) =>
          offset(offset(end, axis, size * (0.15 + 1.33 * v)), side, size * 0.33 * Math.sin(Math.PI * v)),
        )
        tube(
          g.buds,
          line,
          sample(8).map((v) => 0.0012 + 0.0016 * Math.sin(v * Math.PI)),
          olive,
          5,
        )
      }
    }
  }
  return g
}

function flower() {
  const g = groups('pedicel sepals petals filaments anthers nectaries ovary ovules style stigma')
  const n = flowerNormal,
    [right, up] = frame(n)
  const center = flowerBase,
    base = offset(center, n, -0.35)
  const ray = (a) => add(scale(right, Math.cos(a)), scale(up, Math.sin(a)))
  taper(
    g.pedicel,
    [[-0.14, -0.81, -0.366], [-0.09, -0.39, -0.34], add(base, [-0.04, -0.15, 0]), base],
    0.03,
    0.052,
    olive,
    10,
    4,
    0.021,
  )
  for (let k = 0; k < 4; k++) {
    const angle = 0.58 + (k * TAU) / 4,
      outward = ray(angle),
      sideways = ray(angle + Math.PI / 2)
    const sepal = (t, u) => {
      const bulge = Math.sin(Math.PI * t),
        lateral = k === 0 || k === 2
      const r = 0.06 + 0.116 * t + (lateral ? 0.069 : 0.042) * bulge + 0.032 * Math.abs(u) * bulge
      const loc = offset(offset(base, n, 0.42 * t), outward, r)
      return offset(loc, sideways, 0.091 * bulge ** 0.69 * u)
    }
    blade(g.sepals, sepal, levels(16), [-1, -0.52, 0, 0.52, 1], (t, u) =>
      tint(mix(rgb(0x7d7e63), rgb(0x88627a), t * 0.79), 1 + 0.09 * Math.abs(u) - 0.07 * Math.cos(t * 5)),
    )
    blossomPetal(g.petals, center, n, angle + Math.PI / 4, 0.77, k, true)
  }
  const stamenAngles = [0.66, 1.68, 2.17, 3.8, 4.8, 5.35]
  stamenAngles.forEach((a, i) => {
    const side = ray(a),
      short = i === 0 || i === 3
    const start = offset(offset(center, side, 0.105), n, -0.15),
      t = short ? 0.082 : 0.175
    const end = offset(offset(center, side, short ? 0.168 : 0.117), n, t)
    taper(
      g.filaments,
      [start, offset(mix(start, end, 0.59), side, 0.016), end],
      0.014,
      0.0086,
      rgb(0xddd2a0),
      7,
      3,
    )
    const normal = unit(add(n, scale(side, 0.45))),
      [x, z] = frame(normal)
    const axes = [x, normal, z]
    for (const sign of [-1, 1])
      ellipsoid(
        g.anthers,
        offset(end, x, sign * 0.011),
        [0.018, 0.058, 0.016],
        tint(yellow, 1 + 0.045 * sign),
        11,
        8,
        axes,
      )
  })
  // The type has a pair of lateral annular or horseshoe-shaped nectaries.
  for (const sign of [-1, 1]) {
    const centerRing = offset(offset(center, ray(0.62), sign * 0.131), n, -0.163)
    const pts = sample(17).map((t) =>
      add(
        centerRing,
        add(scale(right, 0.05 * Math.cos(0.27 + 5.72 * t)), scale(up, 0.038 * Math.sin(0.27 + 5.72 * t))),
      ),
    )
    tube(g.nectaries, pts, 0.011, rgb(0xa9a65e), 6)
  }
  const body = offset(center, n, -0.009)
  const ovarianProfile = (factor) => (h, a) =>
    add(
      body,
      add(
        scale(up, 0.11 * factor * h),
        add(
          scale(right, 0.058 * factor * Math.sqrt(Math.max(0, 1 - h * h)) * Math.cos(a)),
          scale(n, 0.071 * factor * Math.sqrt(Math.max(0, 1 - h * h)) * Math.sin(a)),
        ),
      ),
    )
  sectionLayer(
    g.ovary,
    ovarianProfile(0.81),
    ovarianProfile(1),
    () => rgb(0x92a864),
    () => rgb(0xb3bb78),
    Math.PI * 0.96,
    Math.PI * 2.05,
    23,
    16,
    2,
  )
  ellipsoid(g.ovules, offset(offset(body, up, 0.016), right, 0.019), [0.023, 0.048, 0.025], ivory, 11, 7, [
    right,
    up,
    n,
  ])
  ellipsoid(
    g.ovules,
    offset(offset(body, up, -0.027), right, -0.022),
    [0.016, 0.029, 0.018],
    tint(ivory, 0.92),
    9,
    6,
    [right, up, n],
  )
  const neck = offset(body, n, 0.058),
    top = offset(neck, n, 0.135)
  taper(g.style, [neck, offset(mix(neck, top, 0.5), up, 0.009), top], 0.021, 0.015, rgb(0xb8b977), 9, 3)
  for (let j = 0; j < 4; j++) {
    const lateral = j % 2 === 0
    ellipsoid(
      g.stigma,
      offset(top, ray(0.62 + (j * TAU) / 4), lateral ? 0.022 : 0.012),
      [lateral ? 0.027 : 0.019, 0.018, 0.019],
      rgb(0xbec283),
      10,
      7,
      [right, up, n],
    )
  }
  return g
}

function corolla() {
  const g = groups('petal-1 petal-2 petal-3 petal-4')
  for (let k = 0; k < 4; k++)
    blossomPetal(
      g['petal-' + (k + 1)],
      [0, 0, 0],
      flowerNormal,
      0.58 + Math.PI / 4 + (k * TAU) / 4,
      0.92,
      k,
      true,
    )
  return g
}

function seedShape(h, a) {
  const radius = Math.sqrt(Math.max(0, 1 - h * h)) * (0.86 + 0.14 * h)
  // Slightly four-angled, tapering to a point near the base (type plate 2, fig. 6).
  const square = 1 - 0.071 * Math.cos(4 * a + 0.19),
    silhouette = 0.96 + 0.056 * Math.sin(3.2 * h)
  return [
    0.3 * radius * square * silhouette * Math.cos(a) + 0.023 * h,
    0.7 * h,
    0.218 * radius * square * Math.sin(a) + 0.018 * h,
  ]
}
function seedCoat(p, size, open) {
  const outline = (factor) => (h, a) => scale(seedShape(h, a), size * factor)
  const rim = tint(earthen, 1.19),
    coat = rgb(0x945537)
  const color = (h, a, inner) =>
    inner
      ? rgb(0xaf8053)
      : tint(
          coat,
          0.94 +
            0.06 * h +
            0.035 * Math.sin(a * 21 + h * 17) * Math.cos(a * 13 - 21 * h) +
            0.08 * Math.cos(4 * a + 0.3),
        )
  sectionLayer(
    p,
    outline(0.906),
    outline(1),
    color,
    () => rim,
    ...(open ? [Math.PI * 0.95, Math.PI * 2.095] : [0, TAU]),
    46,
    25,
    3,
  )
}

function embryoParts(groups, size) {
  const cotyledons = groups.cotyledons,
    radicle = groups.radicle,
    plumule = groups.plumule
  for (const [width, height, baseline, cup, hue] of [
    [0.223, 0.536, -0.124, 0.187, 0xdaca8a],
    [0.162, 0.434, -0.03, 0.121, 0xecdaa5],
  ]) {
    const nr = 25,
      nc = 19,
      rows = []
    for (let i = 0; i < nr; i++) {
      const t = i / (nr - 1),
        h = t * 2 - 1,
        spread = 0.045 + 0.955 * Math.sin(t * Math.PI) ** 0.61,
        row = []
      for (let j = 0; j < nc; j++) {
        const u = (j / (nc - 1)) * 2 - 1,
          bend = cup * Math.pow(Math.abs(u), 1.52)
        const x = (u * width * (1 - 0.15 * u * u) + 0.01 * h) * spread
        const y = height * h + 0.026 * u * u * spread + 0.014
        const z = (baseline + bend - 0.05 * Math.abs(u) ** 6 + 0.013 * Math.sin(5 * t + 2 * u)) * spread
        const thickness = (0.005 + 0.02 * spread * (1.05 - 0.32 * Math.abs(u))) * size
        const point = scale([x, y, z], size)
        const color = tint(rgb(hue), 0.96 + 0.07 * t + 0.035 * u)
        row.push([
          cotyledons.vertex(offset(point, FRONT, thickness), color),
          cotyledons.vertex(offset(point, FRONT, -thickness), tint(color, 0.91)),
        ])
        if (i && j) {
          const prev = rows[i - 1]
          cotyledons.quad(prev[j - 1][0], row[j - 1][0], row[j][0], prev[j][0])
          cotyledons.quad(prev[j][1], row[j][1], row[j - 1][1], prev[j - 1][1])
        }
      }
      if (i)
        for (const j of [0, nc - 1]) cotyledons.quad(rows[i - 1][j][0], rows[i - 1][j][1], row[j][1], row[j][0])
      if (!i || i === nr - 1)
        for (let j = 1; j < nc; j++) cotyledons.quad(row[j - 1][0], row[j][0], row[j][1], row[j - 1][1])
      rows.push(row)
    }
  }
  const axis = [
    [0.022, 0.225, 0.031],
    [0.056, 0.258, 0.078],
    [0.09, 0.204, 0.107],
    [0.094, -0.026, 0.114],
    [0.071, -0.22, 0.109],
    [0.048, -0.361, 0.078],
  ]
  taper(
    radicle,
    axis.map((p) => scale(p, size)),
    size * 0.048,
    size * 0.009,
    ivory,
    12,
    4,
  )
  const tip = [0.005, 0.291, 0.063]
  for (const sign of [-1, 1]) {
    const base = scale([0.023, 0.205, 0.04], size),
      end = scale(add(tip, [0.044 * sign, sign * 0.012, 0.014]), size)
    const at = (t, u) => offset(mix(base, end, t), [1, 0, 0.2], size * 0.029 * u * Math.sin(Math.PI * t) ** 0.8)
    blade(plumule, at, levels(10), [-1, -0.55, 0, 0.55, 1], (t, u) =>
      tint(rgb(0xb1ac70), 0.9 + 0.14 * t + 0.03 * u),
    )
  }
}

function fruit(stage = 3) {
  const g = groups('wing fruit-wall seed embryo')
  fruitWings(g.wing, [0, 0, 0], [1, 0, 0], UP, FRONT, 1, stage, 0.67, true)
  for (const sign of [-1, 1]) {
    const reach = sign > 0 && stage >= 1 ? 0.22 : 1
    for (let i = 0; i < 23; i++) {
      const t = 0.035 + (0.93 * i) / 22
      const veinPoint = (v, side = 0) => {
        const s = (0.048 + 0.85 * v) * reach
        const h =
          t +
          0.048 * Math.sin(Math.PI * t) * Math.sin((v * Math.PI) / 1.8) * (t < 0.5 ? -1 : 1) +
          side * 0.019 * Math.sin(Math.PI * t) * v
        return offset(wingPoint(sign, Math.min(0.999, Math.max(0.001, h)), s), FRONT, 0.0037)
      }
      const pts = sample(10).map((v) => veinPoint(v))
      tube(
        g.wing,
        pts,
        sample(10).map((v) => 0.0068 - 0.0049 * v),
        rgb(0xa49a6b),
        5,
      )
      if (i % 2 === 0)
        for (const fork of [-1, 1]) {
          const twigs = sample(7).map((v) => veinPoint(0.43 + 0.48 * v, fork * v))
          tube(
            g.wing,
            twigs,
            sample(7).map((v) => 0.0034 - 0.0026 * v),
            rgb(0xb2a676),
            4,
          )
        }
    }
  }
  const wall = (factor) => (h, a) => {
    const r = Math.sqrt(Math.max(0, 1 - h * h)),
      line = 0.12 * Math.cos(4 * a)
    return [
      factor * (0.232 * r * (1 + line) * Math.cos(a) + 0.014 * h),
      factor * 0.79 * h,
      factor * (0.185 * r * (1 + line) * Math.sin(a) + 0.015 * h),
    ]
  }
  sectionLayer(
    g['fruit-wall'],
    wall(0.88),
    wall(1),
    (h, a, inner) =>
      inner ? rgb(0xb5aa7d) : tint(rgb(0x9b9766), 0.95 + 0.102 * Math.cos(4 * a + 0.24) + 0.06 * h),
    () => rgb(0xcebd90),
    ...(stage >= 2 ? [Math.PI * 0.91, Math.PI * 2.06] : [0, TAU]),
    48,
    26,
    3,
  )
  taper(
    g['fruit-wall'],
    [
      [0.014, 0.771, 0.011],
      [0.013, 0.805, 0.011],
      [0.02, 0.846, 0.015],
    ],
    0.018,
    0.008,
    rgb(0x968665),
    7,
    4,
  )
  seedCoat(g.seed, 0.61, stage >= 3)
  embryoParts({ cotyledons: g.embryo, radicle: g.embryo, plumule: g.embryo }, 0.61)
  return g
}
function seed() {
  const g = groups('coat cotyledons radicle plumule')
  seedCoat(g.coat, 1.1, true)
  embryoParts(g, 1.1)
  return g
}

function root() {
  const g = groups('main-root lateral-roots root-cap root-hairs')
  const upper = [-0.08, 0.82, -0.006],
    bottom = [0.082, -0.84, 0.045]
  const axis = (t) => [
    -0.08 + 0.16 * t + 0.056 * Math.sin(TAU * t),
    upper[1] + (bottom[1] - upper[1]) * t,
    0.045 * t - 0.045 * Math.sin(TAU * t),
  ]
  const line = sample(28).map(axis)
  tube(
    g['main-root'],
    line,
    sample(line.length).map((t) => 0.065 * (1 - 0.81 * t)),
    earthen,
    14,
    0.04,
  )
  for (let i = 0; i < 14; i++) {
    const t = 0.065 + 0.056 * i,
      a = GOLDEN * i + 0.6,
      radial = horizontal(a),
      base = axis(t),
      size = 0.32 + 0.12 * Math.sin(i)
    const mid = offset(add(base, [0, -0.1, 0]), radial, 0.43 * size),
      end = offset(add(base, [0, -0.21, 0]), horizontal(a + 0.35), size)
    taper(
      g['lateral-roots'],
      [base, mid, end, add(end, [0, -0.064, 0.03])],
      0.021 * (1 - 0.45 * t),
      0.002,
      rgb(0xae865e),
      7,
      3,
    )
    const twig = offset(add(mid, [0, -0.13, 0]), horizontal(a - 0.68), size * 0.47)
    taper(g['lateral-roots'], [mid, twig], 0.0078, 0.0013, rgb(0xbf9c70), 5, 1)
  }
  const start = axis(0.998),
    end = offset(start, [0.11, -0.99, 0.02], 0.08)
  taper(g['root-cap'], [start, mix(start, end, 0.42), end], 0.023, 0.002, rgb(0xd6b185), 12, 3)
  for (let i = 0; i < 86; i++) {
    const t = 0.765 + 0.173 * ((i * 0.617) % 1),
      a = i * GOLDEN,
      p = axis(t)
    const radius = 0.065 * (1 - 0.81 * t),
      begin = offset(p, horizontal(a), radius * 0.97)
    const to = offset(
      add(begin, [0, 0.007 + 0.013 * Math.sin(i), 0]),
      horizontal(a + 0.09),
      0.047 + 0.013 * Math.cos(i * 2),
    )
    taper(g['root-hairs'], [begin, mix(begin, to, 0.5), to], 0.0021, 0.0007, rgb(0xd9bd91), 4, 1)
  }
  return g
}

// The upper face steps down radially to show the tissues of one herbaceous stem.
// An outside portion of the internode stays intact below the cut.
function stem() {
  const g = groups('internode node bud epidermis cortex phloem cambium xylem pith')
  const bottom = [-0.07, -0.88, -0.045],
    mid = [-0.027, -0.37, -0.02],
    top = [0, -0.18, 0]
  taper(g.internode, [bottom, mid, top], 0.155, 0.159, rgb(0x788b66), 24, 3, 0.025)
  for (const y of [-0.71, -0.34]) {
    const p = [-0.04, y, 0]
    ellipsoid(g.node, p, [0.172, 0.061, 0.163], rgb(0x89956a), 20, 6)
    taper(g.node, [p, [0.1, y + 0.004, 0.06], [0.255, y + 0.078, 0.12]], 0.062, 0.02, olive, 8, 2)
    const b = [0.139, y + 0.073, 0.078]
    ellipsoid(g.bud, b, [0.045, 0.091, 0.042], rgb(0x99a967), 11, 7)
    taper(g.bud, [b, [0.157, y + 0.156, 0.07]], 0.034, 0.002, rgb(0xacb975), 7, 2)
  }
  const bands = [
    ['epidermis', 0.15, 0.163, 0.25, rgb(0x7b9366)],
    ['cortex', 0.126, 0.15, 0.34, rgb(0xa6b384)],
    ['phloem', 0.11, 0.126, 0.406, rgb(0xb4a077)],
    ['cambium', 0.104, 0.11, 0.447, rgb(0xa1ac64)],
    ['xylem', 0.061, 0.104, 0.565, rgb(0xc6a16c)],
  ]
  for (const [id, inner, outer, high, color] of bands) {
    const p = g[id],
      n = 48
    for (let i = 0; i < n; i++) {
      const a = (TAU * i) / n,
        b = (TAU * (i + 1)) / n
      const row = (angle, radius, y) => [radius * Math.cos(angle), y, radius * Math.sin(angle)]
      const h = (t) => high - 0.19 * Math.sin(t)
      const verts = [
        row(a, inner, -0.182),
        row(b, inner, -0.182),
        row(a, outer, -0.182),
        row(b, outer, -0.182),
        row(a, inner, h(a)),
        row(b, inner, h(b)),
        row(a, outer, h(a)),
        row(b, outer, h(b)),
      ].map((v, k) => p.vertex(v, tint(color, k > 3 ? 1.11 : 0.91 + 0.065 * Math.cos(a * 3))))
      p.quad(verts[2], verts[3], verts[7], verts[6])
      p.quad(verts[4], verts[5], verts[1], verts[0])
      p.quad(verts[6], verts[7], verts[5], verts[4])
      p.quad(verts[0], verts[1], verts[3], verts[2])
    }
  }
  tube(
    g.pith,
    [
      [0, -0.18, 0],
      [0, 0.51, 0],
      [0, 0.61, 0],
    ],
    [0.06, 0.06, 0.055],
    rgb(0xe9d4a9),
    26,
  )
  return g
}

function leaf() {
  const g = groups('petiole blade lobes veins hairs'),
    base = [-0.19, -0.49, 0.016],
    tip = [0.27, 0.83, -0.017]
  const at = leafSurface(base, tip, 0.43, FRONT, 0, 0.045)
  taper(g.petiole, [[-0.34, -0.81, 0.011], [-0.24, -0.64, 0.01], base], 0.03, 0.023, vein, 10, 4, 0.022)
  // Assign outer lobe surfaces to actual lobe geometry rather than a painted rim.
  function panel(part, t0, t1, u0, u1) {
    const rows = []
    const ts = sample(8),
      us = sample(5)
    for (const f of ts) {
      const t = t0 + (t1 - t0) * f,
        row = []
      for (const k of us) {
        const u = u0 + (u1 - u0) * k
        row.push(
          part.vertex(
            at(t, u),
            tint(green, 0.97 + 0.07 * t + 0.13 * Math.exp(-Math.abs(u) * 14) + 0.09 * Math.abs(u)),
          ),
        )
      }
      if (rows.length) {
        const prev = rows[rows.length - 1]
        for (let j = 1; j < row.length; j++) part.quad(prev[j - 1], row[j - 1], row[j], prev[j])
      }
      rows.push(row)
    }
  }
  const cuts = [
    0.0007, 0.075, 0.14, 0.2, 0.25, 0.34, 0.4, 0.47, 0.55, 0.6, 0.655, 0.72, 0.79, 0.87, 0.94, 0.9993,
  ]
  for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i - 1],
      b = cuts[i]
    for (const [u0, u1] of [
      [-1, -0.55],
      [-0.55, 0.55],
      [0.55, 1],
    ]) {
      const lateral = u0 !== -0.55 && (a + b) / 2 > 0.07 && (a + b) / 2 < 0.91
      panel(lateral ? g.lobes : g.blade, a, b, u0, u1)
    }
  }
  const ridge = sample(32).map((t) => offset(at(t, 0), FRONT, 0.0045))
  tube(
    g.veins,
    ridge,
    sample(32).map((t) => 0.0115 * (1 - 0.87 * t)),
    vein,
    7,
  )
  for (const sign of [-1, 1]) {
    for (const target of [0.18, 0.38, 0.57, 0.78, 0.875]) {
      const track = sample(9).map((t) =>
        offset(at(target - 0.09 + 0.12 * t, sign * (0.025 + 0.84 * t)), FRONT, 0.004),
      )
      tube(
        g.veins,
        track,
        sample(9).map((t) => 0.0049 - 0.0039 * t),
        tint(vein, 0.92),
        5,
      )
    }
  }
  for (let i = 0; i < 43; i++) {
    const t = 0.08 + 0.82 * ((i * 0.618) % 1),
      u = 0.88 * Math.sin(3.7 * i + 0.3)
    const start = offset(at(t, u), FRONT, -0.003),
      tip = add(start, [0.007 * Math.sin(i), 0.03 + 0.017 * Math.sin(i * 0.79), -0.031])
    taper(g.hairs, [start, tip], 0.0019, 0.00045, rgb(0xb8c39b), 4, 1)
  }
  return g
}

const scenes = { tree, root, stem, leaf, inflorescence, flower, corolla, fruit, seed }

export function buildKhuzamaScene(sceneId, fruitStage = 3) {
  if (!Object.prototype.hasOwnProperty.call(scenes, sceneId))
    throw new RangeError('Unknown Khuzama anatomy scene: ' + String(sceneId))
  return Object.values(scenes[sceneId](fruitStage)).map((part) => part.finish())
}
