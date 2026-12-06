// Phoenix dactylifera seed and membranous endocarp. All fixed views use the
// same seed outline; a longitudinal section exposes the embryo and endosperm.
import { TAU, UP, Part, mix, scale, cross, unit, offset, rgb, tint,
  tube, curve, blade, ellipsoid, outerSurface, sectionLayer } from './sidr-shapes.js'

const whole = [0, TAU]
const grooveAngle = 2.10
const dorsalAngle = grooveAngle + Math.PI
// A longitudinal slice including the channel at one margin and the dorsal
// germination pore at the opposite margin. Kept sectors face away from +Z.
const seedCut = [grooveAngle - 0.36, dorsalAngle - 0.065]

export function seedProfile(h, a) {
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

export function drawKernel(g, coat, split, separateGroove = false) {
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
  if (separateGroove) drawGroove(g.groove)
}

function drawGroove(groove) {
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
      row.push(groove.vertex(q, tint(kernelShade(h, angle), 0.95)))
    }
    if (previous) for (let k = 0; k < row.length - 1; k++)
      groove.quad(previous[k], row[k], row[k + 1], previous[k + 1])
    previous = row
  }
}

const pitHeight = .022
const normalAt = angle => [Math.cos(angle), 0, Math.sin(angle)]
const tangentAt = angle => [-Math.sin(angle), 0, Math.cos(angle)]
const relativeAngle = (a, center) => Math.atan2(Math.sin(a - center), Math.cos(a - center))

function pitRadius(h, a) {
  return Math.hypot((h - pitHeight) / .069, relativeAngle(a, dorsalAngle) / .203)
}

function pitSurface(h, a, depth) {
  const p = seedProfile(h, a), r = pitRadius(h, a)
  const depression = Math.exp(-2.6 * r * r)
  const rim = Math.exp(-(((r - .84) / .21) ** 2))
  return offset(p, normalAt(a), .0019 * rim - depth * depression)
}

function exteriorCoat(part, indented, opened = false) {
  const shape = (h, a) => indented ? pitSurface(h, a + dorsalAngle, .024) : seedProfile(h, a + grooveAngle)
  const color = (h, phase) => {
    const a = phase + (indented ? dorsalAngle : grooveAngle)
    const drift = 1.4 * Math.sin(5*h + a)
    const grain = .037 * Math.sin(22*a + 6*h + drift) + .025 * Math.cos(47*a - 11*h)
    const speckle = .044 * Math.cos(38*h + 4*a) * Math.sin(29*a - 21*h + drift)
    return tint(kernelShade(h, a), 1 + grain + speckle)
  }
  // Meridian zero runs through the pore; its bowl is supported by real
  // recessed vertices, including on devices with simple depth buffers.
  outerSurface(part, shape, color, 80, indented ? 58 : 44)
  if (opened) {
    // Open only the small germination pore in the testa, under its rim.
    // The opposite longitudinal groove stays intact.
    const p = part.positions, faces = []
    for (let i = 0; i < part.indices.length; i += 3) {
      const a = part.indices[i]*3, b = part.indices[i+1]*3, c = part.indices[i+2]*3
      const x = (p[a]+p[b]+p[c])/3, y = (p[a+1]+p[b+1]+p[c+1])/3, z = (p[a+2]+p[b+2]+p[c+2])/3
      const h = (y+.012)/.587
      const angle = Math.atan2(z/.165,(x-.010*h)/.205)
      if (pitRadius(h,angle) >= .56) faces.push(a/3,b/3,c/3)
    }
    part.indices = faces
  }
}

function dorsalPit(part, opened) {
  const segments = 40
  const sample = (r, phi) => {
    const irregular = 1 + .045*Math.cos(3*phi + .34) + .025*Math.sin(5*phi)
    const h = pitHeight + .069*r*Math.sin(phi)*irregular
    const a = dorsalAngle + .203*r*Math.cos(phi)*irregular
    const relief = .010 * Math.exp(-2*r*r)
    const p = offset(pitSurface(h, a, .009), normalAt(a), .0008 - (opened ? relief : 0))
    const center = opened ? rgb(0x513923) : rgb(0x725235)
    const rim = mix(center, kernelShade(h, a), Math.min(1, r ** .85))
    return part.vertex(p, tint(rim, 1 + .10*Math.exp(-(((r-.76)/.14) ** 2)) -
      (opened ? .34 : .17)*Math.exp(-(((r-.56)/.15) ** 2)) + .022*Math.sin(7*phi)*r))
  }
  // The protruding cotyledon takes the small central aperture. The remaining
  // brown rim stays visible and independently selectable around its base.
  const center = opened ? -1 : sample(0, 0)
  let previous
  for (let j = 0; j < 7; j++) {
    const min = opened ? .41 : .115
    const r = min + ((opened ? 1.10 : 1)-min)*j/6
    const row = Array.from({ length: segments }, (_, i) => sample(r, TAU*i/segments))
    for (let i=0; i<segments; i++) {
      const next = (i+1)%segments
      if (previous) part.quad(previous[i], previous[next], row[next], row[i])
      else if (!opened) part.tri(center, row[next], row[i])
    }
    previous = row
  }
}

