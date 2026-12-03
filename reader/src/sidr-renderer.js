// The same Y-up triangles drive the GPU, the software fallback and visible-surface picking.
const clamp = (v, low, high) => Math.max(low, Math.min(high, v))
const rad = Math.PI / 180
const zero = [0, 0, 0]

function prepare(mesh) {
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
    for (const v of [a, b, c]) {
      normals[v] += nx
      normals[v + 1] += ny
      normals[v + 2] += nz
    }
    const len = Math.hypot(nx, ny, nz) || 1
    const light = 0.73 + 0.27 * Math.abs((-0.33 * nx + 0.78 * ny + 0.53 * nz) / len)
    const rgb = [0, 1, 2].map((k) =>
      clamp(Math.round((colors[a + k] + colors[b + k] + colors[c + k]) * 85 * light), 0, 255),
    )
    const lit = rgb.map((v, k) => Math.round(0.72 * v + 0.28 * [241, 190, 85][k]))
    faces.push({ a, b, c, depth: 0, color: 'rgb(' + rgb.join(',') + ')', glow: 'rgb(' + lit.join(',') + ')' })
  }
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1
    normals[i] /= len
    normals[i + 1] /= len
    normals[i + 2] /= len
  }
  return {
    ...mesh,
    normals,
    faces,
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
  compile(
    gl.VERTEX_SHADER,
    'attribute vec3 pos, rgb, normal; uniform vec4 rot; uniform vec3 shift; uniform vec2 scale; uniform float active; varying vec3 shade; void main(){vec3 v=pos+shift; float x=rot.x*v.x+rot.y*v.z; float z=-rot.y*v.x+rot.x*v.z; float y=rot.z*v.y-rot.w*z; float depth=rot.w*v.y+rot.z*z; gl_Position=vec4(x*scale.x,y*scale.y,-depth/12.0,1.0); float light=.74+.26*abs(dot(normalize(normal+vec3(.00001)),vec3(-.33,.78,.53))); shade=mix(rgb*light,vec3(.95,.74,.33),active*.30);}',
  )
  compile(
    gl.FRAGMENT_SHADER,
    'precision mediump float; varying vec3 shade; void main(){gl_FragColor=vec4(shade,1.);}',
  )
  gl.linkProgram(program)
  for (const sh of shaders) gl.deleteShader(sh)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('Anatomy shader link failed')
  const attrs = ['pos', 'rgb', 'normal'].map((n) => gl.getAttribLocation(program, n))
  const uniforms = Object.fromEntries(
    ['rot', 'shift', 'scale', 'active'].map((n) => [n, gl.getUniformLocation(program, n)]),
  )
  gl.useProgram(program)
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
    gl.uniform2f(uniforms.scale, (2 * camera.scale) / camera.width, (2 * camera.scale) / camera.height)
    for (const p of parts) {
      for (let i = 0; i < 3; i++) {
        gl.bindBuffer(gl.ARRAY_BUFFER, p.buffers[i])
        gl.enableVertexAttribArray(attrs[i])
        gl.vertexAttribPointer(attrs[i], 3, gl.FLOAT, false, 0, 0)
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.buffers[3])
      gl.uniform3fv(uniforms.shift, offset(p))
      gl.uniform1f(uniforms.active, p.emphasis)
      gl.drawElements(gl.TRIANGLES, p.indices.length, gl.UNSIGNED_SHORT, 0)
    }
  }
  return {
    upload,
    free,
    paint,
    dispose() {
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
  let yaw = 0,
    pitch = 8,
    zoom = 1,
    isolated = '',
    selected = '',
    hovered = '',
    homePitch = 8
  let width = 1,
    height = 1,
    dpr = 1,
    frame = 0,
    dirty = true,
    closed = false
  let fit = { center: zero, width: 2, height: 2 }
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
    const scale = focus
      ? (0.75 * Math.min(width, height)) / Math.max(0.006, focus.span)
      : 0.82 * Math.min(width / fit.width, height / fit.height)
    return {
      width,
      height,
      rotation: [Math.cos(yaw * rad), Math.sin(yaw * rad), Math.cos(pitch * rad), Math.sin(pitch * rad)],
      scale: scale * zoom,
      center: focus ? focus.center : fit.center,
    }
  }
  function shift(p, c) {
    const off = isolated ? zero : offsets.get(p.id) || zero
    return [
      off[0] - c.center[0],
      off[1] - c.center[1] + (reducedMotion ? 0 : p.hover * 0.014),
      off[2] - c.center[2],
    ]
  }
  function project(vis, c) {
    const [cy, sy, cp, sp] = c.rotation
    for (const p of vis) {
      const [ox, oy, oz] = shift(p, c),
        src = p.positions,
        dest = p.projected
      for (let i = 0; i < src.length; i += 3) {
        const x = src[i] + ox,
          y = src[i + 1] + oy,
          z = src[i + 2] + oz,
          depth = -sy * x + cy * z
        dest[i] = width * 0.5 + (cy * x + sy * z) * c.scale
        dest[i + 1] = height * 0.5 - (cp * y - sp * depth) * c.scale
        dest[i + 2] = sp * y + cp * depth
      }
    }
    dirty = false
  }
  function softwarePaint(vis) {
    const triangles = []
    for (const p of vis) {
      const pts = p.projected
      for (const f of p.faces) {
        f.depth = pts[f.a + 2] + pts[f.b + 2] + pts[f.c + 2]
        f.part = p
        triangles.push(f)
      }
    }
    triangles.sort((a, b) => a.depth - b.depth)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.lineWidth = 0.7 / dpr
    ctx.lineJoin = 'round'
    ctx.clearRect(0, 0, width, height)
    for (const f of triangles) {
      const pts = f.part.projected
      ctx.fillStyle = ctx.strokeStyle = f.part.emphasis > 0.22 ? f.glow : f.color
      ctx.beginPath()
      ctx.moveTo(pts[f.a], pts[f.a + 1])
      ctx.lineTo(pts[f.b], pts[f.b + 1])
      ctx.lineTo(pts[f.c], pts[f.c + 1])
      ctx.closePath()
      ctx.fill()
      // Cover antialiased seams between coplanar triangles in the Canvas 2D fallback.
      ctx.stroke()
    }
  }
  function visible() {
    return isolated ? parts.filter((p) => p.id === isolated) : parts
  }
  function invalidate() {
    dirty = true
    if (!closed && !frame) frame = requestAnimationFrame(draw)
  }
  function draw() {
    frame = 0
    if (closed || !parts.length) return
    const vis = visible(),
      c = camera()
    let animate = false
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
      softwarePaint(vis)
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
    const box = stage.getBoundingClientRect()
    width = Math.max(1, box.width)
    height = Math.max(1, box.height)
    dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    invalidate()
  }
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null
  observer?.observe(stage)
  window.addEventListener('resize', resize)
  resize()
  function setScene(meshes, sceneOffsets, initialPitch = 8) {
    gpu?.free(parts)
    parts = meshes.map(prepare)
    offsets = sceneOffsets
    homePitch = initialPitch
    yaw = 0
    pitch = homePitch
    zoom = 1
    selected = hovered = isolated = ''
    // Fit the complete initial silhouette, including the root and the highest leaf.
    const cp = Math.cos(pitch * rad),
      sp = Math.sin(pitch * rad)
    let left = Infinity,
      right = -Infinity,
      bottom = Infinity,
      top = -Infinity,
      near = Infinity,
      far = -Infinity
    for (const part of parts) {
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
    fit = {
      center: [(left + right) / 2, cp * midY + sp * midZ, -sp * midY + cp * midZ],
      width: Math.max(0.01, right - left),
      height: Math.max(0.01, top - bottom),
    }
    gpu?.upload(parts)
    invalidate()
  }
  function pick(x, y) {
    const vis = visible()
    if (dirty) project(vis, camera())
    let best = -Infinity,
      id = null
    for (const p of vis) {
      const pts = p.projected
      for (const f of p.faces) {
        const ax = pts[f.a],
          ay = pts[f.a + 1],
          bx = pts[f.b],
          by = pts[f.b + 1],
          cx = pts[f.c],
          cy = pts[f.c + 1]
        if (
          x < Math.min(ax, bx, cx) ||
          x > Math.max(ax, bx, cx) ||
          y < Math.min(ay, by, cy) ||
          y > Math.max(ay, by, cy)
        )
          continue
        const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if (Math.abs(den) < 1e-7) continue
        const a = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / den
        const b = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / den,
          c = 1 - a - b
        if (a < 0 || b < 0 || c < 0) continue
        const z = a * pts[f.a + 2] + b * pts[f.b + 2] + c * pts[f.c + 2]
        if (z > best) {
          best = z
          id = p.id
        }
      }
    }
    return id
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
    rotate(dx, dy = 0) {
      yaw = (yaw + dx) % 360
      pitch = clamp(pitch + dy, -80, 80)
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
