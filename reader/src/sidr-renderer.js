// The same Y-up triangles drive the GPU, the software fallback and visible-surface picking.
import { sidrMaterial, sidrShaders, halfVector, createSidrRaster } from './sidr-surfaces.js'
import { sidrSprigs, onSidrLeaf } from './sidr-sprigs.js'
import { verticalAnatomy } from './anatomy-disassembly.js'
const clamp = (v, low, high) => Math.max(low, Math.min(high, v))
const rad = Math.PI / 180
const zero = [0, 0, 0]

function prepare(mesh, pitch) {
  const { positions: p, colors, indices } = mesh
  const normals = new Float32Array(p.length)
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < p.length; i++) {
    const axis = i % 3
    lo[axis] = Math.min(lo[axis], p[i])
    hi[axis] = Math.max(hi[axis], p[i])
  }
  const faces = []
  let largestFace = 0, faceArea = -1
  const cp = Math.cos(pitch * rad), sp = Math.sin(pitch * rad)
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3,
      b = indices[i + 1] * 3,
      c = indices[i + 2] * 3
    const ax = p[b] - p[a],
      ay = p[b + 1] - p[a + 1],
      az = p[b + 2] - p[a + 2]
    const bx = p[c] - p[a],
      by = p[c + 1] - p[a + 1],
      bz = p[c + 2] - p[a + 2]
    const nx = ay * bz - az * by,
      ny = az * bx - ax * bz,
      nz = ax * by - ay * bx
    const projectedArea = Math.abs(sp * ny + cp * nz)
    if (projectedArea > faceArea) {
      faceArea = projectedArea
      largestFace = faces.length
    }
    for (const v of [a, b, c]) {
      normals[v] += nx
      normals[v + 1] += ny
      normals[v + 2] += nz
    }
    faces.push({ a, b, c })
  }
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1
    normals[i] /= len
    normals[i + 1] /= len
    normals[i + 2] /= len
  }
  return {
    ...mesh,
    material: sidrMaterial(mesh.uv ? 'sprig' : mesh.id),
    normals,
    faces,
    largestFace,
    projected: new Float32Array(p.length),
    lo,
    hi,
    center: lo.map((x, i) => (x + hi[i]) / 2),
    span: Math.max(...hi.map((x, i) => x - lo[i])),
    hover: 0,
  }
}

