import { sidrSprigs } from './sidr-sprigs.js'
// Local surface grain, under 16 KiB per material. The software and WebGL
// renderers sample the same tiles in object space so the pattern rotates with the organ.
const tileSize = 64
const tiles = new Map()
const grey = (rgb) => Math.min(255, Math.max(0, Math.round(rgb)))
const smooth = (t) => t * t * (3 - 2 * t)

function sample(ix, iy, seed) {
  let n = Math.imul(ix + 19, 374761393) + Math.imul(iy + seed, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}

function noise(u, v, cols, rows, seed) {
  const x = u * cols,
    y = v * rows,
    ix = Math.floor(x),
    iy = Math.floor(y),
    fx = smooth(x - ix),
    fy = smooth(y - iy)
  const a = sample(ix % cols, iy % rows, seed),
    b = sample((ix + 1) % cols, iy % rows, seed)
  const c = sample(ix % cols, (iy + 1) % rows, seed),
    d = sample((ix + 1) % cols, (iy + 1) % rows, seed)
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy
}

function texture(kind) {
  if (tiles.has(kind)) return tiles.get(kind)
  const tile = new Uint8Array(tileSize * tileSize)
  for (let y = 0; y < tileSize; y++)
    for (let x = 0; x < tileSize; x++) {
      const u = x / tileSize,
        v = y / tileSize,
        fleck = sample(x, y, 52),
        cloud = noise(u, v, 5, 5, 19)
      let brightness = 1
      if (kind === 'bark') {
        const grain = noise(u, v, 25, 5, 26),
          bend = noise(u, v, 4, 3, 42)
        const crack = Math.pow(Math.max(0, Math.cos(6.283185 * (8 * u + 0.67 * bend + 0.19 * grain))), 7)
        brightness = 0.91 + 0.17 * cloud + 0.16 * (grain - 0.5) + 0.16 * (fleck - 0.5) - 0.36 * crack
      } else if (kind === 'peel') {
        brightness = 0.966 + 0.067 * cloud + 0.05 * (fleck - 0.5) + (fleck > 0.982 ? 0.13 : 0)
      } else if (kind === 'pulp') {
        const cells = noise(u, v, 23, 25, 14)
        brightness =
          0.97 + 0.06 * cloud + 0.065 * (cells - 0.5) + 0.052 * (fleck - 0.5) - (cells < 0.18 ? 0.03 : 0)
      } else if (kind === 'stone') {
        brightness = 0.89 + 0.22 * cloud + 0.16 * (fleck - 0.5) + 0.15 * (noise(u, v, 21, 17, 4) - 0.5)
      } else if (kind === 'seed') {
        brightness = 0.97 + 0.055 * cloud + 0.088 * (fleck - 0.5)
      }
      tile[y * tileSize + x] = grey(128 * brightness)
    }
  tiles.set(kind, tile)
  return tile
}

const materials = {
  sprig: { kind: 'sprig', u: 1, v: 1, gloss: 0.025, leaf: 1 },
  plain: { kind: 'plain', u: 1, v: 1, gloss: 0.025, leaf: 0 },
  wood: { kind: 'bark', u: 6.5, v: 1.9, gloss: 0.005, leaf: 0 },
  woodlet: { kind: 'bark', u: 5.8, v: 3, gloss: 0.012, leaf: 0 },
  foliage: { kind: 'plain', u: 1, v: 1, gloss: 0.067, leaf: 1 },
  peel: { kind: 'peel', u: 1.86, v: 1.84, gloss: 0.21, leaf: 0 },
  flesh: { kind: 'pulp', u: 2.5, v: 2.4, gloss: 0.032, leaf: 0 },
  stone: { kind: 'stone', u: 3.4, v: 3.2, gloss: 0.015, leaf: 0 },
  kernel: { kind: 'seed', u: 3.2, v: 3.6, gloss: 0.15, leaf: 0 },
  embryo: { kind: 'pulp', u: 3.1, v: 3.7, gloss: 0.04, leaf: 0 },
}
const ids = {
  sprig: 'sprig',
  trunk: 'wood',
  bark: 'wood',
  branches: 'woodlet',
  shoot: 'woodlet',
  roots: 'woodlet',
  leaves: 'foliage',
  blade: 'foliage',
  sepals: 'foliage',
  skin: 'peel',
  fruits: 'peel',
  pulp: 'flesh',
  stone: 'stone',
  seeds: 'kernel',
  coat: 'kernel',
  cotyledons: 'embryo',
}

export function sidrMaterial(id) {
  const m = materials[ids[id]] || materials.plain
  if (!m.tile) {
    m.tile = m.kind === 'sprig' ? sidrSprigs().data : texture(m.kind)
    m.ambient =
      { bark: 0.65, peel: 0.72, pulp: 0.83, stone: 0.74, seed: 0.68, sprig: 0.76 }[m.kind] ||
      (m.leaf ? 0.65 : 0.71)
  }
  return m
}

const vertexShader = `
  attribute vec3 pos, rgb, normal; attribute vec2 leafUV;
  uniform vec4 rot; uniform vec3 shift; uniform vec2 scale;
  uniform vec4 material; uniform float active, ambient; uniform vec3 halfDir;
  varying mediump vec3 shade, coord, weight; varying mediump vec2 spray;
  void main(){
    vec3 v=pos+shift; spray=leafUV;
    float x=rot.x*v.x+rot.y*v.z, z=-rot.y*v.x+rot.x*v.z;
    gl_Position=vec4(x*scale.x,(rot.z*v.y-rot.w*z)*scale.y,-(rot.w*v.y+rot.z*z)/12.0,1.0);
    vec3 n=normalize(normal+vec3(.000001));
    float nd=dot(n,vec3(-.51,.73,.455));
    float diffuse=max(nd,-nd*(.26+.63*material.w));
    float sky=ambient+.045*n.y+(1.08-ambient)*diffuse;
    float spec=pow(max(0.,dot(n,halfDir)),21.)*material.z;
    shade=mix(rgb*vec3(sky*.975+.025*diffuse,sky,sky*1.023-.036*diffuse)+vec3(1.,.94,.79)*spec,
      vec3(.90,.76,.45),active*.10);
    coord=vec3(pos.x*material.x,pos.y*material.y,pos.z*material.x);
    vec3 w=pow(abs(n),vec3(3.)); weight=w/max(.001,w.x+w.y+w.z);
  }`
const fragmentShader = `
  precision mediump float;
  uniform sampler2D surface; uniform float paintLeaves;
  varying mediump vec3 shade, coord, weight; varying mediump vec2 spray;
  void main(){
    if(paintLeaves>.5){
      vec4 sampleLeaf=texture2D(surface,spray);
      if(sampleLeaf.a<.43)discard;
      gl_FragColor=vec4(shade*(sampleLeaf.rgb/max(.05,sampleLeaf.a)),1.);
      return;
    }
    float texel=dot(weight,vec3(texture2D(surface,coord.zy).r,texture2D(surface,coord.xz).r,texture2D(surface,coord.xy).r));
    gl_FragColor=vec4(shade*texel*(255./128.),1.);
  }
`
export const sidrShaders = { vertexShader, fragmentShader, tileSize }

export function halfVector([cy, sy, cp, sp]) {
  const x = -0.51 - sy * cp,
    y = 0.73 + sp,
    z = 0.455 + cy * cp,
    len = Math.hypot(x, y, z)
  return [x / len, y / len, z / len]
}

function prepareRaster(part) {
  const { positions, colors, normals, material, indices } = part
  const base = new Uint8ClampedArray(positions.length),
    uv = new Float32Array(positions.length)
  const weights = new Uint8Array(indices.length)
  for (let j = 0; j < positions.length; j += 3) {
    const nx = normals[j],
      ny = normals[j + 1],
      nz = normals[j + 2],
      nd = -0.51 * nx + 0.73 * ny + 0.455 * nz
    const diffuse = Math.max(nd, -nd * (0.26 + 0.63 * material.leaf))
    const sky = material.ambient + 0.045 * ny + (1.08 - material.ambient) * diffuse
    base[j] = 255 * colors[j] * (sky * 0.975 + 0.025 * diffuse)
    base[j + 1] = 255 * colors[j + 1] * sky
    base[j + 2] = 255 * colors[j + 2] * (sky * 1.023 - 0.036 * diffuse)
    uv[j] = positions[j] * material.u * tileSize
    uv[j + 1] = positions[j + 1] * material.v * tileSize
    uv[j + 2] = positions[j + 2] * material.u * tileSize
  }
  if (material.kind !== 'plain' && material.kind !== 'sprig')
    for (let k = 0; k < indices.length; k += 3) {
      const a = indices[k] * 3,
        b = indices[k + 1] * 3,
        c = indices[k + 2] * 3
      const x = Math.abs(normals[a] + normals[b] + normals[c]),
        y = Math.abs(normals[a + 1] + normals[b + 1] + normals[c + 1]),
        z = Math.abs(normals[a + 2] + normals[b + 2] + normals[c + 2])
      const x3 = x * x * x,
        y3 = y * y * y,
        z3 = z * z * z,
        ratio = 255 / (x3 + y3 + z3 || 1)
      weights[k] = Math.round(x3 * ratio)
      weights[k + 1] = Math.round(y3 * ratio)
      weights[k + 2] = Math.max(0, 255 - weights[k] - weights[k + 1])
    }
  return { base, uv, weights, color: new Uint8ClampedArray(positions.length), half: [], active: NaN }
}
function shadeRaster(part, light) {
  const data = part.raster || (part.raster = prepareRaster(part))
  const { normals, material } = part,
    { base, color, half } = data
  const selected = part.emphasis * 0.1
  if (data.active === selected && half[0] === light[0] && half[1] === light[1] && half[2] === light[2])
    return data
  data.half = light
  data.active = selected
  const keep = 1 - selected
  for (let j = 0; j < base.length; j += 3) {
    const d = normals[j] * light[0] + normals[j + 1] * light[1] + normals[j + 2] * light[2]
    // Values below .65 contribute less than half a channel unit.
    let spec = 0
    if (d > 0.65 && material.gloss > 0.01) {
      const d2 = d * d,
        d4 = d2 * d2,
        d8 = d4 * d4
      spec = 255 * material.gloss * d8 * d8 * d4 * d
    }
    color[j] = (base[j] + spec) * keep + 230 * selected
    color[j + 1] = (base[j + 1] + 0.94 * spec) * keep + 194 * selected
    color[j + 2] = (base[j + 2] + 0.79 * spec) * keep + 115 * selected
  }
  return data
}

// Barycentric depth and colour interpolation preserve curved surfaces and the
// open seed chambers on browsers lacking WebGL. Reuse buffers between events.
export function createSidrRaster() {
  let frame, depth, backing
  function saveBehind(part, w, h, sx, sy) {
    const left = Math.max(0, Math.floor(part.screen.left*sx)), right = Math.min(w, Math.ceil(part.screen.right*sx))
    const top = Math.max(0, Math.floor(part.screen.top*sy)), bottom = Math.min(h, Math.ceil(part.screen.bottom*sy))
    if (left >= right || top >= bottom) return null
    const rowSize = (right-left)*4, length = rowSize*(bottom-top)
    if (!backing || backing.length < length) backing = new Uint8ClampedArray(length)
    for (let y=top; y<bottom; y++) {
      const start = (y*w+left)*4
      backing.set(frame.data.subarray(start,start+rowSize), (y-top)*rowSize)
    }
    return { left, right, top, bottom }
  }
  function compositeSheet(box, w, opacity) {
    const pixels = frame.data
    let saved = 0
    for (let y=box.top; y<box.bottom; y++) {
      let at = (y*w+box.left)*4
      for (let x=box.left; x<box.right; x++, at+=4, saved+=4) {
        if (pixels[at+3] !== 255) continue
        const behind = (1-opacity)*backing[saved+3]/255, alpha = opacity + behind
        for (let c=0; c<3; c++) pixels[at+c] = (opacity*pixels[at+c] + behind*backing[saved+c])/alpha
        pixels[at+3] = alpha*255
      }
    }
  }
  function paint(ctx, width, height, parts, camera) {
    const w = ctx.canvas.width,
      h = ctx.canvas.height
    if (!frame || frame.width !== w || frame.height !== h) {
      frame = ctx.createImageData(w, h)
      depth = new Float32Array(w * h)
    }
    frame.data.fill(0)
    depth.fill(-Infinity)
    const rgba = frame.data,
      half = halfVector(camera.rotation),
      sx = w / width,
      sy = h / height
    for (const p of parts) {
      // Keep just the sheet's footprint. Opaque scenes use the original
      // single framebuffer and depth pass, with no backing allocation.
      const sheet = p.opacity < 1 ? saveBehind(p,w,h,sx,sy) : null
      const points = p.projected,
        { color, uv, weights } = shadeRaster(p, half)
      const leafUV = p.uv,
        atlas = leafUV ? sidrSprigs() : null
      const tile = p.material.tile,
        textured = !leafUV && p.material.kind !== 'plain'
      const faces = p.indices
      for (let k = 0; k < faces.length; k += 3) {
        const a = 3 * faces[k],
          b = 3 * faces[k + 1],
          c = 3 * faces[k + 2]
        const ax = points[a] * sx,
          ay = points[a + 1] * sy,
          bx = points[b] * sx,
          by = points[b + 1] * sy,
          cx = points[c] * sx,
          cy = points[c + 1] * sy
        const minX = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)),
          maxX = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) - 0.5))
        const minY = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)),
          maxY = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) - 0.5))
        if (minX > maxX || minY > maxY) continue
        const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if (Math.abs(det) < 0.000001) continue
        const adx = (by - cy) / det,
          ady = (cx - bx) / det,
          bdx = (cy - ay) / det,
          bdy = (ax - cx) / det
        const da = points[a + 2] - points[c + 2],
          db = points[b + 2] - points[c + 2]
        const x0 = minX + 0.5 - cx,
          y0 = minY + 0.5 - cy
        let rowA = adx * x0 + ady * y0,
          rowB = bdx * x0 + bdy * y0
        const r = color[c],
          g = color[c + 1],
          blue = color[c + 2]
        // Face-normal weights choose the least foreshortened plane at every
        // side of a rounded fruit. Bright lenticels stay round at its silhouette.
        const detail = textured && (maxX - minX > 2 || maxY - minY > 2)
        const fx = weights[k],
          fy = weights[k + 1],
          fz = weights[k + 2]
        const u = uv[c],
          v = uv[c + 1],
          wCoord = uv[c + 2]
        const la = leafUV ? 2 * faces[k] : 0,
          lb = leafUV ? 2 * faces[k + 1] : 0,
          lc = leafUV ? 2 * faces[k + 2] : 0
        const tu = leafUV ? leafUV[lc] * atlas.size : 0,
          tv = leafUV ? leafUV[lc + 1] * atlas.size : 0
        const dua = leafUV ? leafUV[la] * atlas.size - tu : 0,
          dub = leafUV ? leafUV[lb] * atlas.size - tu : 0
        const dva = leafUV ? leafUV[la + 1] * atlas.size - tv : 0,
          dvb = leafUV ? leafUV[lb + 1] * atlas.size - tv : 0
        for (let y = minY; y <= maxY; y++, rowA += ady, rowB += bdy) {
          let pa = rowA,
            pb = rowB,
            pi = y * w + minX
          for (let x = minX; x <= maxX; x++, pi++, pa += adx, pb += bdx) {
            if (pa < -0.00001 || pb < -0.00001 || pa + pb > 1.00001) continue
            const z = points[c + 2] + da * pa + db * pb
            if (z <= depth[pi]) continue
            let leaf = 0
            if (leafUV) {
              const lx = Math.floor(tu + dua * pa + dub * pb),
                ly = Math.floor(tv + dva * pa + dvb * pb)
              leaf = (ly * atlas.size + lx) * 4
              if (atlas.data[leaf + 3] < 110) continue
            }
            depth[pi] = z
            let grain = 1
            if (detail) {
              const tx = Math.floor(u + (uv[a] - u) * pa + (uv[b] - u) * pb) & 63
              const ty = Math.floor(v + (uv[a + 1] - v) * pa + (uv[b + 1] - v) * pb) & 63
              const tz = Math.floor(wCoord + (uv[a + 2] - wCoord) * pa + (uv[b + 2] - wCoord) * pb) & 63
              grain =
                (fx * tile[(ty << 6) | tz] + fy * tile[(tz << 6) | tx] + fz * tile[(ty << 6) | tx]) /
                (128 * 255)
            }
            const pix = pi * 4
            rgba[pix] =
              (r + (color[a] - r) * pa + (color[b] - r) * pb) * (leafUV ? atlas.data[leaf] / 255 : grain)
            rgba[pix + 1] =
              (g + (color[a + 1] - g) * pa + (color[b + 1] - g) * pb) *
              (leafUV ? atlas.data[leaf + 1] / 255 : grain)
            rgba[pix + 2] =
              (blue + (color[a + 2] - blue) * pa + (color[b + 2] - blue) * pb) *
              (leafUV ? atlas.data[leaf + 2] / 255 : grain)
            rgba[pix + 3] = 255
          }
        }
      }
      if (sheet) compositeSheet(sheet,w,p.opacity)
    }
    ctx.putImageData(frame, 0, 0)
  }
  return paint
}
