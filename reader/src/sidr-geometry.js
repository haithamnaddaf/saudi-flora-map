// Educational Ziziphus spina-christi geometry. The four Siwar images inform the
// habit, shoots, leaves and axillary flowers. Exposed internal organs are diagrams.
import {
  TAU, UP, FRONT, Part, add, sub, scale, dot, cross, unit, offset, mix, horizontal,
  rgb, tint, seeded, frame, tube, taper, curve, ellipsoid, blade, shell, sectionLayer, outerSurface
} from './sidr-shapes.js'

const GOLDEN = Math.PI * (3 - Math.sqrt(5))
const TWIG = rgb(0x9c865c), ROOT = rgb(0x99724d)
const NEW_GREEN = rgb(0x98a951), VEIN = rgb(0xb2be70)
const IVORY = rgb(0xefdf9c), POLLEN = rgb(0xd4a744), THORN = rgb(0xb49771)
const lin = (n) => Array.from({length:n}, (_,i)=>i/(n-1))

function groups(names) {
  return Object.fromEntries(names.split(' ').map(id=>[id,new Part(id)]))
}

// The lower canopy in Siwar photo 3 admits light; individually folded leaves
// grow on alternating nodes on fine, angled shoots. No opaque crown volumes.
function smallLeaf(part, base, tip, width, facing, color) {
  const direction=sub(tip,base), axis=unit(direction)
  const side=unit(cross(Math.abs(dot(axis,facing))>.97?FRONT:facing,axis))
  const face=unit(cross(axis,side))

  const at=(t,u)=>add(mix(base,tip,t),add(scale(side,width*u*Math.sin(Math.PI*t)**.73*(1.14-.28*t)),
    scale(face,width*(.36-.24*Math.abs(u))*Math.sin(t*Math.PI))))
  blade(part,at,[.22,.49,.76],[-1,0,1],(t,u)=>tint(color,1.06-.12*Math.abs(u)+.04*t))
}

