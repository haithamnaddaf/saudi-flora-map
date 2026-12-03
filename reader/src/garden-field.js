import { gardenTreeHotspots } from './garden-tree-hotspots.js'
import { khuzamaHotspots } from './garden-herb-hotspots.js'
import { masks } from './garden-masks.js'
import { imagePoint, pickLandscape } from './sidr-picking.js'

export const gardenHotspots = { ...gardenTreeHotspots, khuzama: khuzamaHotspots }
const alt = {
  sidr: 'سدرة واسعة التاج ذات جذع متشعّب وأغصان متدلّية',
  palm: 'نخلة تحمل عذوق تمر متدلّية أسفل السعف، وإلى جوارها فسيلة',
  khuzama: 'خزامى برّية بأزهار بنفسجية وثمار صغيرة مجنّحة',
}
const order = ['palm', 'sidr', 'khuzama']

// Precomputed from the delivered silhouettes. Cross-origin embeds can pick the
// same leaflets without reading remote photographs back out of a canvas.
function silhouette(key) {
  const { width, height, bits } = masks[key]
  const bytes = Uint8Array.from(atob(bits), char => char.charCodeAt(0))
  const stride = Math.ceil(width / 8)
  return (u, v) => {
    const x = Math.floor(u * width), y = Math.floor(v * height)
    return (bytes[y * stride + (x >> 3)] & (128 >> (x & 7))) !== 0
  }
}

export function mountGarden(layer, stage, asset, onFailure) {
  const doc = stage.ownerDocument
  const portraits = new Map()
  let disposed = false
  function picture(large, small, fallback, attributes, onMissing, ready) {
    const box = doc.createElement('picture')
    Object.assign(box.dataset, attributes)
    const image = doc.createElement('img')
    const makeSource = (file, media) => {
      const source = doc.createElement('source')
      source.type = 'image/webp'
      if (media) source.media = media
      source.srcset = asset(file)
      box.append(source)
    }
    makeSource(large, '(min-width: 600px)')
    makeSource(small)
    box.append(image)
    let retried = false
    image.addEventListener('error', () => {
      if (disposed) return
      const jpgOrPng = asset(fallback)
      if (!retried && image.currentSrc !== jpgOrPng) {
        retried = true
        box.querySelectorAll('source').forEach(source => source.remove())
        image.src = jpgOrPng
        return
      }
      box.hidden = true
      onMissing?.()
    })
    if (ready) image.addEventListener('load', () => { if (!disposed) ready(image) })
    image.draggable = false
    return { box, image, load() { image.src = asset(fallback) } }
  }
  const ground = picture('sidr/wadi-ground.webp', 'garden/wadi-small.webp', 'sidr/wadi-ground.jpg', { terrain: '' })
  ground.image.alt = 'أرض حصوية تحيط بها جبال في وادٍ من بيئة المملكة'
  ground.image.dataset.gardenGround = ''
  layer.append(ground.box)
  ground.load()
  for (const key of order) {
    const entry = { mask: null, failed: false }
    const base = 'garden/' + key
    const art = picture(base + '-large.webp', base + '-small.webp', base + '-fallback.png', { plant: key }, () => {
      entry.mask = null
      entry.failed = true
      onFailure(key, [...portraits.values()].every(item => item.failed))
    }, () => {
      entry.mask = silhouette(key)
    })
    art.image.alt = alt[key]
    art.image.width = Math.round(gardenHotspots[key].ratio * 1000)
    art.image.height = 1000
    art.image.dataset.specimen = key
    if (key === 'sidr') art.image.dataset.sidrLandscape = ''
    art.image.className = 'garden-specimen'
    const shadow = doc.createElement('span')
    shadow.dataset.shadowFor = key
    shadow.className = 'garden-contact'
    shadow.setAttribute('aria-hidden', 'true')
    layer.append(shadow, art.box)
    Object.assign(entry, art)
    portraits.set(key, entry)
    art.load()
  }
  function frame(key) {
    const rect = portraits.get(key).image.getBoundingClientRect(), surface = stage.getBoundingClientRect()
    return { x: rect.x - surface.x - stage.clientLeft, y: rect.y - surface.y - stage.clientTop, w: rect.width, h: rect.height }
  }
  return {
    anchor(key, id) {
      const point = gardenHotspots[key].anchors[id]
      return point && !portraits.get(key).failed ? imagePoint(frame(key), point) : null
    },
    pick(x, y) {
      for (let i = order.length - 1; i >= 0; i--) {
        const key = order[i], entry = portraits.get(key), mask = entry.mask
        if (!mask || entry.failed) continue
        const bounds = frame(key), u = (x - bounds.x) / bounds.w, v = (y - bounds.y) / bounds.h
        if (!(u >= 0 && u < 1 && v >= 0 && v < 1)) continue
        if (!mask(u, v)) continue
        const hits = gardenHotspots[key]
        return { key, id: pickLandscape(bounds, hits.regions, x, y) || hits.defaultPart }
      }
      return null
    },
    layout() {
      if (stage.clientHeight) stage.style.setProperty('--garden-height', stage.clientHeight + 'px')
    },
    emphasize(key) {
      for (const [id, entry] of portraits) entry.box.toggleAttribute('data-featured', id === key)
    },
    available(key) { return !portraits.get(key).failed },
    dispose() { disposed = true; portraits.clear() },
  }
}
