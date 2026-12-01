// A single-mesh glTF viewer for the five plants. Coordinates are Y-up.
const GL_FLOAT = 5126;
const GL_UNSIGNED_SHORT = 5123;
const GL_UNSIGNED_INT = 5125;
const COMPONENT_SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const DEGREES = Math.PI / 180;
const START_YAW = 0;
const START_PITCH = 10;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

function parseModel(buffer) {
  const data = new DataView(buffer);
  if (data.byteLength < 20 || data.getUint32(0, true) !== 0x46546c67 ||
      data.getUint32(4, true) !== 2 || data.getUint32(8, true) !== data.byteLength) {
    throw new Error('Invalid GLB header');
  }
  let definition, binary;
  for (let start = 12; start < buffer.byteLength;) {
    if (start + 8 > data.byteLength) throw new Error('Incomplete GLB chunk');
    const length = data.getUint32(start, true);
    const type = data.getUint32(start + 4, true);
    start += 8;
    if (start + length > data.byteLength) throw new Error('Invalid GLB chunk size');
    const chunk = new Uint8Array(buffer, start, length);
    if (type === 0x4e4f534a) definition = JSON.parse(new TextDecoder().decode(chunk));
    if (type === 0x004e4942) binary = chunk;
    start += length;
  }
  const mesh = definition?.meshes?.[0]?.primitives?.[0];
  if (!mesh || !binary || (mesh.mode ?? 4) !== 4) throw new Error('Missing triangle mesh');

  function readAccessor(index) {
    const accessor = definition.accessors[index];
    const view = accessor && definition.bufferViews[accessor.bufferView];
    if (!view || view.buffer !== 0 || accessor.sparse) throw new Error('Unsupported mesh accessor');
    const components = COMPONENTS[accessor.type];
    const itemSize = COMPONENT_SIZE[accessor.componentType] * components;
    const stride = view.byteStride ?? itemSize;
    const start = view.byteOffset ?? 0;
    const offset = accessor.byteOffset ?? 0;
    if (!itemSize || !Number.isInteger(accessor.count) || accessor.count < 1 || stride < itemSize ||
        start + view.byteLength > binary.byteLength ||
        offset + (accessor.count - 1) * stride + itemSize > view.byteLength) {
      throw new Error('Invalid mesh accessor bounds');
    }
    return { ...accessor, components, offset, stride, bytes: binary.subarray(start, start + view.byteLength) };
  }

  const positions = readAccessor(mesh.attributes.POSITION);
  const normals = readAccessor(mesh.attributes.NORMAL);
  const colors = readAccessor(mesh.attributes.COLOR_0);
  const indices = readAccessor(mesh.indices);
  if (positions.type !== 'VEC3' || positions.componentType !== GL_FLOAT || normals.type !== 'VEC3' ||
      colors.type !== 'VEC4' || positions.count !== normals.count || positions.count !== colors.count ||
      indices.type !== 'SCALAR' || ![GL_UNSIGNED_SHORT, GL_UNSIGNED_INT].includes(indices.componentType)) {
    throw new Error('Unsupported plant mesh layout');
  }
  return { positions, normals, colors, indices };
}

function canopyBounds(positions) {
  const { min, max, bytes, count, offset, stride } = positions;
  if (![min, max].every(v => v?.length === 3 && v.every(Number.isFinite))) throw new Error('Missing mesh bounds');
  const center = min.map((lo, i) => (lo + max[i]) / 2);
  const height = Math.max(max[1] - min[1], 0.001);
  // Each height band bounds the silhouette through a complete turn. This avoids
  // receding/pulsing as a wide tree turns and frames palms without wasted space.
  const bands = Array.from({ length: 24 }, () => ({ lo: Infinity, hi: -Infinity, radius: 0 }));
  const floats = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let radius = 0;
  for (let i = 0; i < count; ++i) {
    const p = offset + i * stride;
    const x = floats.getFloat32(p, true) - center[0];
    const y = floats.getFloat32(p + 4, true) - center[1];
    const z = floats.getFloat32(p + 8, true) - center[2];
    const r = Math.hypot(x, z);
    const band = bands[Math.max(0, Math.min(23, Math.floor((y / height + 0.5) * 24)))];
    band.lo = Math.min(band.lo, y);
    band.hi = Math.max(band.hi, y);
    band.radius = Math.max(band.radius, r);
    radius = Math.max(radius, r);
  }
  return { center, radius, height, bands: bands.filter(b => Number.isFinite(b.lo)) };
}