// Main axes, bark fissures and sprays are modelled independently so that the
// crown still has depth when rotated. Leaves occupy alternating nodes on twigs.
function tree() {
  const g = groups('roots trunk branches leaves thorns flowers fruits')
  const rng = seeded(825201)
  const soil = [0, -0.8, 0]
  const bark = rgb(0x776d59),
    furrow = rgb(0x4c4940)
  const oldTwig = rgb(0x918571),
    newTwig = rgb(0xa89064)
  g.leaves.uv = []

  function oldLimb(part, landmarks, base, tip, color, texture = false) {
    const path = curve(landmarks, texture ? 5 : 3)
    const widths = lin(path.length).map((t) => tip + (base - tip) * (1 - t) ** 0.87)
    tube(part, path, widths, color, texture ? 25 : 12, texture ? 0.041 : 0.025)
    if (!texture) return
    // The long discontinuous furrows follow the local grain, including at forks.
    const direction = unit(sub(landmarks[landmarks.length - 1], landmarks[0]))
    const [side, across] = frame(direction)
    for (let k = 0; k < 13; k++) {
      const a = (k * TAU) / 13 + rng() * 0.12
      const start = rng() * 0.48,
        end = Math.min(0.98, start + 0.18 + rng() * 0.49)
      const line = lin(8).map((t) => {
        const f = start + (end - start) * t,
          u = f * (path.length - 1),
          i = Math.floor(u)
        const center = mix(path[i], path[i + 1], u - i)
        const radius = widths[i] + (widths[i + 1] - widths[i]) * (u - i)
        const turn = a + 0.25 * f + 0.095 * Math.sin(f * 8 + k)
        return offset(center, add(scale(side, Math.cos(turn)), scale(across, Math.sin(turn))), 0.99 * radius)
      })
      const r = base * (0.04 + 0.018 * rng())
      tube(
        part,
        line,
        lin(line.length).map((t) => r * (0.13 + 0.87 * Math.sin(t * Math.PI) ** 0.48)),
        k % 5 ? furrow : rgb(0x938878),
        4,
      )
    }
  }

  const bole = [
    soil,
    [-0.018, -0.65, 0.014],
    [-0.024, -0.49, 0.023],
    [-0.057, -0.31, 0.036],
    [-0.065, -0.14, 0.008],
    [-0.008, 0.005, -0.033],
    [0.11, 0.19, -0.078],
  ]
  oldLimb(g.trunk, bole, 0.13, 0.051, bark, true)
  for (let i = 0; i < 6; i++) {
    const a = i * GOLDEN + 0.23,
      foot = horizontal(a),
      r = 0.13 + 0.036 * rng()
    const start = offset([-0.02, -0.56, 0.019], foot, 0.054)
    const end = offset(soil, foot, r)
    end[1] = soil[1] + 0.003
    taper(
      g.trunk,
      [start, offset(mix(start, end, 0.62), UP, -0.019), end],
      0.043 + 0.014 * rng(),
      0.018,
      tint(bark, 0.84 + 0.15 * rng()),
      8,
      3,
      0.06,
    )
  }
  taper(
    g.roots,
    [soil, [-0.022, -0.97, 0.015], [0.021, -1.14, -0.045], [0.018, -1.31, -0.027], [0.066, -1.43, -0.056]],
    0.088,
    0.0038,
    ROOT,
    11,
    3,
    0.04,
  )
  for (let i = 0; i < 8; i++) {
    const a = i * GOLDEN + 0.18,
      start = offset(soil, horizontal(a), 0.053)
    const path = [
      start,
      offset([0, -0.88, 0], horizontal(a + 0.16), 0.16),
      offset([0, -0.97, 0], horizontal(a + 0.26), 0.34),
      offset([0, -1.06 - rng() * 0.12, 0], horizontal(a + 0.12), 0.53),
    ]
    taper(g.roots, path, 0.048, 0.0035, tint(ROOT, 0.81 + 0.25 * rng()), 7, 2, 0.036)
    for (let j = 1; j < 3; j++) {
      const end = offset(path[j], horizontal(a + (j === 1 ? 0.65 : -0.48)), 0.17)
      end[1] -= 0.09 + rng() * 0.12
      taper(
        g.roots,
        [path[j], offset(mix(path[j], end, 0.4), horizontal(a), 0.03), end],
        0.014,
        0.0016,
        ROOT,
        5,
        2,
      )
    }
  }

  // Irregular leaders break at different heights. Some rise through the crown,
  // others reach horizontally then bow under the weight of their outer sprays.
  const axes = [
    [
      3,
      [-0.22, -0.17, 0.09],
      [-0.39, -0.015, 0.18],
      [-0.6, 0.025, 0.26],
      [-0.77, 0.15, 0.36],
      [-0.94, 0.24, 0.38],
    ],
    [
      4,
      [-0.2, 0.02, -0.08],
      [-0.29, 0.27, -0.13],
      [-0.42, 0.47, -0.09],
      [-0.54, 0.71, -0.18],
      [-0.6, 0.82, -0.22],
    ],
    [5, [0.025, 0.17, 0.09], [0.24, 0.33, 0.21], [0.43, 0.35, 0.35], [0.63, 0.47, 0.42], [0.77, 0.48, 0.51]],
    [
      5,
      [0.13, 0.14, -0.14],
      [0.3, 0.29, -0.33],
      [0.6, 0.39, -0.46],
      [0.75, 0.49, -0.52],
      [0.93, 0.53, -0.51],
    ],
    [
      4,
      [-0.06, 0.07, -0.23],
      [-0.16, 0.24, -0.5],
      [-0.22, 0.36, -0.63],
      [-0.29, 0.56, -0.82],
      [-0.37, 0.57, -0.92],
    ],
    [3, [0.07, -0.21, 0.12], [0.19, -0.12, 0.33], [0.25, 0.04, 0.56], [0.35, 0.12, 0.7], [0.44, 0.23, 0.74]],
    [
      5,
      [0.07, 0.13, -0.04],
      [0.09, 0.31, 0.035],
      [0.17, 0.53, 0.01],
      [0.14, 0.74, -0.08],
      [0.19, 0.9, -0.07],
    ],
    [
      4,
      [-0.12, 0.01, 0.04],
      [-0.25, 0.17, 0.29],
      [-0.32, 0.3, 0.49],
      [-0.43, 0.49, 0.57],
      [-0.52, 0.58, 0.66],
    ],
    [
      4,
      [0.13, -0.02, -0.025],
      [0.34, 0.19, 0.01],
      [0.65, 0.24, 0.07],
      [0.85, 0.11, 0.12],
      [1.04, -0.07, 0.2],
    ],
    [
      3,
      [-0.15, -0.16, -0.08],
      [-0.41, 0.06, -0.17],
      [-0.61, 0.1, -0.22],
      [-0.8, -0.006, -0.27],
      [-0.98, -0.15, -0.21],
    ],
    [
      5,
      [-0.071, 0.23, 0.068],
      [-0.12, 0.42, 0.097],
      [-0.11, 0.59, 0.14],
      [-0.071, 0.77, 0.2],
      [-0.12, 0.84, 0.29],
    ],
  ]

  function leafSprig(start, end, azimuth, light, ordinal) {
    const knee = offset(mix(start, end, 0.47), horizontal(azimuth + 0.95), 0.017 + 0.014 * rng())
    knee[1] += 0.014 + 0.018 * rng()
    tube(
      g.branches,
      [start, knee, end],
      [0.0047, 0.003, 0.00065],
      tint(newTwig, 0.82 + 0.24 * rng()),
      3,
      0,
      false,
    )
    function spray(axisBase, axisTip, crosswise, width, brightness, tile) {
      const direction = unit(sub(axisTip, axisBase))
      const side = unit(sub(crosswise, scale(direction, dot(crosswise, direction))))
      const face = unit(cross(direction, side)),
        bend = (rng() - 0.5) * 0.45
      const mirror = ordinal % 3 !== 1
      const du = (tile % 2) * 0.5,
        dv = Math.floor(tile / 2) * 0.5
      let previous
      for (let j = 0; j <= 3; j++) {
        const t = j / 3,
          row = []
        const spine = offset(mix(axisBase, axisTip, t), face, width * bend * Math.sin(Math.PI * t))
        for (let k = 0; k < 3; k++) {
          const v = k - 1
          const p = offset(offset(spine, side, width * v), face, width * 0.23 * v * v * Math.sin(Math.PI * t))
          const sun = brightness * (0.92 + 0.1 * t - 0.07 * Math.abs(v))
          row.push(g.leaves.vertex(p, tint([0.93, 0.96, 0.88], sun)))
          g.leaves.uv.push(du + 0.016 + 0.468 * (mirror ? 1 - k / 2 : k / 2), dv + 0.015 + 0.47 * t)
        }
        if (previous)
          for (let k = 0; k < 2; k++) g.leaves.quad(previous[k], row[k], row[k + 1], previous[k + 1])
        previous = row
      }
    }
    const along = sub(end, start),
      len = Math.hypot(...along)
    const sideways = horizontal(azimuth + Math.PI * 0.5)
    const crosswise = unit(
      add(scale(sideways, (ordinal % 2 ? -1 : 1) * (0.4 + rng() * 0.7)), scale(UP, 0.28 + 0.98 * rng())),
    )
    const extended = offset(end, unit(along), 0.03 + 0.025 * rng())
    const distance = Math.hypot(start[0], start[2])
    const height = Math.min(1, Math.max(0, (start[1] + 0.18) / 1.12)),
      outside = Math.min(1, distance / 1.11)
    const sun = Math.max(0, Math.min(1, 0.54 + start[0] * 0.36 - 0.37 * start[2]))
    const patch =
      0.102 * Math.sin(5.6 * start[0] - 3.1 * start[2] + 2.6 * start[1]) +
      0.049 * Math.cos(7.4 * start[2] + start[1])
    const strength = 0.43 + 0.32 * height + 0.22 * outside + 0.12 * sun + 0.12 * light + patch + 0.085 * rng()
    // Beneath the crown the principal forks are visible through a natural gap.
    const under = distance < 0.72 && start[1] < 0.27 - 0.18 * Math.max(0, distance - 0.3)
    const front =
      start[2] > 0.16 && Math.abs(start[0] + 0.06) < 0.35 && start[1] < 0.18 + 0.055 * Math.cos(12 * start[0])
    const sparse = (under || front) && ordinal % 5 !== 0
    if (!sparse) spray(start, extended, crosswise, Math.max(0.076, len * 0.52), strength, ordinal % 4)
    if (!sparse && ordinal % 3 === 0) {
      const mid = mix(start, end, 0.22),
        a = azimuth + (ordinal % 2 ? -1 : 1) * (0.65 + rng() * 0.52)
      const ang = horizontal(a),
        extra = offset(mid, ang, 0.15 + 0.11 * rng())
      extra[1] += 0.048 - rng() * 0.108
      spray(
        mid,
        extra,
        unit(add(horizontal(a + 1.6), scale(UP, 0.31))),
        0.096 + 0.025 * rng(),
        strength * 0.96,
        (ordinal + 1) % 4,
      )
    }
    if (ordinal % 12 === 2) {
      const node = mix(start, knee, 0.55),
        outward = horizontal(azimuth + 0.79)
      const tip = offset(node, outward, 0.058)
      tip[1] += 0.023
      const shoulder = offset(node, horizontal(azimuth - 0.9), 0.029),
        hook = offset(shoulder, UP, -0.023)
      taper(g.thorns, [node, mix(node, tip, 0.54), tip], 0.0062, 0.0005, THORN, 4, 1)
      taper(g.thorns, [node, shoulder, hook], 0.0054, 0.0005, THORN, 4, 1)
    }
    if (ordinal % 31 === 1) {
      for (let j = 0; j < 2 + (ordinal % 3); j++) {
        const node = mix(start, knee, 0.17 + j * 0.22),
          fruit = offset(node, horizontal(azimuth + j * 2), 0.018)
        fruit[1] -= 0.031 + 0.012 * rng()
        tube(g.fruits, [node, fruit], [0.0028, 0.0021], newTwig, 4)
        const size = 0.018 + 0.007 * rng()
        ellipsoid(
          g.fruits,
          fruit,
          [size, size * 0.97, size * 0.92],
          mix(rgb(0xaea554), rgb(0xbb693c), rng()),
          6,
          3,
        )
      }
    } else if (ordinal % 27 === 7) {
      for (let j = 0; j < 4; j++) {
        const pp = offset(knee, horizontal(j * GOLDEN), 0.012 + 0.01 * rng())
        pp[1] += 0.012
        tube(g.flowers, [knee, pp], [0.0025, 0.0013], NEW_GREEN, 3)
        const center = g.flowers.vertex(pp, IVORY),
          rim = []
        for (let k = 0; k < 10; k++) {
          const q = offset(pp, horizontal((k * TAU) / 10), k % 2 ? 0.006 : 0.012)
          q[1] += 0.003
          rim.push(g.flowers.vertex(q, k % 2 ? IVORY : NEW_GREEN))
        }
        for (let k = 0; k < 10; k++) g.flowers.tri(center, rim[k], rim[(k + 1) % 10])
      }
    }
  }
  let sprigCount = 0
  for (const [i, [startIndex, ...landmarks]] of axes.entries()) {
    const main = [bole[startIndex], ...landmarks]
    oldLimb(
      g.branches,
      main,
      0.056 + (i === 0 || i === 6 ? 0.012 : 0),
      0.005,
      tint(bark, 0.91 + 0.13 * rng()),
      i < 4,
    )
    const mainPath = curve(main, 3)
    for (let j = 0; j < 8; j++) {
      const t = 0.23 + j * 0.101 + (rng() - 0.5) * 0.043,
        at = t * (mainPath.length - 1),
        ix = Math.floor(at)
      const node = mix(mainPath[ix], mainPath[ix + 1], at - ix)
      const direction = unit(sub(mainPath[ix + 1], mainPath[ix]))
      const az = Math.atan2(direction[2], direction[0]) + (j % 2 ? 1 : -1) * (0.4 + 1.13 * rng())
      const reach = (0.22 + 0.13 * rng()) * (0.95 + 0.15 * Math.sin(t * Math.PI))
      const tip = offset(node, horizontal(az), reach)
      tip[1] += (j % 4 === 0 ? -0.16 : 0.045) + rng() * 0.31
      const knee = offset(mix(node, tip, 0.58), horizontal(az + 0.95), 0.04 * (rng() - 0.22))
      knee[1] += 0.035 + rng() * 0.067
      taper(g.branches, [node, knee, tip], 0.015 + (1 - t) * 0.007, 0.0033, oldTwig, 5, 2, 0.025)
      const twigPath = curve([node, knee, tip], 3)
      for (let k = 0; k < 6; k++) {
        const base = mix(twigPath[k], twigPath[k + 1], 0.43)
        const sprayA = az + (k % 2 ? 1 : -1) * (0.47 + 0.76 * rng()),
          span = 0.16 + rng() * 0.13
        const end = offset(base, horizontal(sprayA), span)
        end[1] += (k % 3 === 0 ? 0.11 : -0.03) + (rng() - 0.46) * 0.24
        const radius = Math.hypot(base[0], base[2])
        const light = 0.19 + 0.29 * (base[1] + 0.3) + 0.33 * Math.min(1, radius)
        leafSprig(base, end, sprayA, light, sprigCount++)
        if (k % 2 === 0) {
          const fork = mix(base, end, 0.43),
            sproutA = sprayA + (k === 2 ? -0.92 : 0.95)
          const smaller = offset(fork, horizontal(sproutA), 0.085 + 0.072 * rng())
          smaller[1] += 0.08 - rng() * 0.17
          leafSprig(fork, smaller, sproutA, light - 0.07, sprigCount++)
        }
      }
    }
  }
  // Outer shoots fork again above the old limbs. Short leaves catch the sun on
  // the perimeter while a second, darker layer fills gaps through the lower crown.
  for (const [startIndex, ...landmarks] of axes) {
    const main = [bole[startIndex], ...landmarks]
    for (let j = 1; j < main.length; j++) {
      const at = main[j],
        prev = main[j - 1],
        outward = unit(sub(at, prev)),
        heading = Math.atan2(outward[2], outward[0])
      for (let k = 0; k < 3; k++) {
        const a = heading + (k - 1) * 0.86 + (rng() - 0.5) * 0.4
        const base = mix(prev, at, 0.41 + 0.48 * rng()),
          crown = offset(base, horizontal(a), 0.14 + 0.12 * rng())
        crown[1] += 0.18 + 0.19 * rng() - (k === 0 ? 0.19 : 0)
        const shoulder = offset(mix(base, crown, 0.52), horizontal(a + 0.8), 0.036)
        tube(g.branches, [base, shoulder, crown], [0.0093, 0.005, 0.0012], oldTwig, 3, 0, false)
        for (let z = 0; z < 3; z++) {
          const b = mix(z === 0 ? base : shoulder, crown, 0.31 + 0.2 * z),
            az = a + (z - 1) * 0.72
          const top = offset(b, horizontal(az), 0.12 + 0.1 * rng())
          top[1] += 0.077 - rng() * 0.15
          leafSprig(b, top, az, 0.39 + (0.18 * j) / main.length, sprigCount++)
        }
      }
    }
  }
  // The mature outer boughs arch downwards in the dictionary-based habit.
  // Apply one continuous displacement to every attached organ and its twig.
  for (const part of [g.branches, g.leaves, g.thorns, g.flowers, g.fruits]) {
    const p = part.positions
    for (let j = 0; j < p.length; j += 3) {
      const radius = Math.hypot(p[j], p[j + 2]),
        f = Math.min(1, Math.max(0, (radius - 0.28) / 0.96))
      const edge = Math.max(0, (radius - 0.75) / 0.8)
      const droop =
        0.32 * f * f * (3 - 2 * f) +
        0.19 * edge * edge * (0.6 + (0.4 * Math.abs(p[j])) / Math.max(0.01, radius))
      p[j] *= 1 + 0.105 * f
      const crest = Math.max(0, p[j + 1] - 0.57)
      p[j + 1] -= droop + 0.25 * crest * crest
      p[j + 2] *= 1 + 0.085 * f
    }
  }
  return g
}

