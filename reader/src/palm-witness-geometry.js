// Fixed-view educational reconstructions of a female date palm. Morphology:
// FAO, Date Palm Cultivation, chapter I, figs. 1, 4, 7b and 8; Date Palm Products,
// chapter 1, fig. 23. The ripening study follows one illustrative yellow fruit.
import { buildPalmScene } from './palm-anatomy-geometry.js'
import {
  TAU, FRONT, Part, add, sub, scale, mix, cross, unit, offset, frame, rgb, tint,
  seeded, curve, tube, taper, ellipsoid, outerSurface,
} from './sidr-shapes.js'

const goldenAngle = Math.PI * (3 - Math.sqrt(5))
const samples = (count, fn) => Array.from({ length: count }, (_, i) => fn(i / (count - 1), i))
const brown = rgb(0x755440)
const fibre = rgb(0xb69c73)
const straw = rgb(0xd0b779)

// Palm fruit stalks are broad on one axis and narrow on the other. A tube
// with a flattened section keeps that silhouette in the two age studies.
function stalkSurface(part, path, widthAt, thickness, color, grain = 0.04) {
  const sides = 36
  let previous
  for (let i = 0; i < path.length; i++) {
    const t = i / (path.length - 1)
    const tangent = unit(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(0, i - 1)]))
    const across = unit(cross(FRONT, tangent)), normal = cross(tangent, across)
    const width = widthAt(t), row = []
    for (let j = 0; j < sides; j++) {
      const a = TAU * j / sides
      const ridge = Math.cos(9 * a + 0.70 * Math.sin(3.7 * t)) + 0.44 * Math.sin(15 * a - 0.8 * t)
      const point = offset(offset(path[i], across, width * Math.cos(a) * (1 + grain * ridge * 0.32)),
        normal, thickness * width * Math.sin(a) * (1 + grain * ridge))
      row.push(part.vertex(point, tint(color, 0.95 + 1.4 * grain * ridge +
        0.045 * Math.sin(2 * a + 2.7 * t) + 0.029 * Math.sin(6 * t))))
    }
    if (previous) {
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides
        part.quad(previous[j], previous[k], row[k], row[j])
      }
    }
    if (i === 0 || i === path.length - 1) {
      for (let j = 1; j < sides - 1; j++) {
        if (i === 0) part.tri(row[0], row[j + 1], row[j])
        else part.tri(row[0], row[j], row[j + 1])
      }
    }
    previous = row
  }
}

