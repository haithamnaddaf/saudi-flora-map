import { presentAreaName } from './area-name.js'

const SVG_NS = 'http://www.w3.org/2000/svg'
const OVERVIEW = [110, 0, 590, 500]
const MAX_ZOOM = 32
const LABEL_POSITIONS = { 'SA-09': [343.2, 453.7], 'SA-11': [313, 368] }
// Mainland anchor points in the reader's ADM1 projection. Neighbouring names
// sit on separate rows in the country overview, including on narrow phones.
const REGION_LABEL_ANCHORS = {
  'SA-01': [420, 279], 'SA-02': [306.3, 323], 'SA-03': [271, 242],
  'SA-04': [555, 322], 'SA-05': [359.3, 197.5], 'SA-06': [312, 161],
  'SA-07': [201, 127], 'SA-08': [356, 92], 'SA-09': [346, 459],
  'SA-10': [442, 426], 'SA-11': [314, 360], 'SA-12': [248, 57],
  'SA-14': [352, 393],
}
let instance = 0

// Administrative drawing geometry only. Observation coordinates are never read.
export function projectCoordinates(longitude, latitude) {
  return [130 + (longitude - 34.5) * 26, 10 + (32.5 - latitude) * 29]
}
function svg(document, tag, attributes = {}, text) {
  const node = document.createElementNS(SVG_NS, tag)
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value))
  if (text !== undefined) node.textContent = text
  return node
}
function pathBounds(path) {
  const numbers = path.match(/[-+]?(?:\d*\.?\d+)(?:e[-+]?\d+)?/gi)?.map(Number) || []
  const xs = numbers.filter((_, index) => index % 2 === 0), ys = numbers.filter((_, index) => index % 2 === 1)
  return xs.length ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] : null
}
const intersects = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

function regionLabelAnchor(area, bounds) {
  const anchor = REGION_LABEL_ANCHORS[area.id]
  if (bounds && anchor && anchor[0] >= bounds[0] && anchor[0] <= bounds[2] && anchor[1] >= bounds[1] && anchor[1] <= bounds[3]) return anchor
  return area.label
}


