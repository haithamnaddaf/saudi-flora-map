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

// Prefer the side with room. On small screens use the space above/below the touched point.
export function placeFieldCard(width, height, cardWidth, cardHeight, [x, y]) {
  const margin = 8,
    gap = 16
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
  let left, top
  if (x + gap + cardWidth <= width - margin || x - gap - cardWidth >= margin) {
    left = x + gap + cardWidth <= width - margin ? x + gap : x - cardWidth - gap
    top = y - Math.min(cardHeight * 0.36, 56)
  } else {
    left = x - cardWidth / 2
    top = height - y > y ? y + gap : y - cardHeight - gap
  }
  return [clamp(left, margin, width - cardWidth - margin), clamp(top, margin, height - cardHeight - margin)]
}