function uprootedBase() {
  const trunk = new Part('trunk'), stubs = new Part('root-stubs')
  const rng = seeded(73129), heel = [-0.62, -0.22, 0.34], breakPoint = [0.68, 0.28, -0.30]
  const direction = unit(sub(breakPoint, heel)), [side, upper] = frame(direction)
  const radius = t => 0.20 + 0.13 * Math.exp(-5.5 * t) + 0.018 * Math.sin(t * 5)
  const radial = a => add(scale(side, Math.cos(a)), scale(upper, Math.sin(a)))
  const section = (t, a, height = 0) => offset(mix(heel, breakPoint, t), radial(a),
    radius(t) * (1 + 0.037 * Math.sin(7 * a + 2 * t) + 0.022 * Math.sin(11 * a - t)) + height)
  const sides = 36, rings = []
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, row = []
    for (let j = 0; j < sides; j++) {
      const a = TAU * j / sides, roughEnd = i === 0 || i === 12
      const point = offset(section(t, a), direction, roughEnd ? (rng() - 0.5) * 0.047 : 0)
      row.push(trunk.vertex(point, tint(mix(brown, rgb(0x9d896a), t * 0.69),
        0.87 + 0.19 * rng() + 0.055 * Math.sin(5 * a + t))))
    }
    if (i) for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides
      trunk.quad(rings[i - 1][j], rings[i - 1][k], row[k], row[j])
    }
    rings.push(row)
  }
  // A broken palm has scattered fibres and bundles, without annual rings.
  for (const t of [0, 1]) {
    const end = t ? breakPoint : heel, edge = rings[t * 12], rim = [], inside = []
    const shade = t ? fibre : mix(brown, rgb(0x9b876d), 0.32)
    const parted = trunk.vertex(offset(end, direction, t ? -0.022 : -0.043), tint(shade, 0.89))
    for (let j = 0; j < sides; j++) {
      const idx = edge[j] * 3, point = trunk.positions.slice(idx, idx + 3)
      rim.push(trunk.vertex(point, tint(shade, 0.75 + 0.32 * rng())))
      inside.push(trunk.vertex(offset(mix(end, point, 0.40 + rng() * 0.12), direction,
        (t ? 1 : -1) * (0.028 + 0.032 * rng())), tint(shade, 0.85 + 0.25 * rng())))
    }
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides
      if (t) {
        trunk.quad(inside[j], rim[j], rim[k], inside[k])
        trunk.tri(parted, inside[j], inside[k])
      } else {
        trunk.quad(inside[k], rim[k], rim[j], inside[j])
        trunk.tri(parted, inside[k], inside[j])
      }
    }
  }
  // Flattish, overlapping remnants of old leaf bases in a spiral along the side.
  for (let i = 0; i < 61; i++) {
    const t = 0.19 + 0.74 * i / 61, a = i * goldenAngle + (rng() - 0.5) * 0.12
    const spread = 0.32 + 0.11 * rng(), base = t - 0.044 - rng() * 0.022, crown = t + 0.061 + rng() * 0.034
    const shade = mix(rgb(0x7e694f), rgb(0xae9b79), rng() * 0.77)
    const left = trunk.vertex(section(t, a - spread, 0.009), tint(shade, 0.85))
    const right = trunk.vertex(section(t, a + spread, 0.008), tint(shade, 0.96))
    const bottom = trunk.vertex(section(base, a, 0.007), tint(shade, 0.70))
    const lip = trunk.vertex(section(t + 0.022, a + 0.02, 0.019 + 0.013 * rng()), tint(shade, 1.07))
    const top = trunk.vertex(section(crown, a + 0.08, 0.005), shade)
    trunk.tri(bottom, right, lip)
    trunk.tri(bottom, lip, left)
    trunk.tri(left, lip, top)
    trunk.tri(lip, right, top)
  }
  for (let i = 0; i < 53; i++) {
    const a = i * goldenAngle + rng() * 0.12, t = 0.125 * rng()
    const outward = radial(a)
    const root = i < 34 ? section(t, a, -0.012) :
      offset(offset(heel, outward, radius(0) * 0.78 * Math.sqrt(rng())), direction, -0.043)
    const run = i < 34 ? 0.024 + rng() * 0.092 : 0.013 + rng() * 0.026
    const end = add(offset(root, outward, run), scale(direction, -0.031 - rng() * 0.079))
    const middle = offset(mix(root, end, 0.48), outward, 0.014)
    const width = 0.009 + rng() * 0.009
    taper(stubs, [root, middle, end], width, width * 0.60, tint(fibre, 0.60 + 0.35 * rng()), 5, 2, 0.045)
  }
  for (let i = 0; i < 24; i++) {
    const a = i * goldenAngle, end = offset(breakPoint, radial(a), radius(1) * Math.sqrt(rng()))
    const length = 0.028 + 0.07 * rng()
    taper(trunk, [offset(end, direction, -0.014), end, offset(end, direction, length)],
      0.007 + 0.005 * rng(), 0.0012, tint(fibre, 0.77 + rng() * 0.31), 4, 1)
  }
  return [trunk.finish(), stubs.finish()]
}

function closedSpathe() {
  const sheath = new Part('spathe'), support = new Part('peduncle')
  const start = [-0.16, -0.63, 0]
  stalkSurface(support, curve([[-0.22, -0.87, -0.01], [-0.20, -0.75, -0.006], start, [-0.13, -0.49, 0]], 4),
    t => 0.061 - 0.009 * t, 0.69, rgb(0xb09f69))
  const shape = (h, a) => {
    const t = (h + 1) / 2
    const waist = Math.sin(Math.PI * t) ** 0.69 * (1.21 - 0.55 * t)
    const grain = 1 + 0.024 * Math.cos(14 * a + 0.70 * t) + 0.018 * Math.sin(5 * a - t)
    return [
      start[0] + 0.27 * t + 0.061 * Math.sin(Math.PI * t) + 0.245 * waist * grain * Math.cos(a),
      start[1] + 1.53 * t,
      -0.030 * t + 0.155 * waist * grain * Math.sin(a),
    ]
  }
  const shade = (h, a) => tint(mix(rgb(0x9a895e), rgb(0x8e905d), 0.54 + 0.32 * h),
    0.96 + 0.080 * Math.cos(14 * a + 0.73 * h) + 0.036 * Math.sin(5 * a + 3 * h))
  outerSurface(sheath, shape, shade, 46, 23)
  // The future longitudinal opening is one suture on a single closed bract.
  const seam = samples(24, t => {
    const h = -0.92 + 1.89 * t, point = shape(h, 1.31 + 0.17 * t)
    return [point[0], point[1], point[2] + 0.002]
  })
  tube(sheath, seam, samples(seam.length, t => 0.0015 + 0.0045 * Math.sin(Math.PI * t)),
    rgb(0x756947), 5)
  return [support.finish(), sheath.finish()]
}