function shaderProgram(gl, modern) {
  const vertex = `${modern ? '#version 300 es\n' : ''}precision highp float;
    ${modern ? 'in' : 'attribute'} vec3 aPosition;
    ${modern ? 'in' : 'attribute'} vec3 aNormal;
    ${modern ? 'in' : 'attribute'} vec4 aColor;
    uniform vec3 uCenter;
    uniform vec4 uOrbit;
    uniform vec4 uFrame;
    uniform vec2 uScreenOffset;
    ${modern ? 'out' : 'varying'} mediump vec3 viewNormal;
    ${modern ? 'out' : 'varying'} mediump vec3 linearColor;
    vec3 intoView(vec3 v) {
      float radial = v.x * uOrbit.x + v.z * uOrbit.y;
      return vec3(v.x * uOrbit.y - v.z * uOrbit.x,
                  v.y * uOrbit.w - radial * uOrbit.z,
                  v.y * uOrbit.z + radial * uOrbit.w);
    }
    void main() {
      vec3 p = intoView(aPosition - uCenter);
      gl_Position = vec4(p.x * uFrame.x, (p.y - uFrame.w) * uFrame.y, -p.z * uFrame.z, 1.0);
      gl_Position.xy += uScreenOffset;
      viewNormal = intoView(aNormal);
      linearColor = aColor.rgb;
    }`;
  const fragment = `${modern ? '#version 300 es\n' : ''}precision mediump float;
    ${modern ? 'in' : 'varying'} mediump vec3 viewNormal;
    ${modern ? 'in' : 'varying'} mediump vec3 linearColor;
    ${modern ? 'out vec4 pixel;' : ''}
    vec3 toSRGB(vec3 c) {
      c = clamp(c, 0.0, 1.0);
      return mix(12.92 * c, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
    }
    void main() {
      vec3 n = normalize(viewNormal);
      if (!gl_FrontFacing) n = -n;
      float key = max(dot(n, vec3(-0.48, 0.72, 0.50)), 0.0);
      float bounce = max(dot(n, vec3(0.80, 0.08, 0.59)), 0.0);
      vec3 light = vec3(0.58, 0.61, 0.64) + key * vec3(0.59, 0.57, 0.51) + bounce * 0.11;
      ${modern ? 'pixel' : 'gl_FragColor'} = vec4(toSRGB(linearColor * light), 1.0);
    }`;
  const program = gl.createProgram();
  if (!program) throw new Error('WebGL program allocation failed');
  const shaders = [];
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('WebGL shader allocation failed');
      shaders.push(shader);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    return program;
  } catch (error) {
    gl.deleteProgram(program);
    throw error;
  } finally {
    for (const shader of shaders) gl.deleteShader(shader);
  }
}

function upload(gl, modern, mesh) {
  const program = shaderProgram(gl, modern);
  const buffers = [];
  const attributes = [];
  function free() {
    for (const location of attributes) gl.disableVertexAttribArray(location);
    for (const buffer of buffers) gl.deleteBuffer(buffer);
    gl.useProgram(null);
    gl.deleteProgram(program);
  }
  function buffer(target, bytes) {
    const handle = gl.createBuffer();
    if (!handle) throw new Error('WebGL buffer allocation failed');
    buffers.push(handle);
    gl.bindBuffer(target, handle);
    gl.bufferData(target, bytes, gl.STATIC_DRAW);
    return handle;
  }
  try {
    gl.useProgram(program);
    const views = new Map();
    for (const [name, a] of [['aPosition', mesh.positions], ['aNormal', mesh.normals], ['aColor', mesh.colors]]) {
      const location = gl.getAttribLocation(program, name);
      if (!views.has(a.bufferView)) views.set(a.bufferView, buffer(gl.ARRAY_BUFFER, a.bytes));
      gl.bindBuffer(gl.ARRAY_BUFFER, views.get(a.bufferView));
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, a.components, a.componentType, !!a.normalized, a.stride, a.offset);
      attributes.push(location);
    }
    const idx = mesh.indices;
    let indexType = idx.componentType, indexOffset = idx.offset;
    if (indexType === GL_UNSIGNED_INT && !modern && !gl.getExtension('OES_element_index_uint')) {
      const view = new DataView(idx.bytes.buffer, idx.bytes.byteOffset, idx.bytes.byteLength);
      const elements = new Uint16Array(idx.count);
      for (let i = 0; i < elements.length; ++i) {
        const id = view.getUint32(idx.offset + i * idx.stride, true);
        if (id > 65535) throw new Error('32-bit mesh indices are unavailable on this device');
        elements[i] = id;
      }
      buffer(gl.ELEMENT_ARRAY_BUFFER, elements);
      indexType = GL_UNSIGNED_SHORT;
      indexOffset = 0;
    } else {
      buffer(gl.ELEMENT_ARRAY_BUFFER, idx.bytes);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0, 0, 0, 0);
    return {
      uniforms: ['uCenter', 'uOrbit', 'uFrame', 'uScreenOffset'].map(name => gl.getUniformLocation(program, name)),
      indexType, indexOffset, free
    };
  } catch (error) {
    free();
    throw error;
  }
}