function root(){
  const g=groups('main-root lateral-roots rootlets root-tip root-hairs'), rng=seeded(9128)
  const spine=[[-.04,.91,-.04],[-.09,.64,-.01],[-.025,.36,.035],[.042,.10,.018],
    [-.035,-.16,-.02],[.04,-.43,.02],[.02,-.65,.06],[.088,-.81,.08]]
  const path=curve(spine,3)
  tube(g['main-root'],path,lin(path.length).map(t=>.115*(1-t)**1.25+.018),rgb(0xa37a4e),18,.045)
  const tip=[.105,-.965,.11], cap=[.096,-.896,.097]
  tube(g['root-tip'],[spine[spine.length-1],cap,tip],[.019,.016,.0024],rgb(0xdbc69a),9)
  for(let i=0;i<9;i++){
    const t=.12+i*.076, base=path[Math.round((path.length-1)*t)], a=i*GOLDEN+.23
    const reach=.76-.30*t, side=horizontal(a)
    const end=offset(base,side,reach);end[1]-=.17+.27*rng()
    const bend=offset(mix(base,end,.39),horizontal(a+.9),.078)
    const knee=mix(bend,end,.52);knee[1]-=.065
    taper(g['lateral-roots'],[base,bend,knee,end],.059*(1-.69*t),.0052,tint(ROOT,1.07+.20*rng()),8,2,.03)
    for(let j=0;j<4;j++){
      const b=mix(j<2?base:bend,j<2?bend:end,.31+(j%2)*.37)
      const lateral=horizontal(a+(j%2?1:-1)*(.4+.53*rng()))
      const v=offset(b,lateral,.13+rng()*.11);v[1]-=.085+.17*rng()
      const middle=offset(mix(b,v,.50),horizontal(a+.4),.042)
      taper(g.rootlets,[b,middle,v],.011,.0019,rgb(0xb79769),5,2)
      for(let h=0;h<2;h++){
        const start=mix(middle,v,.16+.24*h), dest=offset(start,horizontal(a+.73*h),.038+.04*rng())
        dest[1]-=.04+rng()*.04
        tube(g.rootlets,[start,dest],[.0036,.0008],rgb(0xc3ac80),4)
      }
    }
  }
  for(let i=0;i<72;i++){
    const t=i/71, a=i*GOLDEN
    const base=offset(mix(spine[spine.length-2],spine[spine.length-1],.30+.70*t),horizontal(a),.023-.005*t)
    const end=offset(base,horizontal(a),.022+.048*rng());end[1]+=.014-.037*rng()
    tube(g['root-hairs'],[base,end],[.0025,.0006],rgb(0xdcd0aa),3)
  }
  return g
}