const freshAxis = [
  [-0.79, 0.48, -0.10], [-0.55, 0.66, -0.07], [-0.24, 0.70, -0.02],
  [0.021, 0.61, 0.016], [0.16, 0.42, 0.027], [0.20, 0.15, 0.036],
]
const dryAxis = [
  [-0.88, 0.31, -0.07], [-0.62, 0.46, -0.04], [-0.27, 0.52, 0],
  [0.060, 0.49, 0.025], [0.35, 0.35, 0.035], [0.60, 0.10, 0.05],
  [0.72, -0.20, 0.065], [0.70, -0.48, 0.07], [0.62, -0.69, 0.078],
]

function fruitStalk(old, withFruit) {
  const stalk = new Part('peduncle'), strands = new Part('rachillae'), fruit = new Part('fruits')
  const path = curve(old ? dryAxis : freshAxis, 5)
  stalkSurface(stalk, path, t => old ? 0.046 * (1 - 0.86 * t) : 0.067 * (1 - 0.64 * t),
    old ? 0.44 : 0.60, old ? rgb(0xae8d62) : rgb(0xb49a59), old ? 0.13 : 0.075)
  const rng = seeded(38519)
  const strandCount = 17
  for (let i = 0; i < strandCount; i++) {
    const angle = i * goldenAngle, spread = [Math.cos(angle), 0, Math.sin(angle)]
    const along = 0.72 + 0.27 * i / (strandCount - 1)
    const base = path[Math.round(along * (path.length - 1))]
    if (!withFruit) {
      // Short rachilla attachment scars distinguish the stripped supporting
      // axis from the entire fruit-bearing cluster. There are no hidden dates.
      if (i % 2 === 0) continue
      const end = add(offset(base, spread, old ? 0.021 : 0.033), [0.007, old ? -0.014 : -0.021, 0])
      taper(stalk, [base, mix(base, end, 0.56), end], old ? 0.009 : 0.012, old ? 0.005 : 0.008,
        old ? rgb(0x876c4b) : rgb(0xb59c5d), 5, 1)
      continue
    }
    const reach = 0.29 + 0.23 * rng(), length = 0.72 + 0.36 * rng()
    const line = t => [
      base[0] + spread[0] * reach * (0.68 * Math.sin(Math.PI * t * 0.83) + 0.31 * t) - 0.065 * t * t,
      base[1] - length * t + 0.075 * Math.sin(Math.PI * t),
      base[2] + spread[2] * reach * 0.80 * Math.sin(Math.PI * t * 0.82),
    ]
    tube(strands, samples(13, line), samples(13, t => 0.010 - 0.0068 * t), rgb(0xad8d49), 5)
    const count = 6 + (i % 4)
    for (let j = 0; j < count; j++) {
      const t = 0.13 + (j + 0.25 + 0.17 * rng()) * 0.84 / count
      const bearing = angle + j * 2.42, lateral = [Math.cos(bearing), 0, Math.sin(bearing)]
      const size = 0.052 + rng() * 0.017
      const center = add(offset(line(t), lateral, size * 0.67), [0, -size * 0.69, 0])
      const axis = unit([-lateral[0] * 0.39, 1, -lateral[2] * 0.39]), [x, z] = frame(axis)
      const tone = mix(rgb(0xbe792e), rgb(0xe7b948), 0.16 + 0.77 * rng())
      ellipsoid(fruit, center, [size * 0.68, size * 1.02, size * 0.62], tone, 10, 6,
        [x, axis, scale(z, -1)])
    }
  }
  return withFruit ? [stalk.finish(), strands.finish(), fruit.finish()] : [stalk.finish()]
}