/** Each hit target keeps its original administrative boundary while the reader-facing face lifts above it. */
export function mountMap(container, areas, callbacks = {}, { editorView = false } = {}) {
  if (!container?.ownerDocument || !Array.isArray(areas)) throw new TypeError('A DOM container and administrative areas are required')
  const ids = new Set()
  for (const area of areas) {
    if (!area?.id || ids.has(area.id) || typeof area.path !== 'string' || !Array.isArray(area.label) || area.label.length !== 2 || !area.label.every(Number.isFinite)) {
      throw new TypeError('Each administrative area requires a unique id, boundary and label anchor')
    }
    ids.add(area.id)
  }
  const document = container.ownerDocument, window = document.defaultView
  const number = ++instance
  const patternId = 'flora-regional-evidence-' + number
  const map = svg(document, 'svg', {
    class: editorView ? 'flora-regions-map' : 'flora-regions-map flora-reader-map', viewBox: OVERVIEW.join(' '), preserveAspectRatio: 'xMidYMid meet',
    role: 'group', 'aria-label': 'الأماكن المذكورة للنبات في المملكة العربية السعودية',
    lang: 'ar', dir: 'rtl', focusable: 'false', 'data-mode': editorView ? 'named-places' : 'regional-distribution',
  })
  const description = svg(document, 'desc', {}, editorView
    ? 'التظليل المصمت لمحافظة مذكورة في المصدر، والمخطط لمنطقة لم يحدد مصدرها محافظة. اختر مكانًا لفتح مصادره. التظليل لا يعني انتشار النبات في كامل المساحة.'
    : 'يفسّر مفتاح الخريطة درجات اللون داخل المناطق. تنقّل بالأسهم بين المناطق، أو المس المنطقة لإبرازها.')
  const definitions = svg(document, 'defs')
  if (editorView) {
    const pattern = svg(document, 'pattern', { id: patternId, width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' })
    pattern.append(svg(document, 'rect', { width: 8, height: 8, class: 'flora-pattern-background' }), svg(document, 'path', { d: 'M0 0V8', class: 'flora-pattern-line' }))
    definitions.append(pattern)
  }
  const regions = svg(document, 'g', { class: 'flora-map-geography' })
  const governorates = svg(document, 'g', { class: 'flora-map-governorates' })
  const outline = svg(document, 'g', { class: 'flora-map-outline', 'aria-hidden': 'true' })
  const halo = svg(document, 'path', { class: 'flora-map-outline-halo', 'fill-rule': 'evenodd' })
  const stroke = svg(document, 'path', { class: 'flora-map-outline-stroke', 'fill-rule': 'evenodd' })
  const labels = svg(document, 'g', { class: 'flora-map-labels', 'aria-hidden': 'true' })
  outline.append(halo, stroke)
  const relief = svg(document, 'g', { class: 'flora-map-relief', 'aria-hidden': 'true', 'pointer-events': 'none' })
  map.append(description, definitions, regions)
  if (editorView) map.append(governorates, outline, labels)
  else map.append(relief, labels)
  const listeners = [], widths = new Map()
  let documented = new Set(), selected = null, hovered = null, focused = null, destroyed = false, view = [...OVERVIEW]
  let pointerFocus = null, zoomAnchor = null
  let regionalValues = new Map()
  const viewport = () => [view[0], view[1], view[0] + view[2], view[1] + view[3]]
  const visible = (x, y) => x >= view[0] && x <= view[0] + view[2] && y >= view[1] && y <= view[1] + view[3]
  const token = (name, fallback) => parseFloat(window.getComputedStyle(map).getPropertyValue(name)) || fallback
  function listen(node, type, handler) { node.addEventListener(type, handler); listeners.push(() => node.removeEventListener(type, handler)) }
  // A reader can inspect the grey state as well. Only the editor opens source records.
  const canInteract = id => documented.has(id) || (!editorView && documented.size > 0 && nodes.has(id))
  function notify(action, id, event) { if (!destroyed && canInteract(id)) callbacks['onPlace' + action]?.(id, event) }
  function activate(id, event) {
    if (!canInteract(id)) return
    if (!editorView) {
      const wasSelected = selected === id
      clearReaderEmphasis()
      zoomAnchor = wasSelected ? null : id
      if (!wasSelected) {
        selected = id
        const path = nodes.get(id).path
        path.setAttribute('aria-pressed', 'true')
        path.classList.add('is-selected')
      }
      refreshOutline()
    }
    notify('Select', id, event)
  }
  function clearReaderEmphasis() {
    for (const id of [selected, hovered, focused]) {
      const path = nodes.get(id)?.path
      path?.classList.remove('is-selected', 'is-hovered', 'is-focused')
      if (path && canInteract(id)) path.setAttribute('aria-pressed', 'false')
    }
    selected = hovered = focused = null
    refreshOutline()
  }
  const visibleAreas = editorView ? areas : areas.filter(area => area.level !== 'governorate')
  const nodes = new Map(visibleAreas.map(area => {
    const level = area.level === 'governorate' ? 'governorate' : 'region'
    const path = svg(document, 'path', { class: 'flora-map-area flora-map-' + level, 'data-area': area.id, 'data-level': level, d: area.path, 'fill-rule': 'evenodd', role: 'img', tabindex: '-1' })
    path.setAttribute(level === 'region' ? 'data-region' : 'data-governorate', area.id)
    const bounds = pathBounds(area.path)
    const [x, y] = editorView
      ? (level === 'region' && LABEL_POSITIONS[area.id]) || area.label
      : regionLabelAnchor(area, bounds)
    const label = svg(document, 'text', {
      class: 'flora-map-label', x, y, 'text-anchor': 'middle', 'dominant-baseline': 'middle',
    }, editorView ? area.name : presentAreaName(area))
    if (editorView) labels.append(label)
    else {
      const slot = svg(document, 'g', { class: 'flora-region-label-slot' })
      label.setAttribute('data-region-label', area.id)
      slot.append(label); labels.append(slot)
    }
    ;(level === 'region' ? regions : governorates).append(path)
    const entry = { area, level, path, label, x, y, bounds }
    if (!editorView) listen(path, 'pointerdown', () => { pointerFocus = area.id })
    listen(path, 'pointerenter', event => {
      if (!canInteract(area.id) || event.pointerType === 'touch') return
      if (!editorView && (selected || focused || hovered)) clearReaderEmphasis()
      hovered = area.id; path.classList.add('is-hovered'); refreshOutline(); notify('Enter', area.id, event)
    })
    if (callbacks.onPlaceMove) listen(path, 'pointermove', event => {
      if (event.pointerType !== 'touch') notify('Move', area.id, event)
    })
    listen(path, 'pointerleave', event => {
      if (event.pointerType === 'touch') return
      if (hovered === area.id) hovered = null
      path.classList.remove('is-hovered'); refreshOutline(); notify('Leave', area.id, event)
    })
    listen(path, 'click', event => activate(area.id, event))
    listen(path, 'focus', event => {
      if (!canInteract(area.id)) return
      if (!editorView) {
        if (pointerFocus === area.id) { pointerFocus = null; return }
        clearReaderEmphasis()
        zoomAnchor = area.id
      }
      focused = area.id; path.classList.add('is-focused'); refreshOutline(); notify('Focus', area.id, event)
    })
    listen(path, 'blur', event => {
      if (focused === area.id) focused = null
      path.classList.remove('is-focused'); refreshOutline(); notify('Leave', area.id, event)
    })
    listen(path, 'keydown', event => {
      if (!canInteract(area.id)) return
      pointerFocus = null
      if (['Enter', ' '].includes(event.key)) {
        event.preventDefault(); if (!event.repeat) activate(area.id, event)
      } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
        const horizontal = ['ArrowLeft', 'ArrowRight'].includes(event.key), direction = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1
        const next = [...nodes.values()].filter(other => other !== entry && canInteract(other.area.id) && visible(other.x, other.y) && (horizontal ? other.x - x : other.y - y) * direction > 0)
          .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]
        if (next) { event.preventDefault(); next.path.focus() }
      }
    })
    return [area.id, entry]
  }))
  if (!editorView) {
    listen(document, 'pointerdown', event => {
      const target = event.composedPath().find(node => node?.hasAttribute?.('data-area'))
      if (!map.contains(target || null) || !canInteract(target?.getAttribute('data-area'))) {
        pointerFocus = null
        clearReaderEmphasis()
      }
    })
    listen(document, 'keydown', event => {
      if (event.key === 'Escape') { zoomAnchor = null; clearReaderEmphasis() }
    })
  }
  function refreshOutline() {
    const entry = nodes.get(focused || selected || hovered), show = entry && canInteract(entry.area.id)
    if (!editorView) {
      const id = show ? entry.area.id : ''
      const previous = relief.getAttribute('data-active-area') || ''
      if (previous === id) return
      nodes.get(previous)?.label.parentNode.classList.remove('is-lifted')
      relief.textContent = ''
      relief.removeAttribute('data-active-area')
      relief.removeAttribute('data-band')
      if (show) {
        relief.setAttribute('data-active-area', id)
        relief.setAttribute('data-band', entry.path.getAttribute('data-band'))
        entry.label.parentNode.classList.add('is-lifted')
        const shape = { d: entry.area.path, 'fill-rule': 'evenodd' }
        relief.append(
          svg(document, 'path', { ...shape, class: 'flora-relief-edge' }),
          svg(document, 'path', { ...shape, class: 'flora-relief-face' })
        )
      }
      callbacks.onEmphasisChange?.(id)
      return
    }
    outline.classList.toggle('is-visible', Boolean(show))
    if (show) { halo.setAttribute('d', entry.area.path); stroke.setAttribute('d', entry.area.path) }
  }
  function scale() {
    const matrix = map.getScreenCTM?.()
    if (matrix && Math.hypot(matrix.a, matrix.b) > 0) return Math.hypot(matrix.a, matrix.b)
    const rect = map.getBoundingClientRect()
    return rect.width && rect.height ? Math.min(rect.width / view[2], rect.height / view[3]) : 1
  }
  function layout() {
    if (destroyed) return
    const bounds = viewport(), zoom = OVERVIEW[2] / view[2], ratio = scale()
    map.classList.toggle('is-zoomed', zoom > 1.001)
    for (const [id, entry] of nodes) {
      entry.path.setAttribute('tabindex', canInteract(id) && (!entry.bounds || intersects(entry.bounds, bounds)) ? '0' : '-1')
    }
    const gap = token('--uds-space-xs', 4) / ratio
    if (!editorView) {
      // SVG coordinates scale with the camera; the lift keeps a constant screen distance.
      map.style.setProperty('--flora-relief-distance', gap + 'px')
      // The same size applies to all names, including when a label crosses a border.
      // Clamp the projected size to the design system's legible screen-size range.
      const fontPixels = Math.min(token('--uds-text-md-size', 16),
        Math.max(token('--uds-text-xs-size', 12), token('--uds-text-sm-size', 14) * ratio))
      for (const { label } of nodes.values()) label.setAttribute('font-size', fontPixels / ratio)
      return
    }
    const fontPixels = token('--uds-text-sm-size', 14), font = fontPixels / ratio
    const candidates = [], occupied = []
    for (const [id, entry] of nodes) {
      entry.label.style.visibility = 'hidden'; entry.label.setAttribute('font-size', font)
      if (!visible(entry.x, entry.y)) continue
      const active = id === selected || id === focused || id === hovered
      if (entry.level === 'governorate' && !active && !documented.has(id) && zoom < 3) continue
      const key = fontPixels + '|' + entry.label.getAttribute('class') + '|' + entry.area.name
      if (!widths.has(key)) {
        const measured = entry.label.getComputedTextLength?.()
        widths.set(key, measured > 0 ? measured * ratio : [...entry.area.name].length * fontPixels * .6)
      }
      const width = widths.get(key) / ratio
      if (!active && entry.bounds && entry.bounds[2] - entry.bounds[0] < width) continue
      candidates.push({ label: entry.label, box: [entry.x - width / 2 - gap, entry.y - font - gap, entry.x + width / 2 + gap, entry.y + font + gap], priority: active ? 4 : documented.has(id) ? 3 : entry.level === 'region' ? 1 : 0 })
    }
    candidates.sort((a, b) => b.priority - a.priority)
    for (const item of candidates) {
      const box = item.box
      if (box[0] < bounds[0] || box[1] < bounds[1] || box[2] > bounds[2] || box[3] > bounds[3] || occupied.some(other => intersects(box, other))) continue
      occupied.push(box); item.label.style.visibility = 'visible'
    }
  }
  function viewState() { const zoom = OVERVIEW[2] / view[2]; return { zoom, viewBox: [...view], canZoomIn: zoom < MAX_ZOOM - .001, canZoomOut: zoom > 1.001, isOverview: zoom <= 1.001 } }
  function setView(next) {
    if (destroyed) return
    const width = Math.min(OVERVIEW[2], Math.max(OVERVIEW[2] / MAX_ZOOM, next[2])), height = width * OVERVIEW[3] / OVERVIEW[2]
    const x = Math.min(OVERVIEW[0] + OVERVIEW[2] - width, Math.max(OVERVIEW[0], next[0] + next[2] / 2 - width / 2))
    const y = Math.min(OVERVIEW[1] + OVERVIEW[3] - height, Math.max(OVERVIEW[1], next[1] + next[3] / 2 - height / 2))
    view = [x, y, width, height]; map.setAttribute('viewBox', view.join(' ')); layout(); callbacks.onViewChange?.(viewState())
  }
  function fitAreas(areaIds, inwardOnly = false) {
    const matched = [...areaIds].map(id => nodes.get(id)?.bounds).filter(Boolean)
    if (destroyed || !matched.length) return false
    const b = [Math.min(...matched.map(a => a[0])), Math.min(...matched.map(a => a[1])), Math.max(...matched.map(a => a[2])), Math.max(...matched.map(a => a[3]))]
    const width = Math.max(OVERVIEW[2] / MAX_ZOOM, (b[2] - b[0]) * 1.2, (b[3] - b[1]) * 1.2 * OVERVIEW[2] / OVERVIEW[3]), height = width * OVERVIEW[3] / OVERVIEW[2]
    if (inwardOnly && width >= view[2] - .001) return false
    setView([(b[0] + b[2] - width) / 2, (b[1] + b[3] - height) / 2, width, height]); return true
  }
  container.append(map)
  const resize = () => { layout(); if (!destroyed) callbacks.onViewChange?.(viewState()) }
  const observer = window.ResizeObserver ? new window.ResizeObserver(resize) : null
  if (observer) observer.observe(map); else listen(window, 'resize', resize)
  if (editorView) document.fonts?.ready.then(() => { if (!destroyed) { widths.clear(); layout() } })
  const api = {
    update(next = {}) {
      if (destroyed) return
      if (!editorView && 'regionalValues' in next) {
        clearReaderEmphasis()
        zoomAnchor = null
        regionalValues = next.regionalValues
      }
      if (next.description) description.textContent = next.description
      if ('documented' in next) documented = new Set([...(next.documented || [])].filter(id => nodes.has(id)))
      if ('selected' in next) selected = canInteract(next.selected) ? next.selected : null
      if (!canInteract(selected)) selected = null
      if (!canInteract(hovered)) hovered = null
      if (!canInteract(focused)) focused = null
      for (const [id, entry] of nodes) {
        const shown = documented.has(id)
        entry.path.classList.toggle('is-documented', shown); entry.label?.classList.toggle('is-documented', shown)
        entry.path.classList.toggle('is-selected', id === selected); entry.path.classList.toggle('is-hovered', id === hovered); entry.path.classList.toggle('is-focused', id === focused)
        entry.label?.classList.toggle('is-governorate', entry.level === 'governorate')
        const name = presentAreaName({ ...entry.area, level: entry.level })
        if (editorView) {
          entry.path.style.fill = shown && entry.level === 'region' ? 'url(#' + patternId + ')' : ''
          entry.path.setAttribute('aria-label', name + (shown ? '، مكان مذكور في المصدر، عرض المصادر' : '، لا بيانات معروضة لهذا النبات'))
        } else {
          const value = regionalValues.get(id)
          const band = value?.band || 'none'
          const detail = value?.label || 'لا تتوفر بيانات'
          entry.path.setAttribute('data-band', band)
          entry.label.parentNode.setAttribute('data-band', band)
          entry.path.setAttribute('aria-label', detail.includes(entry.area.name) ? detail : name + '، ' + detail)
        }
        const interactive = canInteract(id)
        entry.path.setAttribute('role', interactive ? 'button' : 'img')
        if (editorView && !shown && entry.level === 'governorate') entry.path.setAttribute('aria-hidden', 'true')
        else entry.path.removeAttribute('aria-hidden')
        if (interactive) entry.path.setAttribute('aria-pressed', String(id === selected)); else entry.path.removeAttribute('aria-pressed')
      }
      refreshOutline(); layout()
    },
    zoomIn() {
      const anchor = canInteract(zoomAnchor) ? nodes.get(zoomAnchor) : null
      if (anchor && fitAreas([zoomAnchor], true)) return
      const width = view[2] / 1.6, height = view[3] / 1.6
      const centerX = anchor ? anchor.x : view[0] + view[2] / 2
      const centerY = anchor ? anchor.y : view[1] + view[3] / 2
      setView([centerX - width / 2, centerY - height / 2, width, height])
    },
    zoomOut() { setView([view[0] - view[2] * .3, view[1] - view[3] * .3, view[2] * 1.6, view[3] * 1.6]) },
    fitArea(id) { return fitAreas([id]) }, fitAreas,
    reset() { zoomAnchor = null; setView([...OVERVIEW]) }, getViewState: viewState,
    destroy() { if (destroyed) return; destroyed = true; observer?.disconnect(); listeners.forEach(remove => remove()); nodes.clear(); widths.clear(); map.remove() },
  }
  api.update()
  return api
}