function stem(){
  const g=groups('bark phloem cambium xylem pith')
  const first=Math.PI*.85, last=Math.PI*2.12, slices=34
  function layer(id, inner, outer, top, surface, cut, rings, uneven=0){
    const part=g[id], sectors=lin(slices+1), y0=-.78
    const cylinder=(r,h,a)=>{
      const varied=r*(1+uneven*(.043*Math.cos(a*11+.59*h)+.023*Math.sin(7*a-h*1.2)))
      return [varied*Math.cos(a)+.045*h,h,varied*Math.sin(a)-.035*h]
    }
    for(const radius of [inner,outer]){
      let previous
      for(let l=0;l<5;l++){
        const h=y0+(top-y0)*l/4
        const row=sectors.map(t=>{
          const a=first+(last-first)*t
          return part.vertex(cylinder(radius,h,a),tint(surface,1+uneven*(.19*Math.cos(a*11+.59*h)+.10*Math.sin(7*a-h*1.2))))
        })
        if(previous)for(let j=0;j<slices;j++){
          if(radius===outer)part.quad(previous[j],row[j],row[j+1],previous[j+1])
          else part.quad(previous[j+1],row[j+1],row[j],previous[j])
        }
        previous=row
      }
    }
    for(const h of [y0,top]){
      let previous
      for(let k=0;k<=rings;k++){
        const r=inner+(outer-inner)*k/rings
        const row=sectors.map(t=>{
          const a=first+(last-first)*t
          const ring=id==='xylem' ? .91+.13*Math.sin(k*1.12)+.044*Math.cos(17*a) : 1.
          return part.vertex(cylinder(r,h,a),tint(cut,ring))
        })
        if(previous)for(let j=0;j<slices;j++){
          if(h===y0)part.quad(previous[j],row[j],row[j+1],previous[j+1])
          else part.quad(previous[j+1],row[j+1],row[j],previous[j])
        }
        previous=row
      }
    }
    for(const a of [first,last]){
      let previous
      for(let j=0;j<=rings;j++){
        const r=inner+(outer-inner)*j/rings
        const row=[y0,top].map(h=>part.vertex(cylinder(r,h,a),tint(cut,.92+(id==='xylem'?.07*Math.sin(j*1.12):0))))
        if(previous){
          if(a===last)part.quad(previous[0],row[0],row[1],previous[1])
          else part.quad(previous[1],row[1],row[0],previous[0])
        }
        previous=row
      }
    }
  }
  layer('bark',.51,.63,.53,rgb(0x785b47),rgb(0x976d51),2,1)
  layer('phloem',.458,.51,.59,rgb(0xae8a63),rgb(0xc99870),2,.13)
  layer('cambium',.443,.458,.63,rgb(0x9ea34d),rgb(0xc8c267),1)
  layer('xylem',.083,.443,.68,rgb(0xc99f63),rgb(0xd5b47c),15,.035)
  tube(g.pith,[[.0,-.78,.0],[.002,.15,-.007],[.034,.72,-.026]],[.080,.082,.080],
       rgb(0xe6ce9d),24,0)
  return g
}