function hardware(canvas) {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    depth: true,
    powerPreference: 'low-power',
  })
  if (!gl) return null
  const program = gl.createProgram(),
    shaders = []
  function compile(type, source) {
    const sh = gl.createShader(type)
    shaders.push(sh)
    gl.shaderSource(sh, source)
    gl.compileShader(sh)
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error('Anatomy shader compilation failed')
    gl.attachShader(program, sh)
  }
  compile(gl.VERTEX_SHADER, sidrShaders.vertexShader)
  compile(gl.FRAGMENT_SHADER, sidrShaders.fragmentShader)
  gl.linkProgram(program)
  for (const sh of shaders) gl.deleteShader(sh)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('Anatomy shader link failed')
  const attrs = ['pos', 'rgb', 'normal'].map((n) => gl.getAttribLocation(program, n))
  const leafAttr = gl.getAttribLocation(program, 'leafUV')
  const uniforms = Object.fromEntries(
    ['rot', 'shift', 'scale', 'active', 'material', 'surface', 'halfDir', 'ambient', 'paintLeaves'].map((n) => [n, gl.getUniformLocation(program, n)]),
  )
  const maps = new Map()
  function bindMaterial(material) {
    if (!maps.has(material.kind)) {
      const texture = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, texture)
      const size = material.kind === 'sprig' ? sidrSprigs().size : sidrShaders.tileSize
      const data = material.kind === 'sprig' ? sidrSprigs().gpuData : material.tile
      const format = material.kind === 'sprig' ? gl.RGBA : gl.LUMINANCE
      gl.texImage2D(gl.TEXTURE_2D, 0, format, size, size, 0, format, gl.UNSIGNED_BYTE, data)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.generateMipmap(gl.TEXTURE_2D)
      maps.set(material.kind, texture)
    } else gl.bindTexture(gl.TEXTURE_2D, maps.get(material.kind))
    gl.uniform4f(uniforms.material, material.u, material.v, material.gloss, material.leaf)
    gl.uniform1f(uniforms.ambient,material.ambient)
    gl.uniform1f(uniforms.paintLeaves, material.kind === 'sprig' ? 1 : 0)
  }
  gl.useProgram(program)
  gl.uniform1i(uniforms.surface, 0)
  gl.enable(gl.DEPTH_TEST)
  gl.disable(gl.CULL_FACE)
  gl.clearColor(0, 0, 0, 0)
  function free(parts) {
    for (const p of parts) {
      for (const buf of p.buffers || []) gl.deleteBuffer(buf)
      p.buffers = []
    }
  }
  function upload(parts) {
    for (const part of parts) {
      // The pilot geometries have independent meshes below the WebGL 1 index limit.
      const ids = part.indices
      if (part.positions.length / 3 > 65535) throw Error('Anatomy part exceeds index budget')
      part.buffers = []
      for (const [i, data] of [
        part.positions,
        part.colors,
        part.normals,
        ids instanceof Uint16Array ? ids : new Uint16Array(ids),
        ...(part.uv ? [part.uv] : []),
      ].entries()) {
        const buf = gl.createBuffer(),
          target = i === 3 ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER
        part.buffers.push(buf)
        gl.bindBuffer(target, buf)
        gl.bufferData(target, data, gl.STATIC_DRAW)
      }
    }
  }
  function paint(parts, camera, offset) {
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniform4fv(uniforms.rot, camera.rotation)
    gl.uniform3fv(uniforms.halfDir, halfVector(camera.rotation))
    gl.uniform2f(uniforms.scale, (2 * camera.scale) / camera.width, (2 * camera.scale) / camera.height)
    for (const p of parts) {
      for (let i = 0; i < 3; i++) {
        gl.bindBuffer(gl.ARRAY_BUFFER, p.buffers[i])
        gl.enableVertexAttribArray(attrs[i])
        gl.vertexAttribPointer(attrs[i], 3, gl.FLOAT, false, 0, 0)
      }
      if (p.uv) {
        gl.bindBuffer(gl.ARRAY_BUFFER, p.buffers[4])
        gl.enableVertexAttribArray(leafAttr)
        gl.vertexAttribPointer(leafAttr, 2, gl.FLOAT, false, 0, 0)
      } else {
        gl.disableVertexAttribArray(leafAttr)
        gl.vertexAttrib2f(leafAttr, 0, 0)
      }
      bindMaterial(p.material)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.buffers[3])
      gl.uniform3fv(uniforms.shift, offset(p))
      gl.uniform1f(uniforms.active, p.emphasis)
      if (p.opacity < 1) {
        // The thin sheet follows its opaque seed. Only its nearest fold
        // should contribute, even where several triangles lie over the seed.
        gl.colorMask(false, false, false, false)
        gl.drawElements(gl.TRIANGLES, p.indices.length, gl.UNSIGNED_SHORT, 0)
        gl.colorMask(true, true, true, true)
        gl.depthFunc(gl.EQUAL)
        gl.enable(gl.BLEND)
        gl.blendColor(0, 0, 0, p.opacity)
        gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA)
        gl.drawElements(gl.TRIANGLES, p.indices.length, gl.UNSIGNED_SHORT, 0)
        gl.disable(gl.BLEND)
        gl.depthFunc(gl.LESS)
      } else gl.drawElements(gl.TRIANGLES, p.indices.length, gl.UNSIGNED_SHORT, 0)
    }
  }
  return {
    upload,
    free,
    paint,
    dispose() {
      for (const map of maps.values()) gl.deleteTexture(map)
      gl.deleteProgram(program)
    },
  }
}