// A software-only browser still receives the real GLB. Coordinates and projection
// are shared with WebGL. Pixel depth preserves the order of leaves and branches.
function softwareRenderer(canvas, mesh) {
  let surface = canvas, context;
  try { context = surface.getContext('2d', { alpha: true }); } catch { /* GL context already allocated. */ }
  if (!context) {
    const doc = canvas.ownerDocument;
    if (!doc || !canvas.parentElement) throw new Error('Canvas drawing unavailable');
    surface = doc.createElement('canvas');
    surface.setAttribute('aria-hidden', 'true');
    context = surface.getContext('2d', { alpha: true });
    if (!context) throw new Error('Canvas drawing unavailable');
    canvas.after(surface);
  }
  function attribute(accessor) {
    const Type = { 5120: Int8Array, 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[accessor.componentType];
    const step = accessor.stride / Type.BYTES_PER_ELEMENT;
    const values = new Type(accessor.bytes.buffer, accessor.bytes.byteOffset + accessor.offset,
      (accessor.count - 1) * step + accessor.components);
    return { values, step };
  }
  const { values: points, step: ps } = attribute(mesh.positions);
  const { values: normals, step: ns } = attribute(mesh.normals);
  const { values: color, step: cs } = attribute(mesh.colors);
  const { values: faces } = attribute(mesh.indices);
  const normalScale = mesh.normals.componentType === GL_FLOAT ? 1 : 1 / 127;
  const n = mesh.positions.count;
  const sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n);
  const front = new Uint32Array(n), back = new Uint32Array(n);
  const gamma = new Uint8Array(8192);
  for (let i = 0; i < gamma.length; ++i) {
    const c = Math.min(1, i / (255 * 16));
    gamma[i] = Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
  }
  function lit(r, g, b, key, bounce) {
    const fill = .11 * Math.max(0, bounce), k = Math.max(0, key);
    const red = gamma[(r * (.58 + .59*k + fill) * 16 + .5) | 0];
    const green = gamma[(g * (.61 + .57*k + fill) * 16 + .5) | 0];
    const blue = gamma[(b * (.64 + .51*k + fill) * 16 + .5) | 0];
    return red | green << 8 | blue << 16;
  }
  let pixels, rgba, depth;
  function draw(w, h, center, sinYaw, cosYaw, sinPitch, cosPitch, fx, fy, midY, px, py) {
    if (!pixels || pixels.width !== w || pixels.height !== h) {
      surface.width = w; surface.height = h;
      pixels = context.createImageData(w, h);
      rgba = new Uint32Array(pixels.data.buffer);
      depth = new Float32Array(w*h);
    }
    rgba.fill(0);
    depth.fill(-Infinity);
    const xScale = fx*w/2, yScale = -fy*h/2;
    const xOffset = (1+px)*w/2, yOffset = (1-py)*h/2 - midY*yScale;
    for (let i = 0, p = 0, j = 0, k = 0; i < n; ++i, p += ps, j += ns, k += cs) {
      const x = points[p]-center[0], y = points[p+1]-center[1], z = points[p+2]-center[2];
      const radial = x*sinYaw + z*cosYaw;
      sx[i] = (x*cosYaw-z*sinYaw)*xScale + xOffset;
      sy[i] = (y*cosPitch-radial*sinPitch)*yScale + yOffset;
      sz[i] = y*sinPitch + radial*cosPitch;
      const nx = normals[j]*normalScale, ny = normals[j+1]*normalScale, nz = normals[j+2]*normalScale;
      const nr = nx*sinYaw+nz*cosYaw, nxv = nx*cosYaw-nz*sinYaw;
      const nyv = ny*cosPitch-nr*sinPitch, nzv = ny*sinPitch+nr*cosPitch;
      const key = -.48*nxv + .72*nyv + .50*nzv, bounce = .80*nxv + .08*nyv + .59*nzv;
      front[i] = lit(color[k],color[k+1],color[k+2],key,bounce);
      back[i] = lit(color[k],color[k+1],color[k+2],-key,-bounce);
    }
    for (let k = 0; k < faces.length; k += 3) {
      const i = faces[k], j = faces[k+1], l = faces[k+2];
      const x0 = sx[i], x1 = sx[j], x2 = sx[l], y0 = sy[i], y1 = sy[j], y2 = sy[l];
      const xMin = Math.max(0, Math.ceil(Math.min(x0,x1,x2)-.5)), xMax = Math.min(w-1, Math.floor(Math.max(x0,x1,x2)-.5));
      const yMin = Math.max(0, Math.ceil(Math.min(y0,y1,y2)-.5)), yMax = Math.min(h-1, Math.floor(Math.max(y0,y1,y2)-.5));
      if (xMin > xMax || yMin > yMax) continue;
      const dx1 = x1-x0, dy1 = y1-y0, dx2 = x2-x0, dy2 = y2-y0;
      const area = dx1*dy2 - dx2*dy1;
      if (Math.abs(area) < 1e-7) continue;
      const colors = area < 0 ? front : back;
      const c0 = colors[i], c1 = colors[j], c2 = colors[l];
      const r0 = c0 & 255, g0 = (c0 >> 8) & 255, b0 = c0 >> 16;
      const dr1 = (c1 & 255)-r0, dr2 = (c2 & 255)-r0;
      const dg1 = ((c1>>8) & 255)-g0, dg2 = ((c2>>8) & 255)-g0;
      const db1 = (c1>>16)-b0, db2 = (c2>>16)-b0;
      const z0 = sz[i], dz1 = sz[j]-z0, dz2 = sz[l]-z0;
      const inv = 1/area, uX = dy2*inv, vX = -dy1*inv, uY = -dx2*inv, vY = dx1*inv;
      let uRow = (xMin+.5-x0)*uX + (yMin+.5-y0)*uY;
      let vRow = (xMin+.5-x0)*vX + (yMin+.5-y0)*vY;
      for (let y = yMin; y <= yMax; ++y, uRow += uY, vRow += vY) {
        let u = uRow, v = vRow;
        for (let x = xMin, p = y*w+xMin; x <= xMax; ++x, ++p, u += uX, v += vX) {
          if (u < 0 || v < 0 || u+v > 1) continue;
          const z = z0+u*dz1+v*dz2;
          if (z < depth[p]) continue;
          depth[p] = z;
          const r = (r0+u*dr1+v*dr2+.5)|0, g = (g0+u*dg1+v*dg2+.5)|0, b = (b0+u*db1+v*db2+.5)|0;
          rgba[p] = 0xff000000 | (b<<16) | (g<<8) | r;
        }
      }
    }
    context.putImageData(pixels, 0, 0);
  }
  return { draw, dispose() {
    surface.width = 1; surface.height = 1;
    if (surface !== canvas) surface.remove();
    pixels = rgba = depth = null;
  } };
}