function twig(){
  const g=groups('shoot node internode bud straight-spine curved-spine')
  const path=[[-.72,-.76,-.047],[-.49,-.39,.047],[-.46,-.21,.04],[-.12,.015,-.055],
    [.075,.24,.015],[.39,.42,.018],[.64,.71,-.035],[.77,.91,-.025]]
  for(let i=0;i<path.length-1;i++){
    const part=i===3?g.internode:g.shoot, r=.068-.0055*i
    tube(part,[path[i],path[i+1]],[r,r-.0055],i===3?rgb(0xb59560):TWIG,12,.036)
  }
  for(let i=1;i<path.length-1;i++){
    const p=path[i], axis=unit(sub(path[i+1],path[i-1])), above=offset(p,axis,.035)
    tube(g.node,[offset(p,axis,-.027),p,above],[.061-i*.0038,.067-i*.0038,.059-i*.0038],rgb(0x98744d),11,.03)
    const dir=unit([i%2?.83:-.96,.60, .21*Math.cos(i*1.8)+.39]), rev=unit([-dir[0]*.70,.33,.66])
    const r=.020+.004*(i%2)
    taper(g['straight-spine'],[p,offset(p,dir,.14),offset(p,dir,.25+.079*(i%3))],r,.0009,THORN,7,2)
    const shoulder=offset(p,rev,.085), bend=add(shoulder,[rev[0]*.078,-.036,.026])
    taper(g['curved-spine'],[p,shoulder,bend,add(bend,[-rev[0]*.025,-.112,.006])],r*.88,.0010,
      rgb(0xa58863),6,3)
    const center=add(above,[dir[0]*.047,.034,.044])
    ellipsoid(g.bud,center,[.036,.057,.027],rgb(0x9da258),8,5)
    smallLeaf(g.bud,offset(center,UP,-.038),offset(center,unit([dir[0]*.29,1,.22]),.071),.025,FRONT,
      rgb(0xacac68))
  }
  return g
}

function leaf(){
  const g=groups('petiole blade veins margin')
  const base=[-.24,-.56,.02], tip=[.28,.87,-.01], direction=unit(sub(tip,base))
  const side=unit(cross(FRONT,direction)), normal=unit(cross(direction,side))
  const at=(t,u)=>{
    const wave=Math.sin(Math.PI*t)
    const width=.406*wave**.77*(1.18-.29*t)
    const tooth=1+.030*Math.abs(u)**5*(2*Math.abs(2*((t*18+.12*(u>0))%1)-1)-1)
    const asym=1+.048*Math.sin(4.8*t+1.7*u)
    return add(mix(base,tip,t),add(scale(side,u*width*asym*tooth+.043*wave),
      scale(normal,wave*(.096-.105*u*u)+.025*u*Math.sin(7*t)*wave)))
  }
  taper(g.petiole,[[-.53,-.93,.04],[-.42,-.80,.068],base],.035,.025,rgb(0xac9c64),10,4)
  const ts=lin(73).slice(1,-1), us=[-1,-.68,-.34,0,.34,.68,1]
  blade(g.blade,at,ts,us,(t,u)=>tint(mix(rgb(0x52743b),rgb(0x719044),t*.68),1+.045*Math.sin(18*t+5*u)-.035*u))
  const lifted=(t,u,height)=>offset(at(t,u),normal,height)
  const vein=(positions,r0,r1,color,sides=6)=>tube(g.veins,positions,
    lin(positions.length).map(t=>r0+(r1-r0)*t),color,sides)
  const path=lin(32)
  vein(path.map(t=>lifted(t,0,.009)),.015,.0022,VEIN,7)
  for(const sign of [-1,1]){
    vein(path.map(t=>lifted(.025+.92*t,sign*(.17+.57*Math.sin(t*Math.PI)**.60),.008)),.012,.0020,VEIN)
    for(let i=1;i<=7;i++){
      const start=.08+i*.091
      vein(lin(6).map(t=>lifted(start+.099*t,sign*(.075+t*.58),.005)),.0035,.0014,tint(VEIN,.85),4)
    }
    const rim=lin(73).map(t=>lifted(t,sign,.001))
    tube(g.margin,rim,.0047,rgb(0x758841),5)
  }
  return g
}

// The petals are separate organs with a narrow claw and a cupped blade. Both
// the complete flower and the selectable corolla use this same surface.
function addPetal(part, index) {
  const angle = .18 + (index + .5) * TAU / 5
  const radial = horizontal(angle), side = horizontal(angle + Math.PI / 2)
  const lift = .014 * Math.cos(index * 2.1)
  const length = .355 + .018 * Math.sin(index * 4)
  const profile = (t, u) => {
    const arch = Math.sin(Math.PI * t)
    const spread = Math.max(0, Math.min(1, (t - .17) / .49))
    const bowl = spread * spread * (3 - 2 * spread)
    const width = (.016 + .120 * bowl) * arch ** .63
    const reach = .32 + t * length - .026 * t ** 4
    const point = offset([0, -.12, 0], radial, reach)
    const rimHeight = bowl * arch ** .60 * (.113 * u * u + .009 * u * Math.sin(index + t))
    point[1] += (.176 + lift) * t + .049 * arch + .056 * bowl * t * t + rimHeight
    return offset(point, side, width * u + .009 * Math.sin(index * 2) * t * t)
  }
  blade(part, profile, lin(16).slice(1,-1), [-1,-.70,-.33,0,.33,.70,1], (t,u) => {
    const color = mix(rgb(0xb8bb76), rgb(0xede1a4), t ** .8)
    const sheen = .97 + .065 * Math.abs(u) + .032 * Math.exp(-26 * u * u)
    return tint(color, sheen)
  })
}