export function createSidrRenderer(initialCanvas, reducedMotion) {
  let canvas = initialCanvas
  let gpu = null,
    ctx = null,
    parts = [],
    offsets = new Map()
  let zoom = 1,
    isolated = '',
    selected = '',
    hovered = '',
    homePitch = 8
  let vertical = false, unfoldStart = null, fold = 0
  let width = 1,
    height = 1,
    dpr = 1,
    frame = 0,
    dirty = true,
    closed = false
  let fit = { center: zero, width: 2, height: 2 }, canopyFit = null
  function rootsVisible() {
    return vertical || !canopyFit || selected === 'roots' || isolated === 'roots' || offsets.has('roots')
  }
  const stage = canvas.parentElement
  function software() {
    const replacement = canvas.cloneNode(false)
    canvas.replaceWith(replacement)
    canvas = replacement
    ctx = canvas.getContext('2d')
    gpu = null
    if (!ctx) throw Error('Canvas unavailable')
  }
  try {
    gpu = hardware(canvas)
    if (!gpu) {
      ctx = canvas.getContext('2d')
      if (!ctx) software()
    }
  } catch {
    software()
  }
  function camera() {
    const focus = isolated && parts.find((p) => p.id === isolated)
    const bounds = rootsVisible() ? fit : canopyFit
    const scale = focus
      ? (0.75 * Math.min(width, height)) / Math.max(0.006, focus.span)
      : (vertical ? .91 : .82) * Math.min(width / bounds.width, height / bounds.height)
    return {
      width,
      height,
      rotation: [1, 0, Math.cos(homePitch * rad), Math.sin(homePitch * rad)],
      scale: scale * zoom,
      center: focus ? focus.center : bounds.center,
    }
  }
  function shift(p, c) {
    const off = isolated ? zero : offsets.get(p.id) || zero
    const start = (isolated ? null : p.foldedOffset) || zero
    return [
      off[0] - c.center[0] + fold * start[0],
      off[1] - c.center[1] + fold * start[1] + (reducedMotion ? 0 : p.hover * 0.014),
      off[2] - c.center[2] + fold * start[2],
    ]
  }
  function project(vis, c) {
    const [cy, sy, cp, sp] = c.rotation
    for (const p of vis) {
      const [ox, oy, oz] = shift(p, c),
        src = p.positions,
        dest = p.projected
      let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
      for (let i = 0; i < src.length; i += 3) {
        const x = src[i] + ox,
          y = src[i + 1] + oy,
          z = src[i + 2] + oz,
          depth = -sy * x + cy * z
        dest[i] = width * 0.5 + (cy * x + sy * z) * c.scale
        dest[i + 1] = height * 0.5 - (cp * y - sp * depth) * c.scale
        dest[i + 2] = sp * y + cp * depth
        left = Math.min(left, dest[i]); right = Math.max(right, dest[i])
        top = Math.min(top, dest[i + 1]); bottom = Math.max(bottom, dest[i + 1])
      }
      p.screen = { left, right, top, bottom }
    }
    dirty = false
  }
  const softwarePaint = createSidrRaster()
  function visible() {
    if (isolated) return parts.filter((p) => p.id === isolated)
    return rootsVisible() ? parts : parts.filter((p) => p.id !== 'roots')
  }
  function invalidate() {
    dirty = true
    if (!closed && !frame) frame = requestAnimationFrame(draw)
  }
  function finishUnfold() {
    if (!fold || closed) return false
    fold = 0
    unfoldStart = null
    if (frame) cancelAnimationFrame(frame)
    draw(performance.now())
    return true
  }
  function draw(time) {
    frame = 0
    if (closed || !parts.length) return
    const vis = visible(),
      c = camera()
    let animate = false
    if (fold > 0) {
      if (unfoldStart === null) unfoldStart = time
      const progress = clamp((time - unfoldStart) / 360, 0, 1)
      fold = (1 - progress) ** 3
      animate = progress < 1
      if (!animate) unfoldStart = null
    }
    dirty = true
    for (const p of vis) {
      const goal = p.id === hovered ? 1 : 0
      if (reducedMotion || Math.abs(goal - p.hover) < 0.05) p.hover = goal
      else {
        p.hover += (goal - p.hover) * 0.46
        animate = true
      }
      p.emphasis = Math.max(p.hover, p.id === selected && !isolated ? 0.45 : 0)
    }
    if (gpu) gpu.paint(vis, c, (p) => shift(p, c))
    else {
      project(vis, c)
      softwarePaint(ctx, width, height, vis, c)
    }
    if (animate) invalidate()
  }
  function lost(e) {
    e.preventDefault()
    if (!gpu || closed) return
    software()
    resize()
  }
  canvas.addEventListener('webglcontextlost', lost)
  function resize() {
    // A border belongs to the surrounding viewport, not to the drawing
    // coordinates returned by a pointer on the canvas.
    const box = canvas.getBoundingClientRect()
    width = Math.max(1, box.width)
    height = Math.max(1, box.height)
    dpr = gpu ? Math.min(2, window.devicePixelRatio || 1) : Math.min(1.5, Math.max(1.25, window.devicePixelRatio || 1))
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    invalidate()
  }
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null
  observer?.observe(stage)
  window.addEventListener('resize', resize)
  resize()
  function boundsFor(meshes, angle) {
    const cp = Math.cos(angle * rad),
      sp = Math.sin(angle * rad)
    let left = Infinity,
      right = -Infinity,
      bottom = Infinity,
      top = -Infinity,
      near = Infinity,
      far = -Infinity
    for (const part of meshes) {
      const p = part.positions
      for (let i = 0; i < p.length; i += 3) {
        const y = cp * p[i + 1] - sp * p[i + 2],
          depth = sp * p[i + 1] + cp * p[i + 2]
        left = Math.min(left, p[i])
        right = Math.max(right, p[i])
        bottom = Math.min(bottom, y)
        top = Math.max(top, y)
        near = Math.min(near, depth)
        far = Math.max(far, depth)
      }
    }
    const midY = (top + bottom) / 2,
      midZ = (far + near) / 2
    return {
      center: [(left + right) / 2, cp * midY + sp * midZ, -sp * midY + cp * midZ],
      width: Math.max(0.01, right - left),
      height: Math.max(0.01, top - bottom),
    }
  }

  function setScene(meshes, sceneOffsets, initialPitch = 8, keepCamera = false, layout = null) {
    gpu?.free(parts)
    vertical = !!layout?.vertical
    const arranged = vertical ? verticalAnatomy(meshes, layout.build, initialPitch) : meshes
    parts = arranged.map(mesh => prepare(mesh, initialPitch))
    offsets = sceneOffsets
    homePitch = initialPitch
    if (!keepCamera) zoom = 1
    fold = vertical && !reducedMotion && !keepCamera ? 1 : 0
    unfoldStart = null
    selected = hovered = isolated = ''
    fit = boundsFor(parts, initialPitch)
    canopyFit = !vertical && parts.some(p => p.id === 'roots') && parts.some(p => p.id === 'trunk' || p.id === 'stem')
      ? boundsFor(parts.filter(p => p.id !== 'roots'), initialPitch) : null
    if (gpu && parts.some(p => p.positions.length / 3 > 65535)) {
      gpu.dispose()
      software()
      resize()
    } else gpu?.upload(parts)
    invalidate()
  }
  function screenPoint(point, c = camera()) {
    const [cy, sy, cp, sp] = c.rotation
    const [x, y, z] = point
    return [width / 2 + (cy*x + sy*z)*c.scale, height / 2 - (cp*y - sp*(-sy*x + cy*z))*c.scale]
  }
  const fruitAnchor = {skin:[.88,.30], pulp:[.81,.42], stone:[.79,.25], seeds:[.9,.48], 'date-seed':[.63,.48], endosperm:[.52,.4], embryo:[.52,.52], membrane:[.75,.42], wing:[.79,.4], 'fruit-wall':[.57,.36], seed:[.5,.45]}
  function anchor(id) {
    const part = parts.find(p => p.id === id)
    if (!part || (isolated && isolated !== id) || (id === 'roots' && !rootsVisible())) return null
    const c = camera(), off = shift(part, c)
    const center = screenPoint(part.center.map((v,i) => v + off[i]), c)
    // Central voids, thin branches and enclosed fruit layers can all put a
    // bounding-box centre in empty air or on another organ.
    if (dirty) project(visible(), c)
    const fineMark = id === 'date-thread' || id === 'dorsal-pit' || id === 'groove' || id === 'cotyledonary-petiole'
    if (!vertical && !fineMark && !fruitAnchor[id] && pick(...center) === id) return center
    const pts = part.projected
    if (fruitAnchor[id]) {
      const { left, right, top, bottom } = part.screen
      const [u,v] = fruitAnchor[id]
      const probes = [[u,v],[u,.55],[.72,.28],[.83,.65],[.25,.28],[.22,.68],[.5,.16],[.43,.5],[.88,.5],[.12,.52]]
      for (const [px,py] of probes) {
        const x = left + px * (right-left), y = top + py * (bottom-top)
        if (pick(x,y) === id) return [x,y]
      }
    }
    function facePoint(face) {
      const { a, b, c } = face
      return [(pts[a]+pts[b]+pts[c])/3, (pts[a+1]+pts[b+1]+pts[c+1])/3]
    }
    const widest = facePoint(part.faces[part.largestFace])
    if (vertical || fineMark) {
      const { left, right, top, bottom } = part.screen
      const candidates = [center, widest]
      if (id === 'roots') {
        // The root origin is usually a better touch target than the empty
        // middle of the spread root tips.
        for (const v of [.08, .16, .24])
          for (const u of [.5, .43, .57]) candidates.push([left + u * (right-left), top + v * (bottom-top)])
      }
      if (fineMark) {
        // Threads and the small annular pore on a germinating seed have a
        // hollow or obscured centre. Try surfaces along their actual path.
        const step = Math.max(1, Math.floor(part.faces.length / 48))
        const middle = Math.floor(part.faces.length / 2)
        for (let i=0; i<part.faces.length; i+=step) candidates.push(facePoint(part.faces[(middle+i)%part.faces.length]))
      }
      for (const point of candidates) {
        const x = Math.round(point[0]), y = Math.round(point[1])
        if ([[0,0], [-1,-1], [1,1], [-1,1], [1,-1]].every(([dx,dy]) => pick(x+dx, y+dy) === id))
          return [x,y]
      }
      if (fineMark) {
        // Some small displays give the cord one or two pixels across.
        // Prefer a real integer pixel that also survives touch truncation.
        for (const point of candidates) {
          const x = Math.round(point[0]), y = Math.round(point[1])
          if (pick(x,y) === id && pick(x-.65,y-.65) === id) return [x,y]
        }
      }
      if (pick(...center) === id) return center
    }
    if (pick(...widest) === id) return widest
    const stride = Math.max(1, Math.ceil(part.faces.length / 32))
    for (let i = 0; i < part.faces.length; i += stride) {
      const point = facePoint(part.faces[i])
      if (pick(...point) === id) return point
    }
    return null
  }
  function groundPoint() {
    const c = camera()
    return screenPoint([-c.center[0], -.80-c.center[1], -c.center[2]], c)
  }
  function pick(x, y, radius = 0) {
    const vis = visible()
    if (dirty) project(vis, camera())
    let best = -Infinity,
      id = null
    let nearest = null, distance = radius * radius, nearestDepth = -Infinity
    // Touch events may round a CSS coordinate onto the neighbouring pixel.
    // Measure to rendered triangle edges so thin stems can still be tapped
    // without making the empty space across an entire bounding box active.
    function nearEdge(pts, from, to, partId) {
      const dx = pts[to] - pts[from], dy = pts[to+1] - pts[from+1]
      const px = x - pts[from], py = y - pts[from+1]
      const t = clamp((px*dx + py*dy) / (dx*dx + dy*dy || 1), 0, 1)
      const d = (px - t*dx) ** 2 + (py - t*dy) ** 2
      if (d > distance) return
      const depth = pts[from+2] + t*(pts[to+2] - pts[from+2])
      if (d === distance && depth < nearestDepth) return
      distance = d
      nearestDepth = depth
      nearest = partId
    }
    for (const p of vis) {
      const box = p.screen
      if (x < box.left-radius || x > box.right+radius || y < box.top-radius || y > box.bottom+radius) continue
      const pts = p.projected
      for (const f of p.faces) {
        const ax = pts[f.a],
          ay = pts[f.a + 1],
          bx = pts[f.b],
          by = pts[f.b + 1],
          cx = pts[f.c],
          cy = pts[f.c + 1]
        if (
          x < Math.min(ax, bx, cx) - radius ||
          x > Math.max(ax, bx, cx) + radius ||
          y < Math.min(ay, by, cy) - radius ||
          y > Math.max(ay, by, cy) + radius
        )
          continue
        const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if (Math.abs(den) < 1e-7) continue
        const a = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / den
        const b = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / den,
          c = 1 - a - b
        if (a < 0 || b < 0 || c < 0) {
          if (radius && !id && !p.uv) {
            nearEdge(pts, f.a, f.b, p.id)
            nearEdge(pts, f.b, f.c, p.id)
            nearEdge(pts, f.c, f.a, p.id)
          }
          continue
        }
        if (p.uv && !onSidrLeaf(p.uv, f.a / 3 * 2, f.b / 3 * 2, f.c / 3 * 2, a, b)) continue
        const z = a * pts[f.a + 2] + b * pts[f.b + 2] + c * pts[f.c + 2]
        if (z > best) {
          best = z
          id = p.id
        }
      }
    }
    return id || nearest
  }
  function movePart(id, initial, dx, dy) {
    const c = camera(),
      [cy, sy, cp, sp] = c.rotation,
      x = dx / c.scale,
      y = -dy / c.scale
    offsets.set(id, [
      clamp(initial[0] + cy * x + sy * sp * y, -1.7, 1.7),
      clamp(initial[1] + cp * y, -1.7, 1.7),
      clamp(initial[2] + sy * x - cy * sp * y, -1.7, 1.7),
    ])
    invalidate()
  }
  function separate(id) {
    if (offsets.has(id)) offsets.delete(id)
    else {
      const k = parts.findIndex((p) => p.id === id),
        a = k * 2.39996 + 0.55
      offsets.set(id, [0.45 * Math.cos(a), 0.38 * Math.sin(a) + 0.13, 0.2])
    }
    invalidate()
  }
  return {
    setScene,
    finishUnfold,
    anchor,
    groundPoint,
    pick,
    movePart,
    separate,
    resize,
    hover(id) {
      if (hovered !== id) {
        hovered = id
        invalidate()
      }
    },
    select(id) {
      selected = id
      invalidate()
    },
    isolate(id) {
      isolated = id || ''
      hovered = ''
      zoom = 1
      invalidate()
    },
    getOffset(id) {
      return [...(offsets.get(id) || zero)]
    },
    release(id) {
      const a = offsets.get(id)
      if (a && Math.hypot(...a) < 0.105) offsets.delete(id)
      invalidate()
    },
    zoomBy(factor) {
      zoom = clamp(zoom * factor, 0.54, 4.5)
      invalidate()
    },
    dispose() {
      closed = true
      cancelAnimationFrame(frame)
      observer?.disconnect()
      window.removeEventListener('resize', resize)
      canvas.removeEventListener('webglcontextlost', lost)
      gpu?.free(parts)
      gpu?.dispose()
      parts = []
    },
  }
}
