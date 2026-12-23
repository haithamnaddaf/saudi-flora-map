import { anatomyPlants } from './anatomy-plants.js'
import { openLegacyModal } from './legacy-modal.js'

export function startExplorer({loadCatalog, hasCoverage, defaultUuid = '', editorPreview = false}) {
  const el = id => document.getElementById(id)
  const map = el('plant-map')
  const dialog = el('picker')
  const normalise = value => value.normalize('NFKD').replace(/[\u064b-\u065f\u0670\u0640]/g, '').toLowerCase().trim()
  const number = value => new Intl.NumberFormat('ar-SA-u-nu-arab').format(value)
  let catalog
  let searchSequence = 0
  let releasePicker = null
  let viewerRequest = null

  function closePicker() {
    if (releasePicker) {
      releasePicker()
      releasePicker = null
      ++searchSequence
    } else if (dialog.open) dialog.close()
  }

  function readContext() {
    const params = new URLSearchParams(location.search)
    const embed = params.get('embed') === '1'
    document.body.classList.toggle('embedded', embed)
    map.toggleAttribute('local-preview', editorPreview && !embed)
    const ids = [...params.getAll('uuid'), ...params.getAll('entryId')]
    const senses = params.getAll('senseId')
    const uuid = ids.length > 1 || senses.length > 1 || (!ids.length && senses.length) ? 'invalid-context' : ids[0] || ''
    const metric = params.get('metric') === 'trees' ? 'trees' : 'distribution'
    const gardenOverview = !editorPreview && !embed && !ids.length && !senses.length && params.get('view') === 'plants'
    const entry = gardenOverview ? anatomyPlants[0].uuid : uuid
    const parts = params.getAll('part')
    const view = gardenOverview ? 'anatomy' : params.get('view')
    viewerRequest = !editorPreview && entry && (view === 'anatomy' || view === '3d')
      ? { uuid: entry, view, overview: gardenOverview, part: !gardenOverview && parts.length === 1 && parts[0] === 'qitmir' ? 'qitmir' : null }
      : null
    map.setPlant(entry || (!embed && defaultUuid) || null, senses[0] || null, metric)
    el('examples').hidden = Boolean(entry) || embed
    openRequestedView()
  }

  function selectPlant(uuid, metric = 'distribution') {
    const url = new URL(location.href)
    viewerRequest = null
    for (const key of ['entryId', 'senseId', 'uuid', 'metric', 'view', 'part']) url.searchParams.delete(key)
    url.searchParams.set('uuid', uuid)
    if (metric === 'trees') url.searchParams.set('metric', metric)
    history.replaceState(null, '', url)
    map.setPlant(uuid, null, metric)
    el('examples').hidden = true
    closePicker()
  }

  function showMatches() {
    if (!catalog) return 0
    const q = normalise(el('query').value)
    const matches = catalog.plants.filter(plant => normalise(plant.name + ' ' + plant.scientificName + ' ' + plant.uuid).includes(q))
    el('search-count').textContent = matches.length ? number(matches.length) + ' نتائج' + (matches.length > 30 ? '؛ تظهر أول ٣٠ نتيجة. أضف جزءًا من الاسم لتضييق البحث.' : '')
      : 'لم نجد نباتًا مطابقًا. جرّب جزءًا من الاسم العربي أو العلمي.'
    const list = el('matches')
    list.textContent = ''
    list.append(...matches.slice(0, 30).map(plant => {
      const li = document.createElement('li')
      const button = document.createElement('button')
      button.type = 'button'
      const name = document.createElement('strong')
      name.textContent = plant.name
      const latin = document.createElement('bdi')
      latin.textContent = plant.scientificName
      latin.dir = 'ltr'
      const status = document.createElement('span')
      status.className = 'match-status'
      status.textContent = hasCoverage(plant) ? 'عرض الخريطة' : 'الانتشار غير متوفر'
      button.append(name, latin, status)
      button.addEventListener('click', () => selectPlant(plant.uuid))
      li.append(button)
      return li
    }))
    return matches.length
  }

  el('choose').addEventListener('click', async () => {
    if (releasePicker || dialog.open) return
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else releasePicker = openLegacyModal(dialog, el('choose'), el('query'), closePicker)
    el('query').value = ''
    el('query').focus()
    el('matches').textContent = ''
    el('search-count').textContent = 'جارٍ تحميل دليل النباتات…'
    const request = ++searchSequence
    try {
      if (!catalog) catalog = await loadCatalog()
      if (request === searchSequence) showMatches()
    } catch {
      if (request === searchSequence) el('search-count').textContent = 'تعذر تحميل دليل النباتات. أغلق النافذة ثم افتحها للمحاولة مجددًا.'
    }
  })
  el('close-picker').addEventListener('click', closePicker)
  dialog.addEventListener('close', () => ++searchSequence)
  el('query').addEventListener('input', showMatches)
  el('search').addEventListener('submit', event => {
    event.preventDefault()
    if (showMatches()) el('matches').querySelector('button').focus()
  })
  for (const button of document.querySelectorAll('[data-uuid]')) button.addEventListener('click', () => selectPlant(button.dataset.uuid, button.dataset.metric))

  const attribution = el('map-attribution')
  const attributionToggle = el('attribution-toggle')
  const attributionText = el('attribution-text')
  let attributionSeen = false, showingAttributionIntro = false, attributionHovered = false, attributionPinned = false
  function expandAttribution(open) {
    attributionText.hidden = !open
    attributionToggle.setAttribute('aria-expanded', String(open))
  }
  function closeAttributionIfIdle() {
    if (!showingAttributionIntro && !attributionPinned && !attributionHovered && !attribution.matches(':focus-within')) expandAttribution(false)
  }
  attribution.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch') return
    attributionHovered = true
    expandAttribution(true)
  })
  attribution.addEventListener('pointerleave', event => {
    if (event.pointerType === 'touch') return
    attributionHovered = false
    closeAttributionIfIdle()
  })
  attribution.addEventListener('focusin', () => expandAttribution(true))
  attribution.addEventListener('focusout', () => queueMicrotask(closeAttributionIfIdle))
  attributionToggle.addEventListener('click', () => {
    attributionPinned = !attributionPinned
    if (!attributionPinned) showingAttributionIntro = false
    expandAttribution(attributionPinned)
  })
  attribution.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return
    attributionPinned = showingAttributionIntro = false
    attributionToggle.focus({ preventScroll: true })
    expandAttribution(false)
  })
  document.addEventListener('pointerdown', event => {
    if (!attributionPinned || attribution.contains(event.target)) return
    attributionPinned = false
    closeAttributionIfIdle()
  })
  function openRequestedView() {
    if (!viewerRequest || map.queued || viewerRequest.uuid !== map.uuid || viewerRequest.uuid !== map.plant?.uuid) return
    const { view, overview, part } = viewerRequest
    const anatomy = view === 'anatomy'
    if (anatomy ? !map.hasAnatomy : !map.hasModel) return
    viewerRequest = null
    map.openPlantView(anatomy, overview, part)
  }
  map.addEventListener('flora-map:state', event => {
    openRequestedView()
    attribution.hidden = !event.detail.mapAvailable
    if (attribution.hidden) {
      attributionHovered = attributionPinned = false
      expandAttribution(false)
      return
    }
    if (!attributionSeen) {
      attributionSeen = showingAttributionIntro = true
      window.setTimeout(() => {
        showingAttributionIntro = false
        closeAttributionIfIdle()
      }, 5000)
    }
    expandAttribution(showingAttributionIntro)
  })
  map.addEventListener('flora-map:metric', event => {
    if (event.detail.uuid !== map.uuid) return
    const url = new URL(location.href)
    url.searchParams.set('uuid', map.uuid)
    if (event.detail.metric === 'trees') url.searchParams.set('metric', 'trees')
    else url.searchParams.delete('metric')
    history.replaceState(null, '', url)
  })
  window.addEventListener('popstate', readContext)
  readContext()
}