function inclineBlossom(parts, angle, size, lift) {
  const c = Math.cos(angle), s = Math.sin(angle)
  for (const part of Object.values(parts)) {
    const points = part.positions
    for (let i = 0; i < points.length; i += 3) {
      const y = points[i+1], z = points[i+2]
      points[i] *= size
      points[i+1] = size * (y*c - z*s) + lift
      points[i+2] = size * (y*s + z*c)
    }
  }
  return parts
}

function corolla() {
  const petals = groups('petal-1 petal-2 petal-3 petal-4 petal-5')
  for (const [index, petal] of Object.values(petals).entries()) addPetal(petal, index)
  return inclineBlossom(petals, 1.02, 1.48, 0)
}

function flower(){
  const g=groups('pedicel sepals petals filaments anthers nectary ovary style stigma ovules')
  taper(g.pedicel,[[-.135,-.93,.01],[-.095,-.68,.014],[.015,-.51,-.015],[0,-.34,0]],
    .032,.046,rgb(0x7a8b4f),10,4)
  tube(g.pedicel,[[0,-.49,0],[0,-.37,0],[0,-.30,0],[0,-.20,0]],
    [.035,.078,.175,.27],rgb(0x99a95f),20)
  for(let j=0;j<5;j++){
    const a=j*TAU/5+.18, radial=horizontal(a), side=horizontal(a+Math.PI/2)
    const origin=offset([0,-.20,0],radial,.19)
    const sepal=(t,u)=>{
      const w=Math.sin(Math.PI*t)**.78*(.275-.19*t)
      const p=offset(origin,radial,t*(.715+.035*Math.sin(j)) + .04*Math.sin(Math.PI*t))
      p[1]+=.071*t+.15*Math.sin(t*Math.PI)-.105*Math.abs(u)*Math.sin(Math.PI*t)
      return offset(p,side,w*u+.023*t*t*Math.cos(3*j))
    }
    blade(g.sepals,sepal,lin(13).slice(1,-1),[-1,-.56,0,.56,1],
      (t,u)=>tint(mix(rgb(0xa3ac61),rgb(0xb6be79),t),1+.035*Math.abs(u)-.08*(1-Math.abs(u))))
    taper(g.sepals,lin(8).map(t=>add(sepal(t,0),[0,.004,0])),.009,.001,rgb(0xc0c88a),4,1)

    addPetal(g.petals, j)
    const b=a+Math.PI/5, out=horizontal(b), wing=horizontal(b+Math.PI/2)
    const start=offset([0,-.116,0],out,.335), bend=offset([0,.020,0],out,.444)
    const top=offset([0,.21+.025*Math.cos(2*j),0],out,.515)
    taper(g.filaments,[start,bend,top],.018,.014,rgb(0xf0e2a5),7,4)
    for(const sign of [-1,1]){
      const lobed=offset(top,wing,sign*.016)
      ellipsoid(g.anthers,lobed,[.022,.048,.029],POLLEN,8,5,[wing,UP,out])
    }
  }
  // The notched, ten-lobed nectar disc fills the floral cup. The front window
  // runs through the disc and ovary and exposes one ovule in each chamber.
  const first=Math.PI*.82,last=Math.PI*2.12
  const bands=[[.145,-.15],[.19,-.006],[.29,.030],[.376,-.036],[.383,-.097],[.26,-.20],[.145,-.15]]
  let previous
  const edgeA=[],edgeB=[]
  for(let i=0;i<bands.length;i++){
    const [r,h]=bands[i], row=[]
    for(let k=0;k<=55;k++){
      const a=first+(last-first)*k/55, lobe=Math.cos(10*a-.3)
      const reach=r*(1+.036*lobe), hh=h+.012*lobe*(r/.38)
      row.push(g.nectary.vertex([reach*Math.cos(a),hh,reach*Math.sin(a)],
        tint(rgb(0xbeb455),1+.09*lobe+.025*Math.sin(a))))
    }
    edgeA.push(row[0]); edgeB.push(row[row.length-1])
    if(previous)for(let k=0;k<55;k++)g.nectary.quad(previous[k],row[k],row[k+1],previous[k+1])
    previous=row
  }
  for(const edge of [edgeA,edgeB])for(let i=1;i<edge.length-2;i++)g.nectary.tri(edge[0],edge[i],edge[i+1])
  shell(g.ovary,[0,-.115,.005],[.193,.216,.155],.76,1,.965*Math.PI,2.026*Math.PI,
    rgb(0x819b4d),rgb(0xb4c176),{sides:19,rings:10})
  ellipsoid(g.ovary,[0,-.095,-.015],[.012,.152,.111],rgb(0xb4be76),7,8)
  for(const sign of [-1,1]){
    const p=[sign*.076,-.099,.050]
    taper(g.ovules,[[sign*.040,-.193,.004],p],.011,.010,rgb(0xc5ca8a),5,1)
    ellipsoid(g.ovules,p,[.046,.069,.037],rgb(0xe1d8a0),10,7)
  }
  taper(g.style,[[0,.069,0],[-.006,.154,0],[.007,.238,.01]],.043,.023,rgb(0xadb569),9,3)
  for(const sign of [-1,1]){
    const p=[.011+sign*.045,.292,.01+sign*.009]
    taper(g.style,[[.004,.222,.009],[sign*.019,.266,.011],p],.019,.013,rgb(0xb6b976),7,3)
    ellipsoid(g.stigma,p,[.025,.021,.025],rgb(0xc6bc69),9,6)
  }
  // Incline the plane of the blossom toward the viewer while retaining the
  // pedicel below it and the exposed locules toward the lower foreground.
  return inclineBlossom(g, .76, 1, .17)
}

