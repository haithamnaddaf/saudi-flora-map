// These coordinates use the same centred cover crop as the responsive landscape.
export function landscapeFrame(width, height, image, fit = 'cover') {
  const scale = (fit === 'contain' ? Math.min : Math.max)(width / image.width, height / image.height)
  const w = image.width * scale,
    h = image.height * scale
  return { x: (width - w) / 2, y: (height - h) / 2, w, h }
}

export function imagePoint(frame, point) {
  return [frame.x + point[0] * frame.w, frame.y + point[1] * frame.h]
}

export function pickLandscape(frame, regions, x, y) {
  const nx = (x - frame.x) / frame.w,
    ny = (y - frame.y) / frame.h
  for (const { id, polygon } of regions) {
    let inside = false
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const [ax, ay] = polygon[i],
        [bx, by] = polygon[j]
      if (ay > ny !== by > ny && nx < ((bx - ax) * (ny - ay)) / (by - ay) + ax) inside = !inside
    }
    if (inside) return id
  }
  return null
}
