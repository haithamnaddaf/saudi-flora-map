// Small Y-up mesh primitives shared by the interactive Sidr anatomy scenes.
export const TAU = 2 * Math.PI
export const UP = [0, 1, 0]
export const FRONT = [0, 0, 1]
export const add = (a, b) => a.map((v, i) => v + b[i])
export const sub = (a, b) => a.map((v, i) => v - b[i])
export const scale = (v, k) => v.map(x => k * x)
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
export const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0)
export const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
export const unit = v => scale(v, 1 / (Math.hypot(...v) || 1))
export const offset = (point, axis, distance) => add(point, scale(axis, distance))
export const horizontal = angle => [Math.cos(angle), 0, Math.sin(angle)]
export const rgb = hex => [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map(n => n / 255)
export const tint = (color, gain) => color.map(channel => Math.max(0, Math.min(1, channel * gain)))

export function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function frame(direction) {
  const n = unit(direction)
  const side = unit(cross(Math.abs(n[1]) > .91 ? FRONT : UP, n))
  return [side, cross(n, side)]
}

export class Part {
  constructor(id) {
    this.id = id
    this.positions = []
    this.colors = []
    this.indices = []
  }
  vertex(point, color) {
    const i = this.positions.length / 3
    this.positions.push(...point)
    this.colors.push(...color)
    return i
  }
  tri(a, b, c) { this.indices.push(a, b, c) }
  quad(a, b, c, d) { this.indices.push(a, b, c, a, c, d) }
  finish() {
    const Indices = this.positions.length / 3 < 65536 ? Uint16Array : Uint32Array
    return {id: this.id, positions: Float32Array.from(this.positions),
      colors: Float32Array.from(this.colors), indices: Indices.from(this.indices),
      ...(this.uv ? {uv: Float32Array.from(this.uv)} : {})}
  }
}

export function tube(part, points, radii, color, sides = 8, ridges = 0, capEnds = true) {
  const widths = typeof radii === 'number' ? points.map(() => radii) : radii
  let previousSide, first, last
  for (let i = 0; i < points.length; i++) {
    const along = unit(sub(points[Math.min(i+1, points.length-1)], points[Math.max(0, i-1)]))
    const side = previousSide && Math.abs(dot(previousSide, along)) < .98
      ? unit(sub(previousSide, scale(along, dot(previousSide, along)))) : frame(along)[0]
    previousSide = side
    const across = cross(along, side), row = []
    for (let j = 0; j < sides; j++) {
      const a = TAU*j/sides, phase = 5*a+.37*i+.3*Math.sin(2*a+i*.54)
      const groove = Math.cos(phase) + .43*Math.sin(2*phase+1.3*a)
      const radius = widths[i]*(1+ridges*groove)
      const point = add(points[i], add(scale(side, Math.cos(a)*radius), scale(across, Math.sin(a)*radius)))
      row.push(part.vertex(point, tint(color, 1+ridges*1.9*groove)))
    }
    if (!i) first = row
    else for (let j = 0; j < sides; j++) {
      const k = (j+1)%sides
      part.quad(last[j], last[k], row[k], row[j])
    }
    last = row
  }
  if (!capEnds) return
  for (let j = 1; j < sides - 1; j++) {
    part.tri(first[0], first[j+1], first[j])
    part.tri(last[0], last[j], last[j+1])
  }
}

// Samples a central line through each supplied landmark; yields softly jointed boughs.
export function curve(points, subdivisions = 3) {
  const sampled = []
  for (let i = 0; i < points.length-1; i++) {
    const a=points[Math.max(0,i-1)], b=points[i], c=points[i+1], d=points[Math.min(points.length-1,i+2)]
    for (let j=0; j<subdivisions; j++) {
      const t=j/subdivisions
      sampled.push(b.map((v,k)=>.5*(2*v+(-a[k]+c[k])*t+(2*a[k]-5*v+4*c[k]-d[k])*t*t+
        (-a[k]+3*v-3*c[k]+d[k])*t*t*t)))
    }
  }
  return [...sampled,points[points.length-1]]
}

export function taper(part, points, start, end, color, sides=8, subdivisions=2, ridges=0) {
  const centers=curve(points,subdivisions)
  tube(part,centers,centers.map((_,i)=>start+(end-start)*i/(centers.length-1)),color,sides,ridges)
}

export function ellipsoid(part, center, radii, color, sides=14, rings=8, basis=null) {
  const [x,y,z]=basis || [[1,0,0],UP,FRONT]
  const point=(ca, h, sa)=>add(center,add(scale(x,radii[0]*ca),add(scale(y,radii[1]*h),scale(z,radii[2]*sa))))
  const bottom=part.vertex(point(0,-1,0),tint(color,.89)), rows=[]
  for(let i=1;i<rings;i++){
    const t=Math.PI*i/rings-Math.PI/2, h=Math.sin(t), r=Math.cos(t), row=[]
    for(let k=0;k<sides;k++){
      const a=TAU*k/sides
      row.push(part.vertex(point(r*Math.cos(a),h,r*Math.sin(a)),tint(color,.98+.075*h+.025*Math.sin(2*a+t))))
    }
    rows.push(row)
  }
  const top=part.vertex(point(0,1,0),tint(color,1.07))
  for(let j=0;j<sides;j++){
    const k=(j+1)%sides
    part.tri(bottom,rows[0][j],rows[0][k])
    for(let i=1;i<rows.length;i++)part.quad(rows[i-1][j],rows[i][j],rows[i][k],rows[i-1][k])
    part.tri(rows[rows.length-1][j],top,rows[rows.length-1][k])
  }
}

// A continuous, creased leaf or floral lobe with pointed ends and no zero-area tip faces.
export function blade(part, at, levels, across, colorAt) {
  const root=part.vertex(at(0,0),colorAt(0,0)), rows=[]
  for(const t of levels){
    const row=[]
    for(const u of across)row.push(part.vertex(at(t,u),colorAt(t,u)))
    rows.push(row)
  }
  const tip=part.vertex(at(1,0),colorAt(1,0))
  for(let j=0;j<across.length-1;j++){
    part.tri(root,rows[0][j],rows[0][j+1])
    for(let i=1;i<rows.length;i++)part.quad(rows[i-1][j], rows[i][j], rows[i][j+1], rows[i-1][j+1])
    part.tri(rows[rows.length-1][j],tip,rows[rows.length-1][j+1])
  }
}

// An annular ellipsoid section with two exposed meridian faces. Angle zero is +X;
// removing a sector centred on +Z opens all layers to the initial view.
export function shell(part, center, radii, inner, outer, start, end, color, cutColor, options={}) {
  const n=options.sides||24, rings=options.rings||12, ripple=options.ripple||0
  const layers=[]
  for(const size of [outer,inner]){
    const pole=(sign)=>part.vertex(offset(center,UP,sign*radii[1]*size),color)
    const south=pole(-1), rows=[]
    for(let i=1;i<rings;i++){
      const lat=Math.PI*i/rings-Math.PI/2, h=Math.sin(lat), r=Math.cos(lat), row=[]
      for(let j=0;j<=n;j++){
        const a=start+(end-start)*j/n
        const wrinkle=Math.sin(9*a+2*h)*Math.sin(5*lat+1.7*a) + .44*Math.sin(17*a-6*lat)
        const k=size*(1+ripple*wrinkle*r)
        const point=add(center,[k*radii[0]*r*Math.cos(a),size*radii[1]*h,k*radii[2]*r*Math.sin(a)])
        const variation=options.colorAt ? options.colorAt(h,a,size) : tint(color,.98+.08*h+ripple*2.5*wrinkle)
        row.push(part.vertex(point,variation))
      }
      rows.push(row)
    }
    const north=pole(1), inside=layers.length>0
    for(let j=0;j<n;j++){
      if(inside)part.tri(south,rows[0][j+1],rows[0][j])
      else part.tri(south,rows[0][j],rows[0][j+1])
      for(let i=1;i<rows.length;i++){
        const face=[rows[i-1][j],rows[i][j],rows[i][j+1],rows[i-1][j+1]]
        part.quad(...(inside?face.reverse():face))
      }
      if(inside)part.tri(rows[rows.length-1][j+1],north,rows[rows.length-1][j])
      else part.tri(rows[rows.length-1][j],north,rows[rows.length-1][j+1])
    }
    layers.push([Array(n+1).fill(south),...rows,Array(n+1).fill(north)])
  }
  for(const edge of [0,n]){
    const faces=layers.map(layer=>layer.map(row=>{
      const idx=row[edge]*3
      return part.vertex(part.positions.slice(idx,idx+3),cutColor)
    }))
    for(let i=1;i<=rings;i++){
      const face=[faces[0][i-1],faces[0][i],faces[1][i],faces[1][i-1]]
      part.quad(...(edge?face.reverse():face))
    }
  }
}

// Bound a layer with two distinct surfaces. A partial revolution includes the
// cut faces. A full revolution is closed across its seam, including its poles.
export function sectionLayer(part, inner, outer, colorAt, cutColor, start, end, sides, rings, bands) {
  const full = end - start >= TAU - 0.00001
  const sectorCount = full ? sides : sides + 1
  const profiles = [outer, inner]
  const vertices = profiles.map((profile, layer) => {
    const pole = (sign) => part.vertex(profile(sign, 0), colorAt(sign, 0, layer))
    const bottom = pole(-1),
      top = pole(1)
    const rows = [Array(sectorCount).fill(bottom)]
    for (let j = 1; j < rings; j++) {
      const h = -Math.cos((Math.PI * j) / rings),
        row = []
      for (let s = 0; s < sectorCount; s++) {
        const a = start + ((end - start) * s) / sides
        row.push(part.vertex(profile(h, a), colorAt(h, a, layer)))
      }
      rows.push(row)
    }
    rows.push(Array(sectorCount).fill(top))
    for (let i = 0; i < sides; i++) {
      const k = (i + 1) % sectorCount
      if (layer === 0) part.tri(bottom, rows[1][i], rows[1][k])
      else part.tri(bottom, rows[1][k], rows[1][i])
      for (let j = 1; j < rings - 1; j++) {
        if (layer === 0) part.quad(rows[j][i], rows[j + 1][i], rows[j + 1][k], rows[j][k])
        else part.quad(rows[j][k], rows[j + 1][k], rows[j + 1][i], rows[j][i])
      }
      if (layer === 0) part.tri(rows[rings - 1][i], top, rows[rings - 1][k])
      else part.tri(rows[rings - 1][k], top, rows[rings - 1][i])
    }
    return rows
  })
  if (full) return

  for (const edge of [0, sides]) {
    const angle = edge ? end : start
    let previous
    for (let j = 0; j <= rings; j++) {
      const h = -Math.cos((Math.PI * j) / rings)
      const layers = vertices.map((rows) => {
        const k = rows[j][edge] * 3
        return part.positions.slice(k, k + 3)
      })
      const row = []
      for (let b = 0; b <= bands; b++) {
        const radius = b / bands
        const position = mix(layers[1], layers[0], radius)
        row.push(part.vertex(position, cutColor(position, h, angle, radius)))
      }
      if (previous)
        for (let b = 0; b < bands; b++) {
          if (edge) part.quad(previous[b], row[b], row[b + 1], previous[b + 1])
          else part.quad(previous[b + 1], row[b + 1], row[b], previous[b])
        }
      previous = row
    }
  }
}

// Closed latitude surface with one shared vertex at each pole.
export function outerSurface(part, profile, colorAt, sides, rings) {
  const bottom = part.vertex(profile(-1, 0), colorAt(-1, 0)),
    rows = []
  for (let j = 1; j < rings; j++) {
    const h = -Math.cos((Math.PI * j) / rings),
      row = []
    for (let i = 0; i < sides; i++) {
      const a = (TAU * i) / sides
      row.push(part.vertex(profile(h, a), colorAt(h, a)))
    }
    rows.push(row)
  }
  const top = part.vertex(profile(1, 0), colorAt(1, 0))
  for (let i = 0; i < sides; i++) {
    const k = (i + 1) % sides
    part.tri(bottom, rows[0][i], rows[0][k])
    for (let j = 1; j < rows.length; j++) part.quad(rows[j - 1][i], rows[j][i], rows[j][k], rows[j - 1][k])
    part.tri(rows[rows.length - 1][i], top, rows[rows.length - 1][k])
  }
}