// Front is +Z. These intervals remove a sector facing the observer so the
// curved skin, the sliced flesh and the depth of the stone can be seen together.
const peelCut = [Math.PI * 1.02, Math.PI * 2.195]
const fleshCut = [Math.PI * 0.99, Math.PI * 2.253]
const stoneCut = [Math.PI * 1.055, Math.PI * 2.105]
const fullTurn = [0, TAU]

function fruitOutline(h, a) {
  const r = Math.sqrt(Math.max(0, 1 - h * h)),
    c = Math.cos(a),
    s = Math.sin(a)
  const irregular = 1 + 0.027 * Math.cos(3 * a + 0.7 * h) * r + 0.02 * Math.sin(2 * a - 1.6 * h) * r
  // The stalk end has a shallow dimple. The ripe fruit is rounded and broader near its shoulders.
  return [
    0.028 * h + 0.83 * c * r * irregular * (1 + 0.035 * h),
    -0.012 + 0.78 * h - 0.093 * h ** 11 + 0.013 * r * r * c,
    0.77 * s * r * irregular * (1 + 0.04 * h) - 0.025 * h,
  ]
}

function stoneRelief(h, a) {
  const p = Math.asin(h)
  const wandering = 7 * a + 1.1 * Math.sin(3 * p + 2 * a) + 0.77 * Math.cos(5 * p - 2 * a)
  return (
    0.49 * Math.sin(wandering) * Math.cos(1.6 * p - 1.3 * a) +
    0.3 * Math.sin(12 * a + 5.2 * p + 1.1 * Math.sin(4 * p)) +
    0.18 * Math.cos(18 * a - 7 * p + Math.sin(3 * a))
  )
}

function stoneOutline(h, a) {
  const r = Math.sqrt(Math.max(0, 1 - h * h)),
    c = Math.cos(a),
    s = Math.sin(a)
  const rough = 1 + 0.148 * stoneRelief(h, a) * r
  return [
    0.018 * h + 0.455 * c * r * rough * (1 - 0.08 * h),
    -0.027 + 0.505 * h,
    -0.014 + 0.411 * s * r * rough * (1 - 0.07 * h),
  ]
}

function chamberOutline(h, a) {
  const r = Math.sqrt(Math.max(0, 1 - h * h))
  return [
    0.015 * h + 0.355 * r * Math.cos(a) * (1 - 0.09 * h),
    -0.028 + 0.421 * h,
    -0.015 + 0.314 * r * Math.sin(a) * (1 - 0.05 * h),
  ]
}

function fruit(stage = 3) {
  const g = groups('skin pulp stone seeds')
  const peel = rgb(0xa94c2e),
    amber = rgb(0xdcad4f),
    flesh = rgb(0xf3ddaa),
    lining = rgb(0xd0ae70)
  const stoneWood = rgb(0xba8d51),
    seedBrown = rgb(0x573928)
  const innerSkin = (h, a) => scale(fruitOutline(h, a), 0.972)
  const redCoverage = (h, a) => 0.5 + 0.25 * Math.sin(a + 0.55) + 0.15 * h + 0.11 * Math.sin(3 * a - 2.7 * h)
  const peelColor = (h, a, inside) =>
    inside
      ? rgb(0xd6a662)
      : tint(
          mix(amber, peel, Math.min(1, Math.max(0, redCoverage(h, a)))),
          1 + 0.017 * Math.cos(27 * a + 19 * h) + 0.019 * Math.sin(17 * a - 12 * h),
        )
  sectionLayer(
    g.skin,
    innerSkin,
    fruitOutline,
    peelColor,
    () => rgb(0xc38c4b),
    ...(stage >= 1 ? peelCut : fullTurn),
    52,
    25,
    1,
  )
  const pulpOuter = (h, a) => scale(fruitOutline(h, a), 0.9715)
  function fleshTexture(p, h, a, t) {
    const grain = 0.018 * Math.sin(41 * p[0] + 19 * p[1] + 27 * p[2]) * Math.cos(33 * p[1] - 23 * p[2])
    return tint(mix(rgb(0xe6c789), flesh, 0.54 + 0.44 * t), 0.99 + grain + 0.018 * Math.sin(12 * h + 2 * a))
  }
  sectionLayer(
    g.pulp,
    stoneOutline,
    pulpOuter,
    (h, a, inner) =>
      inner ? tint(lining, 0.96 + 0.04 * stoneRelief(h, a)) : fleshTexture(pulpOuter(h, a), h, a, 1),
    fleshTexture,
    ...(stage >= 2 ? fleshCut : fullTurn),
    47,
    26,
    10,
  )
  sectionLayer(
    g.stone,
    chamberOutline,
    stoneOutline,
    (h, a, inner) =>
      inner
        ? tint(lining, 0.88 + 0.075 * Math.sin(2 * a) + 0.03 * Math.cos(4 * h))
        : tint(stoneWood, 0.95 + 0.2 * stoneRelief(h, a) + 0.032 * Math.sin(29 * a + 10 * h)),
    (p, h, a, t) => tint(mix(rgb(0xc5a063), rgb(0xd7b67b), t), 1 + 0.043 * Math.sin(27 * p[1] - 16 * p[0])),
    ...(stage >= 3 ? stoneCut : fullTurn),
    51,
    27,
    4,
  )

  // The photographed KISR stone has one cavity on each side of an uneven
  // woody partition. It opens onto two independent, smooth chestnut seeds.
  // The partition extends into the rear of the stone; its front edge is exposed.
  const wall = g.stone
  let prev
  for (let j = 0; j <= 21; j++) {
    const t = j / 21,
      h = -0.995 + 1.99 * t,
      span = Math.sqrt(1 - h * h),
      row = []
    for (let k = 0; k <= 11; k++) {
      const s = k / 11,
        z = -0.29 * span + s * 0.5 * span
      const x = 0.019 * h + 0.021 * Math.sin(3 * h + 0.6) * span - 0.025 * z,
        w = 0.012 + 0.009 * span
      const y = -0.028 + 0.423 * h
      row.push([
        wall.vertex([x - w, y, z - 0.015], tint(lining, 0.88 + 0.16 * s)),
        wall.vertex([x + w, y, z - 0.015], tint(lining, 0.89 + 0.15 * s)),
      ])
    }
    if (prev) {
      for (let k = 0; k < 11; k++) {
        wall.quad(prev[k][0], prev[k + 1][0], row[k + 1][0], row[k][0])
        wall.quad(row[k][1], row[k + 1][1], prev[k + 1][1], prev[k][1])
      }
      wall.quad(prev[11][1], prev[11][0], row[11][0], row[11][1])
      wall.quad(prev[0][0], prev[0][1], row[0][1], row[0][0])
    } else for (let k = 0; k < 11; k++) wall.quad(row[k][0], row[k][1], row[k + 1][1], row[k + 1][0])
    if (j === 21) for (let k = 0; k < 11; k++) wall.quad(row[k + 1][0], row[k + 1][1], row[k][1], row[k][0])
    prev = row
  }
  for (const side of [-1, 1]) {
    // Near-round from the broad side, flattened across the two locules, with
    // the slightly pointed upper end and shallow dorsal line of the reference.
    const pos = [side * 0.165, -0.035, side > 0 ? -0.042 : 0.005]
    const profile = (h, a) => {
      const r = Math.sqrt(Math.max(0, 1 - h * h)) * (1 - 0.16 * h)
      const saddle =
        0.019 * Math.cos(2 * a + 0.3) * r -
        0.017 * Math.max(0, Math.sin(a)) * Math.exp(-27 * Math.cos(a) ** 2) * r * r
      return [
        pos[0] + 0.14 * r * Math.cos(a) + side * (0.013 * h + 0.013 * r * Math.sin(a)),
        pos[1] + h * 0.28,
        pos[2] + (0.228 + saddle) * r * Math.sin(a) - 0.02 * h,
      ]
    }
    outerSurface(
      g.seeds,
      profile,
      (h, a) =>
        tint(
          seedBrown,
          0.95 +
            0.12 * Math.sin(a - 0.47) +
            0.06 * h -
            0.09 * Math.max(0, Math.sin(a)) * Math.exp(-32 * Math.cos(a) ** 2),
        ),
      26,
      15,
    )
  }
  const scar = fruitOutline(1, 0)
  ellipsoid(g.skin, add(scar, [0, 0.006, 0]), [0.075, 0.012, 0.065], rgb(0x916434), 14, 4)
  taper(
    g.skin,
    [scar, add(scar, [0.007, 0.024, -0.006]), add(scar, [0.034, 0.046, -0.016])],
    0.017,
    0.01,
    rgb(0x856f42),
    7,
    2,
  )
  return g
}