function ventralThread(part) {
  const along = normalAt(grooveAngle), across = tangentAt(grooveAngle)
  let previous
  for (let j = 0; j <= 40; j++) {
    const t = j/40, h = -.86 + 1.63*t
    const a = grooveAngle + .051*Math.sin(3.2*h) + .018*Math.sin(8*t)
    const peel = Math.max(0, (t-.65)/.35) ** 1.6
    const centre = offset(offset(seedProfile(h,a), along, .0048 + .059*peel), across,
      .006*Math.sin(4*t) - .074*peel)
    centre[1] += .027*peel
    const width = .0024 + .0063*Math.sin(Math.PI*t)**.43
    const row = []
    for (let i = 0; i < 8; i++) {
      const phi = TAU*i/8
      const lateral = width*Math.cos(phi)
      const relief = width*.52*Math.sin(phi) + lateral*.26*Math.sin(10*t)
      const p = offset(offset(centre, across, lateral), along, relief)
      row.push(part.vertex(p, tint(rgb(0xd7b679), .95 + .07*Math.cos(phi-.7) + .053*Math.sin(15*t))))
    }
    if (previous) for (let i=0; i<8; i++) part.quad(previous[i], row[i], row[(i+1)%8], previous[(i+1)%8])
    previous = row
  }
}

// Xiao et al., The Plant Cell 31 (2019), Figure 1A–F. The first external
// structure is the cotyledonary petiole. It emerges locally on the dorsal
// side while the seed body remains intact.
function germinatingPetiole(part) {
  const radial = normalAt(dorsalAngle), side = tangentAt(dorsalAngle)
  const at = (distance, drop, lean) => {
    const p = offset(offset(seedProfile(pitHeight, dorsalAngle), radial, distance), side, lean)
    p[1] -= drop
    return p
  }
  const path = curve([at(-.015,0,0), at(.049,.004,.003), at(.105,.026,.009),
    at(.152,.082,.015), at(.177,.141,.020), at(.178,.184,.019)], 4)
  const radii = path.map((_, i) => {
    const t = i/(path.length-1)
    return (.019 + .004*Math.sin(Math.PI*t)) * Math.sqrt(Math.min(1,(1-t)*8 + .04))
  })
  tube(part, path, radii, rgb(0xebe0c4), 13, .024)
}

function faceSeed(groups, viewAngle, roll) {
  const p = seedProfile(pitHeight, viewAngle), facing = Math.atan2(p[0], p[2])
  const cy = Math.cos(facing), sy = Math.sin(facing), cr = Math.cos(roll), sr = Math.sin(roll)
  for (const organ of Object.values(groups)) {
    const vertices = organ.positions
    for (let i=0; i<vertices.length; i+=3) {
      const x = vertices[i], y = vertices[i+1], z = vertices[i+2]
      const horizontal = cy*x - sy*z
      vertices[i] = cr*horizontal - sr*y
      vertices[i+1] = sr*horizontal + cr*y
      vertices[i+2] = sy*x + cy*z
    }
  }
  return groups
}

export function exteriorPalmSeed(view) {
  const coat = new Part('seed-coat')
  const g = { 'seed-coat': coat }
  if (view === 'ventral') {
    exteriorCoat(coat, false)
    drawGroove(g.groove = new Part('groove'))
    ventralThread(g['date-thread'] = new Part('date-thread'))
    return faceSeed(g, grooveAngle, -.16)
  }
  if (view !== 'dorsal' && view !== 'germination') throw new RangeError('Unknown date seed view: '+view)
  const opened = view === 'germination'
  exteriorCoat(coat, true, opened)
  dorsalPit(g['dorsal-pit'] = new Part('dorsal-pit'), opened)
  if (opened) germinatingPetiole(g['cotyledonary-petiole'] = new Part('cotyledonary-petiole'))
  return faceSeed(g, dorsalAngle + (opened ? .77 : .09), opened ? -.32 : -.16)
}

export function palmMembraneStudy() {
  const coat = new Part('date-seed'), membrane = new Part('membrane')
  exteriorCoat(coat, false)
  const across = tangentAt(grooveAngle), outward = normalAt(grooveAngle)
  const point = (t,u) => {
    const h = -.91 + 1.82*t
    const width = Math.sin(Math.PI*t)**.68
    const release = Math.max(0, (u-.27)/.73)
    const a = grooveAngle + .63 + .83*Math.min(1, u/.32) + .055*Math.sin(7*t)
    const p = offset(seedProfile(h,a), normalAt(a), .002)
    const tornEdge = 1 + .055*release*(Math.sin(29*t)+.5*Math.cos(51*t))
    const reach = release*(.012 + .23*width)*tornEdge
    const fold = Math.sin(Math.PI*release)*.084*width +
      release*.025*width*Math.sin(15*t+6*u)
    p[1] += release*(.077*(t-.32) + .043*Math.sin(5*t) + .012*Math.cos(26*t))
    return offset(offset(p, across, reach), outward, fold)
  }
  const rows = Array.from({length:41}, (_, i) => (i+1)/42)
  const cols = Array.from({length:21}, (_, i) => i/20)
  blade(membrane, point, rows, cols, (t,u) => {
    const creases = .042*Math.sin(29*t+5*u + Math.sin(8*t)) + .026*Math.cos(15*u-11*t)
    return tint(mix(rgb(0xcdb78e),rgb(0xeee2c6), .26 + .67*u), 1 + creases)
  })
  return faceSeed({ 'date-seed':coat, membrane }, grooveAngle, -.14)
}