const fruitAxis = unit([0.85, 0.43, 0.25])
const fruitAcross = unit(cross(fruitAxis, FRONT))
const fruitDepth = cross(fruitAcross, fruitAxis)
function fruitPoint(x, y, z) {
  return add(scale(fruitAcross, x), add(scale(fruitAxis, y), scale(fruitDepth, z)))
}
function ripeningDate(phase) {
  const skin = new Part('skin'), cap = new Part('calyx')
  const ripe = phase === 'tamr', turning = phase === 'rutab'
  const soft = (h, a) => {
    if (ripe) return 1
    if (!turning) return 0
    const edge = -0.085 + 0.082 * Math.sin(3 * a + 0.48) + 0.048 * Math.cos(5 * a)
    const t = Math.max(0, Math.min(1, (edge - h) / 0.20 + 0.5))
    return t * t * (3 - 2 * t)
  }
  const crease = (h, a) => {
    const bend = 1.43 * Math.sin(4.1 * h + 2 * a) + 0.81 * Math.cos(6.5 * h - a)
    const interrupted = 0.54 + 0.45 * Math.sin(3 * a + 4.15 * h)
    return interrupted * ((1 + Math.cos(14 * a + 3.2 * h + bend)) / 2) ** 5 +
      (0.61 - 0.26 * interrupted) * ((1 + Math.cos(9 * a - 5.1 * h + 0.64 * bend)) / 2) ** 6
  }
  const shape = (h, a, outer = 1) => {
    const rad = (1 - h * h) ** 0.40
    const stage = soft(h, a), folds = crease(h, a)
    const girth = (1 + 0.085 * h - 0.045 * h * h) * rad *
      (1 - stage * (ripe ? 0.13 : 0.047) - stage * folds * (ripe ? 0.083 : 0.025))
    return fruitPoint(0.022 * h + outer * 0.443 * girth * Math.cos(a),
      h * (ripe ? 0.77 : 0.81), outer * 0.387 * girth * Math.sin(a))
  }
  const colorAt = (h, a) => {
    const mottling = 0.46 + 0.21 * Math.sin(3 * a + 2.8 * h) + 0.13 * Math.cos(5 * a - 2 * h)
    const yellow = mix(rgb(0xe7a936), rgb(0xf5d169), mottling)
    const amber = ripe ? mix(rgb(0x743f28), rgb(0xaf7146), mottling) :
      mix(rgb(0xa05c31), rgb(0xc5854d), mottling)
    const stage = soft(h, a)
    return tint(mix(yellow, amber, stage), 1.0 - stage * crease(h, a) * (ripe ? 0.17 : 0.067))
  }
  outerSurface(skin, shape, colorAt, 76, 35)
  // The same three-lobed calyx and attachment scar identify the proximal end
  // throughout. The first softened area is at the opposite, distal pole.
  const height = ripe ? 0.77 : 0.81
  const center = cap.vertex(fruitPoint(0.022, height + 0.019, 0), rgb(0x8c724e))
  const rings = []
  for (let j = 0; j < 42; j++) {
    const a = TAU * j / 42
    const lobe = ((1 + Math.cos(3 * a + 0.45)) / 2) ** 0.85
    const capPoint = (h, rise) => offset(shape(h, a, 1.047), fruitAxis, rise)
    rings.push([
      cap.vertex(capPoint(0.995, 0.018), tint(fibre, 0.76)),
      cap.vertex(capPoint(0.978 - 0.013 * lobe, 0.015), tint(straw, 0.96 + 0.05 * Math.cos(9 * a))),
      cap.vertex(capPoint(0.977 - 0.049 * lobe, 0.009), tint(straw, 0.84 + 0.085 * lobe)),
    ])
  }
  for (let j = 0; j < rings.length; j++) {
    const next = rings[(j + 1) % rings.length], current = rings[j]
    cap.tri(center, next[0], current[0])
    cap.quad(current[0], next[0], next[1], current[1])
    cap.quad(current[1], next[1], next[2], current[2])
  }
  return [skin.finish(), cap.finish()]
}

const witnesses = {
  base: { uprooted: uprootedBase },
  spathe: { closed: closedSpathe, open: () => buildPalmScene('inflorescence') },
  bunch: { whole: () => fruitStalk(false, true) },
  stalk: { fresh: () => fruitStalk(false, false), old: () => fruitStalk(true, false) },
  ripeness: { bisr: () => ripeningDate('bisr'), rutab: () => ripeningDate('rutab'), tamr: () => ripeningDate('tamr') },
}
export function buildPalmWitness(kind, phase) {
  if (!Object.hasOwn(witnesses, kind) || !Object.hasOwn(witnesses[kind], phase)) return []
  return witnesses[kind][phase]()
}