function seed() {
  const g = groups('coat cotyledons plumule radicle')
  const shape = (h, a) => {
    const r = Math.sqrt(Math.max(0, 1 - h * h)) * (1 - 0.17 * h),
      c = Math.cos(a),
      s = Math.sin(a)
    return [
      0.016 * h + 0.64 * r * c,
      0.02 + 0.78 * h,
      0.365 * r * s * (1 + 0.068 * c) + 0.019 * h - 0.017 * r * c * c,
    ]
  }
  const inner = (h, a) => scale(shape(h, a), 0.944)
  const shellColor = (h, a, inside) =>
    inside
      ? rgb(0xa77854)
      : tint(rgb(0x604031), 0.97 + 0.092 * Math.cos(2 * a) * Math.sqrt(1 - h * h) + 0.04 * h)
  sectionLayer(
    g.coat,
    inner,
    shape,
    shellColor,
    () => rgb(0xaf855b),
    Math.PI * 0.97,
    Math.PI * 2.3,
    38,
    19,
    1,
  )
  // The broad, paired cotyledons meet on a roughly longitudinal plane. Part
  // of the nearer lobe is cut away to reveal the axis attached beside them.
  const cotyledon = (h, a, side) => {
    const r = Math.sqrt(Math.max(0, 1 - h * h)) * (1 - 0.17 * h),
      c = Math.cos(a),
      sn = Math.sin(a)
    const width = 0.288 * r
    return [
      0.014 * h + side * (0.009 + width * (1 + 0.95 * c)),
      0.018 + 0.685 * h,
      -0.031 + 0.293 * r * sn + 0.022 * h + side * 0.012,
    ]
  }
  outerSurface(
    g.cotyledons,
    (h, a) => cotyledon(h, a, -1),
    (h, a) => tint(rgb(0xe8d59e), 0.98 + 0.045 * h + 0.022 * Math.sin(5 * a + 2 * h)),
    31,
    18,
  )
  sectionLayer(
    g.cotyledons,
    (h, a) => {
      const q = cotyledon(h, a, 1)
      return [q[0] * 0.88 + 0.013, q[1] * 0.92 - 0.013, q[2] * 0.8 - 0.006]
    },
    (h, a) => cotyledon(h, a, 1),
    (h, a) => tint(rgb(0xe2c991), 0.98 + 0.06 * h),
    () => rgb(0xe9d69e),
    Math.PI * 0.8,
    Math.PI * 2.19,
    29,
    17,
    3,
  )
  const axis = [
    [0.075, -0.584, 0.076],
    [0.042, -0.47, 0.107],
    [0.032, -0.28, 0.148],
    [0.018, -0.115, 0.152],
    [-0.011, 0.036, 0.132],
  ]
  taper(g.radicle, axis, 0.01, 0.051, rgb(0xcfad73), 12, 4)
  for (const [sign, h] of [
    [-1, 0.224],
    [1, 0.183],
  ]) {
    const top = [-0.015 + sign * 0.077, h, 0.128]
    smallLeaf(
      g.plumule,
      [-0.018, 0.014, 0.115],
      top,
      0.042,
      [0.22, 0.18, 1],
      rgb(sign > 0 ? 0xb4b681 : 0xc3c49a),
    )
  }
  return g
}

const builders = { tree, root, stem, twig, leaf, flower, corolla, fruit, seed }

export function buildSidrScene(sceneId, fruitStage = 3) {
  const build = Object.prototype.hasOwnProperty.call(builders, sceneId) && builders[sceneId]
  if (!build) throw new RangeError('Unknown Sidr anatomy scene: ' + String(sceneId))
  return Object.values(build(fruitStage)).map((part) => part.finish())
}