export function createOrbit(canvas, glbArrayBuffer, initialPitch = START_PITCH) {
  let mesh = parseModel(glbArrayBuffer);
  const bounds = canopyBounds(mesh.positions);
  const stats = Object.freeze({ vertices: mesh.positions.count, triangles: mesh.indices.count / 3, bytes: glbArrayBuffer.byteLength });
  const options = { alpha: true, depth: true, antialias: true, stencil: false, powerPreference: 'low-power' };
  const doc = canvas.ownerDocument || document;
  const win = doc.defaultView || window;
  let gl, gpu, soft, modern = false;
  try {
    gl = canvas.getContext('webgl', options);
    if (!gl) { gl = canvas.getContext('webgl2', options); modern = true; }
    if (gl) gpu = upload(gl, modern, mesh);
  } catch { /* Some browsers expose a context but reject shader allocation. */ }
  if (!gpu) soft = softwareRenderer(canvas, mesh);
  const homePitch = clamp(initialPitch, -70, 82);
  let yaw = START_YAW, pitch = homePitch, scale = 1;
  let panX = 0, panY = 0;
  let frame = 0, refineTimer = 0, disposed = false;
  function position(x, y) {
    const range = Math.max(0, scale - 1);
    panX = range ? clamp(x, -range, range) : 0;
    panY = range ? clamp(y, -range, range) : 0;
  }
  function draw(settled) {
    if (disposed || (!gpu && !soft) || doc.hidden) return;
    const { width, height } = canvas.getBoundingClientRect();
    if (width < 1 || height < 1) return;
    // Draw quickly during a gesture, then render one sharper frame once the camera
    // rests. Bound both dimensions and pixel buffers even on large desktop screens.
    const longest = Math.max(width,height);
    const sideLimit = soft ? (settled ? 1280 : 672) : 2688;
    const pixelLimit = soft ? (settled ? 920_000 : 380_000) : 3_000_000;
    const screenDpr = Math.min(win.devicePixelRatio || 1, 1.75);
    const dpr = Math.min(screenDpr, sideLimit / longest, Math.sqrt(pixelLimit / (width * height)));
    const w = Math.max(1, Math.round(width*dpr)), h = Math.max(1, Math.round(height*dpr));
    const sinPitch = Math.sin(pitch * DEGREES), cosPitch = Math.cos(pitch * DEGREES);
    let lo = Infinity, hi = -Infinity;
    for (const band of bounds.bands) {
      const extent = Math.abs(sinPitch) * band.radius;
      lo = Math.min(lo, band.lo * cosPitch - extent);
      hi = Math.max(hi, band.hi * cosPitch + extent);
    }
    const aspect = w / h;
    const vertical = Math.max(0.001, (hi - lo) / 2, bounds.radius / aspect);
    const fit = 0.90 * scale / vertical;
    const sinYaw = Math.sin(yaw * DEGREES), cosYaw = Math.cos(yaw * DEGREES);
    const midY = (hi + lo) / 2;
    if (soft) {
      soft.draw(w,h,bounds.center,sinYaw,cosYaw,sinPitch,cosPitch,fit/aspect,fit,midY,panX,panY);
      if (!settled && dpr < screenDpr - 0.01) {
        refineTimer = win.setTimeout(() => { refineTimer = 0; draw(true); }, 170);
      }
      return;
    }
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    gl.viewport(0, 0, w, h);
    const [center, orbit, framing, offset] = gpu.uniforms;
    gl.uniform3fv(center, bounds.center);
    gl.uniform4f(orbit, sinYaw, cosYaw, sinPitch, cosPitch);
    gl.uniform4f(framing, fit / aspect, fit, 0.97 / Math.hypot(bounds.radius, bounds.height / 2), midY);
    gl.uniform2f(offset, panX, panY);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, mesh.indices.count, gpu.indexType, gpu.indexOffset);
  }
  function schedule() {
    win.clearTimeout(refineTimer);
    if (!frame && !disposed && (gpu || soft) && !doc.hidden) {
      frame = requestAnimationFrame(() => { frame = 0; draw(false); });
    }
  }
  function cancel() {
    win.clearTimeout(refineTimer);
    refineTimer = 0;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }
  function lost(event) {
    event.preventDefault();
    if (disposed || soft) return;
    gpu = null;
    cancel();
    try {
      soft = softwareRenderer(canvas, mesh);
      schedule();
    } catch {
      canvas.dispatchEvent(new Event('plant-orbit-lost'));
    }
  }
  function visibility() {
    if (doc.hidden) cancel();
    else schedule();
  }
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
  observer?.observe(canvas);
  if (!observer) win.addEventListener('resize', schedule);
  canvas.addEventListener('webglcontextlost', lost);
  doc.addEventListener('visibilitychange', visibility);
  draw(false);

  return {
    stats,
    get backend() { return soft ? 'canvas2d' : (modern ? 'webgl2' : 'webgl'); },
    get view() { return { yaw, pitch, zoom: scale, panX, panY }; },
    rotate(dxDegrees = 0, dyDegrees = 0) {
      if (!Number.isFinite(dxDegrees) || !Number.isFinite(dyDegrees)) return;
      yaw = ((yaw + dxDegrees) % 360 + 360) % 360;
      pitch = Math.min(82, Math.max(-70, pitch + dyDegrees));
      schedule();
    },
    zoom(factor, pointX = 0, pointY = 0) {
      if (!Number.isFinite(factor) || factor <= 0 || !Number.isFinite(pointX) || !Number.isFinite(pointY)) return;
      const next = clamp(scale * factor, 0.65, 3.5);
      const ratio = next / scale;
      scale = next;
      // Transform about the tapped screen point rather than about the plant's trunk.
      position(ratio * panX + (1 - ratio) * clamp(pointX, -1, 1),
               ratio * panY + (1 - ratio) * clamp(pointY, -1, 1));
      schedule();
    },
    pan(dx, dy) {
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
      position(panX + dx, panY + dy);
      schedule();
    },
    reset() { yaw = START_YAW; pitch = homePitch; scale = 1; panX = 0; panY = 0; schedule(); },
    dispose(releaseContext = false) {
      if (disposed) return;
      disposed = true;
      cancel();
      observer?.disconnect();
      if (!observer) win.removeEventListener('resize', schedule);
      doc.removeEventListener('visibilitychange', visibility);
      canvas.removeEventListener('webglcontextlost', lost);
      gpu?.free();
      soft?.dispose();
      gpu = null;
      soft = null;
      mesh = null;
      if (releaseContext && gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}
