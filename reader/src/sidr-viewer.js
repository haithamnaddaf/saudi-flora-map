import styles from './sidr-viewer.css?inline'
import { anatomyPlants, anatomyFor } from './anatomy-plants.js'
import { gardenProfiles } from './garden-profiles.js'
import { mountGarden } from './garden-field.js'
import { createSidrRenderer } from './sidr-renderer.js'
import { palmSeedScene, palmSeedViews, palmWitnesses } from './palm-quran-map.js'

let nextId = 0
const homeAngles = { tree: 5, root: 4, stem: 23, twig: 6, leaf: 3, flower: 7, corolla: 7, fruit: 7, qitmir: 4, seed: 4 }
export function openPlantViewer({ plant, trigger, baseUrl, openLegacyModal, onClose, initialPointer = null, overview = false, initialPart = null }) {
  const doc = trigger.ownerDocument
  const prefix = 'sidr-dissection-' + ++nextId
  const dialog = doc.createElement('dialog')
  dialog.className = 'sidr-dialog'
  dialog.setAttribute('data-awaiting-input', '')
  dialog.lang = 'ar'
  dialog.dir = 'rtl'
  dialog.setAttribute('aria-modal', 'true')
  dialog.setAttribute('role', 'dialog')
  dialog.setAttribute('aria-labelledby', prefix + '-title')
  dialog.setAttribute('data-uds-component', 'modal')
  dialog.innerHTML = `
    <header class="sidr-heading">
      <div class="sidr-name"><h2 id="${prefix}-title"></h2><p class="sidr-latin" lang="la" dir="ltr"></p></div>
      <div class="sidr-actions">
        <label class="sidr-field"><span>النبات</span><select data-anatomy-plant></select></label>
        <label class="sidr-field"><span>المشهد</span><select data-sidr-scene></select></label>
        <button type="button" data-act="qitmir" hidden>شاهد القطمير داخل التمرة</button>
        <button type="button" data-act="expand" aria-expanded="false" autofocus>ملء الصفحة</button>
        <button type="button" data-act="close" class="sidr-icon" aria-label="إغلاق تشريح السدر" title="إغلاق تشريح السدر">×</button>
      </div>
    </header>
    <section class="sidr-drawing" aria-label="استكشاف أجزاء النبات">
      <p class="sidr-study-note" hidden>القطمير هو الغشاء الفاتح. رُفع طرفه في الرسم لتظهر النواة البنيّة تحته.</p>
      <div class="sidr-scene-frame">
        <div class="sidr-viewport" tabindex="0" role="group" aria-label="اختيار النبات واستكشاف أجزائه" aria-describedby="${prefix}-tip">
          <div class="sidr-landscape" role="group" aria-label="السدر الشوكي ونخيل التمر والخزامى البرّية في وادٍ سعودي"></div>
          <canvas class="sidr-canvas" role="img"></canvas>
          <span class="sidr-caption">رسم نباتي تقريبي</span>
          <span data-glow aria-hidden="true" hidden></span>
        </div>
        <section class="sidr-info" id="${prefix}-card" data-sidr-card hidden aria-labelledby="${prefix}-part-title">
          <div class="sidr-card-head">
            <h3 data-part-title id="${prefix}-part-title"></h3>
            <button type="button" class="sidr-part-reveal" data-act="definition" aria-expanded="false" aria-controls="${prefix}-definition"></button>
          </div>
          <div id="${prefix}-definition" data-definition-body hidden>
            <p data-part-term lang="la" dir="ltr"></p>
            <p data-part-text></p>
            <a class="sidr-citation" data-sidr-source target="_blank" rel="noopener noreferrer"></a>
            <div class="sidr-part-actions">
              <button type="button" data-act="detail" class="sidr-primary" hidden></button>
              <button type="button" data-act="quran" aria-expanded="false" aria-controls="${prefix}-quran" hidden>في القرآن الكريم</button>
              <button type="button" data-act="translate" aria-expanded="false" aria-controls="${prefix}-languages">ترجمة الاسم</button>
            </div>
            <div id="${prefix}-languages" class="sidr-languages" hidden>
              <label>اللغة <select data-sidr-language><option value="en">الإنجليزية</option><option value="fr">الفرنسية</option></select></label>
              <bdi data-translation dir="ltr"></bdi>
            </div>
          </div>
        </section>
        <p id="${prefix}-tip" class="sidr-tip"></p>
      </div>
      <section class="palm-witness" id="${prefix}-quran" data-palm-quran hidden></section>
      <div class="sidr-navigation">
        <div class="sidr-seed-views" role="group" aria-label="أوجه نواة التمرة وبدء إنباتها" hidden></div>
        <div class="sidr-fruit-actions" hidden>
          <button type="button" data-act="peel" class="sidr-primary"></button>
          <button type="button" data-act="rewind">أعِد الطبقة السابقة</button>
          <a data-fruit-photo target="_blank" rel="noopener noreferrer"></a>
        </div>
        <div class="sidr-tools" role="group" aria-label="استكشاف النبات">
          <button type="button" data-act="explode" class="sidr-primary">فكّك النبات طوليًا</button>
          <button type="button" data-act="fruit"></button>
          <button type="button" data-act="assemble">إعادة تجميع النبتة</button>
        </div>
      </div>
      <div class="sidr-parts" role="group" aria-label="أجزاء المشهد"></div>
    </section>
    <details class="sidr-note"><summary>عن الرسم ومصادره</summary><p data-scene-note></p><p data-landscape-credit></p>
      <a data-entry-link target="_blank" rel="noopener noreferrer"></a>
      <ul data-scene-sources></ul></details>
    <p role="status" aria-live="polite" class="sidr-status" data-sidr-status></p>`
  const style = doc.createElement('style')
  style.textContent = styles
  dialog.prepend(style)
  const get = (s) => dialog.querySelector(s)
  const action = (id) => get('[data-act="' + id + '"]')
  const stage = get('.sidr-viewport'),
    parts = get('.sidr-parts'),
    card = get('[data-sidr-card]')
  const frame = get('.sidr-scene-frame')
  const picture = get('.sidr-landscape'), plantSelect = get('[data-anatomy-plant]')
  const glow = get('[data-glow]'),
    sceneSelect = get('[data-sidr-scene]')
  const languages = get('.sidr-languages'),
    language = get('[data-sidr-language]')
  const details = get('.sidr-note'),
    status = get('[data-sidr-status]')
  let specimen = anatomyFor(plant.uuid) || anatomyPlants[0]
  let profile, scenes, sources, fruit, field
  for (const option of anatomyPlants) plantSelect.add(new Option(option.name, option.key))
  const asset = (file) => new URL(file, baseUrl).href
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const host = trigger.getRootNode()
  ;(host.nodeType === 11 ? host : doc.body).append(dialog)
  let renderer = null, sceneId = 'tree', photoMode = true, fruitStage = 0
  let activePart = null, origin = null, pinned = false, definitionOpen = false, translated = false
  let expanded = false, closed = false, pointer = null, firstPointer = initialPointer
  let suppressedHover = null, pendingHide = 0, layoutFrame = 0, swallowStageClick = false
  let lock, releaseLegacy, cardObserver
  const panel = get('[data-palm-quran]'), seedViews = get('.sidr-seed-views')
  let seedView = 'section', witnessPanel = null, witnessRequest = 0
  const palmSeed = () => specimen.key === 'palm' && sceneId === 'seed'
  const scene = () => palmSeed() ? palmSeedScene(scenes.seed, seedView) : scenes[sceneId]
  for (const [id, view] of Object.entries(palmSeedViews)) {
    const button = doc.createElement('button')
    button.type = 'button'
    button.dataset.seedView = id
    button.textContent = view.label
    seedViews.append(button)
  }
  const hasGarden = () => anatomyPlants.some(plant => field.available(plant.key))
  const announce = (message) => {
    status.textContent = message
  }
  function configureSpecies(next, firstScene = 'tree') {
    specimen = next
    profile = gardenProfiles[next.key]
    ;({ scenes, sources, fruit } = profile)
    fruitStage = 0
    plantSelect.value = next.key
    stage.dataset.featured = next.key
    const closeLabel = overview ? 'إغلاق استكشاف النباتات' : 'إغلاق تشريح ' + (next.key === 'sidr' ? 'السدر' : next.name)
    action('close').setAttribute('aria-label', closeLabel)
    action('close').title = closeLabel
    get('[data-entry-link]').href = sources.siwar.url
    get('[data-entry-link]').textContent = 'صور ' + next.name + ' في معجم سوار'
    get('[data-landscape-credit]').textContent = 'المشهد إعادة بناء تعليمية مولّدة استرشدت بصور النباتات الثلاثة في معجم سوار. وُضعت الخزامى في المقدّمة لتمييز أزهارها وثمارها.'
    action('fruit').textContent = fruit.shortcut
    sceneSelect.textContent = ''
    for (const [id, view] of Object.entries(scenes)) sceneSelect.add(new Option(view.name, id))
    showScene(firstScene)
  }
  function lookup(id) {
    return scene().parts.find(p => p.id === id)
  }
  function locate(id) {
    return photoMode ? field.anchor(specimen.key, id) : renderer?.anchor(id)
  }
  function setGlow(point, plantKey = specimen.key) {
    glow.hidden = !point
    if (point) {
      glow.style.left = point[0] + 'px'
      glow.style.top = point[1] + 'px'
      stage.removeAttribute('data-clean-view')
    }
    stage.toggleAttribute('data-over-part', !!point)
    field?.emphasize(point && photoMode ? plantKey : null)
  }
  function positionCard() {
    if (card.hidden) return
    const [x, y] = origin || locate(activePart?.id) || [stage.clientWidth / 2, stage.clientHeight / 2]
    const anchorY = stage.clientTop + Math.max(0, Math.min(stage.clientHeight, y))
    const bottom = Math.min(window.innerHeight, dialog.getBoundingClientRect().bottom)
    card.style.setProperty('--sidr-point-x', (stage.clientLeft + x) + 'px')
    card.style.setProperty('--sidr-point-y', anchorY + 'px')
    card.style.setProperty('--sidr-room', (bottom - stage.getBoundingClientRect().top - anchorY) + 'px')
  }
  function queueLayout() {
    if (layoutFrame || closed) return
    layoutFrame = requestAnimationFrame(() => {
      layoutFrame = 0
      positionCard()
    })
  }
  function revealCard() {
    requestAnimationFrame(() => {
      if (closed || card.hidden) return
      positionCard()
      const view = dialog.getBoundingClientRect(), box = card.getBoundingClientRect()
      const top = Math.max(0, view.top) + 12, bottom = Math.min(window.innerHeight, view.bottom) - 12
      const point = origin || locate(activePart?.id)
      const partY = point ? stage.getBoundingClientRect().top + stage.clientTop + point[1] : box.top
      // Focus on a part chip can scroll its organ above a short screen.
      // Keep both the organ and its disclosure in view; a long body scrolls internally.
      const upperLimit = Math.min(box.top, partY) - top
      const lowerLimit = action('definition').getBoundingClientRect().bottom - bottom
      const delta = Math.max(lowerLimit, Math.min(upperLimit, Math.max(0, box.bottom - bottom)))
      if (Math.abs(delta) > 0.5) dialog.scrollTop += delta
    })
  }
  function link(a, ref) {
    a.href = ref.url
    a.textContent = ref.label
    a.title = ref.label + ' (يفتح في نافذة جديدة)'
  }
  function updateChips() {
    for (const button of parts.children) {
      button.setAttribute('aria-pressed', String(pinned && activePart?.id === button.dataset.part))
    }
  }
  function updateCard() {
    card.hidden = !activePart
    const reveal = action('definition')
    card.dataset.expanded = String(definitionOpen)
    reveal.setAttribute('aria-expanded', String(definitionOpen))
    get('[data-definition-body]').hidden = !definitionOpen
    action('quran').hidden = !definitionOpen || !palmWitnesses(specimen.key, sceneId, activePart?.id).length
    if (!activePart) return
    const part = activePart
    card.dataset.partId = part.id
    card.dataset.mode = pinned ? 'pinned' : 'hover'
    get('[data-part-title]').textContent = part.name
    reveal.setAttribute('aria-label', (definitionOpen ? 'إخفاء تعريف ' : 'عرض تعريف ') + part.name)
    if (definitionOpen) {
      const term = get('[data-part-term]')
      term.textContent = part.term
      term.lang = part.termLang || 'la'
      get('[data-part-text]').textContent = part.description
      link(get('[data-sidr-source]'), sources[part.source])
      const next = part.detail
      action('detail').hidden = !next
      if (next) action('detail').textContent = 'استكشف ' + scenes[next].name
      action('translate').setAttribute('aria-expanded', String(translated))
      languages.hidden = !translated
      get('[data-translation]').textContent = part[language.value] || ''
      get('[data-translation]').lang = language.value
    }
    positionCard()
  }
  function stopTimer() {
    window.clearTimeout(pendingHide)
    pendingHide = 0
  }
  function clearSelection() {
    stopTimer()
    closeWitness()
    activePart = origin = null
    pinned = definitionOpen = translated = false
    renderer?.select('')
    renderer?.hover(null)
    setGlow(null)
    updateCard()
    updateChips()
  }
  function closeWitness(restoreFocus = false) {
    if (panel.hidden && !witnessPanel) return
    witnessRequest++
    witnessPanel?.dispose()
    witnessPanel = null
    panel.hidden = true
    panel.removeAttribute('aria-busy')
    panel.removeAttribute('aria-labelledby')
    panel.removeAttribute('data-current-witness')
    panel.replaceChildren()
    action('quran').setAttribute('aria-expanded', 'false')
    if (restoreFocus && !action('quran').hidden) action('quran').focus()
  }
  async function openWitness() {
    if (!panel.hidden) return closeWitness(true)
    const keys = palmWitnesses(specimen.key, sceneId, activePart?.id)
    if (!definitionOpen || !keys.length) return
    const request = ++witnessRequest
    action('quran').setAttribute('aria-expanded', 'true')
    panel.hidden = false
    panel.setAttribute('aria-busy', 'true')
    panel.textContent = 'جارٍ تحميل الشاهد…'
    try {
      const { mountPalmQuran } = await import('./palm-quran-panel.js')
      if (request !== witnessRequest || closed) return
      witnessPanel = mountPalmQuran(panel, keys)
      witnessPanel.focus()
    } catch {
      if (request !== witnessRequest || closed) return
      panel.innerHTML = '<p role="alert">تعذّر تحميل الشاهد. تحقق من اتصالك ثم أعد المحاولة.</p><button type="button" data-act="retry-quran">إعادة المحاولة</button> <button type="button" data-act="close-quran">العودة إلى الجزء</button>'
      action('retry-quran').focus()
    } finally {
      if (request === witnessRequest) panel.removeAttribute('aria-busy')
    }
  }
  function delayedLeave() {
    if (pendingHide || pinned) return
    pendingHide = window.setTimeout(() => {
      pendingHide = 0
      if (!pinned && !card.matches(':hover') && !card.contains(dialog.getRootNode().activeElement)) clearSelection()
    }, 220)
  }
  function onPathToCard([x, y]) {
    if (!origin || card.hidden || y <= origin[1]) return false
    const base = stage.getBoundingClientRect(), box = card.getBoundingClientRect()
    const bottom = box.top - base.top - stage.clientTop
    if (y > bottom || bottom <= origin[1]) return false
    const fraction = (y - origin[1]) / (bottom - origin[1])
    const localLeft = box.left - base.left - stage.clientLeft, margin = 8
    const left = origin[0] + fraction * (Math.min(origin[0], localLeft) - origin[0]) - margin
    const right = origin[0] + fraction * (Math.max(origin[0], localLeft + box.width) - origin[0]) + margin
    return x >= left && x <= right
  }
  function hoverAt(hit, point) {
    if (definitionOpen) return
    const token = hit && hit.key + '/' + hit.id
    if (suppressedHover && token === suppressedHover) return
    suppressedHover = null
    if (photoMode) {
      setGlow(hit ? point : null, hit?.key)
      return
    }
    // Keep a continuous path into the arrow, even if it crosses a finer organ.
    if (onPathToCard(point)) { stopTimer(); return }
    if (!hit) {
      if (!pinned) delayedLeave()
      return
    }
    const part = lookup(hit.id)
    if (!part) return
    stopTimer()
    if (activePart?.id !== part.id) {
      pinned = translated = false
      renderer.select('')
      activePart = part
      card.scrollTop = 0
      updateChips()
    }
    origin = point
    renderer.hover(part.id)
    setGlow(point)
    updateCard()
  }
  function navigation() {
    stage.dataset.mode = photoMode ? 'landscape' : 'model'
    stage.dataset.scene = sceneId
    action('qitmir').hidden = specimen.key !== 'palm' || sceneId === 'qitmir'
    get('.sidr-study-note').hidden = sceneId !== 'qitmir'
    seedViews.hidden = !palmSeed()
    if (palmSeed()) {
      stage.dataset.seedView = seedView
      for (const button of seedViews.children) button.setAttribute('aria-pressed', String(button.dataset.seedView === seedView))
    } else delete stage.dataset.seedView
    const exploded = !photoMode && sceneId === 'tree'
    stage.toggleAttribute('data-exploded', exploded)
    sceneSelect.options[0].text = exploded ? 'الأجزاء المفكّكة' : scenes.tree.name
    const sharedGarden = overview && photoMode
    get('h2').textContent = sharedGarden ? 'استكشف أجزاء النباتات'
      : (overview ? 'أجزاء ' : 'تشريح ') + specimen.name
    const latin = get('.sidr-latin')
    latin.textContent = specimen.scientificName
    latin.style.visibility = sharedGarden ? 'hidden' : 'visible'
    picture.setAttribute('aria-hidden', String(!photoMode))
    field.layout()
    action('explode').hidden = !photoMode && sceneId === 'tree'
    action('explode').textContent = photoMode ? 'فكّك النبات طوليًا' : 'العودة إلى الأجزاء المفكّكة'
    action('assemble').hidden = photoMode || !hasGarden()
    action('fruit').hidden = sceneId === 'fruit'
    get('.sidr-fruit-actions').hidden = sceneId !== 'fruit'
    if (sceneId === 'fruit') {
      stage.dataset.layer = String(fruitStage)
      action('peel').disabled = fruitStage === fruit.layers.length - 1
      action('peel').textContent = fruit.actions[fruitStage] || fruit.titles[fruitStage]
      action('rewind').disabled = fruitStage === 0
      const a = get('[data-fruit-photo]')
      a.href = sources[fruit.references[fruitStage]].url
      a.textContent = fruit.referenceLabels[fruitStage]
      a.title = a.textContent + ' (يفتح في نافذة جديدة)'
    } else delete stage.dataset.layer
    const gardenTip = field.available(specimen.key) ? 'اضغط على نبات لتفكيكه طوليًا.'
      : 'تعذّر تحميل صورة ' + specimen.name + '، يمكنك تفكيكه بالزر أسفل المشهد.'
    get('.sidr-tip').textContent = photoMode ? gardenTip
      : 'أشِر إلى جزء أو المسه لعرض اسمه، ثم اضغط السهم لقراءة تعريفه.'
    const canvas = get('.sidr-canvas')
    canvas.setAttribute('aria-hidden', String(photoMode))
    canvas.setAttribute('aria-label', specimen.name + '، ' + (exploded ? 'أجزاء النبات مفكّكة طوليًا' : scene().name))
  }
  function buildModel() {
    if (!renderer) renderer = createSidrRenderer(get('.sidr-canvas'), reducedMotion)
    const vertical = sceneId === 'tree' ? { vertical: true, build: profile.build } : undefined
    renderer.setScene(profile.build(sceneId, fruitStage, palmSeed() ? seedView : undefined), new Map(), homeAngles[sceneId], false, vertical)
  }
  function showScene(id, natural = true) {
    if (!Object.prototype.hasOwnProperty.call(scenes, id)) return
    clearSelection()
    pointer = suppressedHover = null
    stage.removeAttribute('data-clean-view')
    if (id !== 'seed' || sceneId !== 'seed') seedView = 'section'
    sceneId = sceneSelect.value = id
    photoMode = id === 'tree' && natural && hasGarden()
    if (id !== 'fruit') fruitStage = 0
    details.open = false
    // Set the canvas visibility before measuring it. The habitat stays mounted.
    navigation()
    if (photoMode) {
      renderer?.dispose()
      renderer = null
    } else buildModel()
    const s = scene()
    get('[data-scene-note]').textContent = s.note
    get('[data-landscape-credit]').hidden = id !== 'tree'
    const list = get('[data-scene-sources]')
    list.textContent = ''
    for (const key of new Set([s.source, ...(s.references || []), ...s.parts.map((p) => p.source)])) {
      if (!sources[key] || key === 'siwar') continue
      const li = doc.createElement('li'),
        a = doc.createElement('a')
      link(a, sources[key])
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      li.append(a)
      list.append(li)
    }
    parts.textContent = ''
    for (const part of s.parts) {
      const b = doc.createElement('button')
      b.type = 'button'
      b.dataset.part = part.id
      b.setAttribute('aria-controls', prefix + '-card')
      b.textContent = part.name
      parts.append(b)
    }
    updateChips()
    if (id === 'qitmir') {
      pin('membrane', null, false)
      revealCard()
    }
  }
  function pin(id, point = null, report = true) {
    const part = lookup(id)
    if (!part) return
    stopTimer()
    closeWitness()
    const neededStage = profile.minStage?.[id] ?? fruit.layers.indexOf(id)
    if (sceneId === 'fruit' && neededStage > fruitStage) {
      fruitStage = neededStage
      buildModel()
      navigation()
    }
    pinned = true
    definitionOpen = translated = false
    activePart = part
    // An immediate selection may arrive before the opening animation settles.
    const moving = renderer?.finishUnfold()
    origin = moving || !point ? locate(id) : point
    renderer?.select(id)
    renderer?.hover(null)
    card.scrollTop = 0
    setGlow(origin)
    updateChips()
    updateCard()
    if (report) announce('الجزء المحدد ' + part.name)
  }
  function depth(delta) {
    const next = Math.max(0, Math.min(fruit.layers.length - 1, fruitStage + delta))
    if (next === fruitStage) return
    fruitStage = next
    buildModel()
    navigation()
    pin(fruit.layers[next], null, false)
    announce(fruit.titles[next])
    revealCard()
    if (action(delta > 0 ? 'peel' : 'rewind').disabled) action('definition').focus({ preventScroll: true })
  }
  function setExpanded(value) {
    expanded = value
    dialog.toggleAttribute('data-expanded', value)
    action('expand').setAttribute('aria-expanded', String(value))
    action('expand').textContent = value ? 'تصغير الإطار' : 'ملء الصفحة'
    if (value) {
      lock = doc.createElement('style')
      lock.textContent = ':root{overflow:hidden!important}'
      doc.head.append(lock)
    } else {
      lock?.remove()
      lock = null
    }
    renderer?.resize()
    onResize()
  }
  function cleanup() {
    if (closed) return
    closed = true
    closeWitness()
    stopTimer()
    cancelAnimationFrame(layoutFrame)
    cardObserver?.disconnect()
    window.removeEventListener('resize', onResize)
    renderer?.dispose()
    field?.dispose()
    lock?.remove()
    releaseLegacy?.()
    dialog.remove()
    if (!releaseLegacy && trigger.isConnected && !trigger.hidden) trigger.focus({ preventScroll: true })
    onClose?.()
  }
  function close() {
    if (!releaseLegacy && dialog.open) dialog.close()
    cleanup()
  }
  function escape() {
    if (!panel.hidden) closeWitness(true)
    else if (!card.hidden) {
      clearSelection()
      stage.focus({ preventScroll: true })
    } else if (expanded) {
      setExpanded(false)
      action('expand').focus()
    } else close()
  }
  function handle(which) {
    if (which === 'close') return close()
    if (which === 'close-quran') return closeWitness(true)
    if (which === 'retry-quran') {
      closeWitness()
      return openWitness()
    }
    if (which === 'expand') return setExpanded(!expanded)
    if (which === 'qitmir' && specimen.key === 'palm') {
      showScene('qitmir')
      action('definition').focus({ preventScroll: true })
      return
    }
    if (which === 'assemble' || which === 'explode') {
      const assemble = which === 'assemble'
      showScene('tree', assemble)
      stage.focus({ preventScroll: true })
      announce(assemble ? 'أُعيد تجميع ' + specimen.name : 'ظهرت أجزاء ' + specimen.name)
      return
    }
    if (which === 'fruit') {
      fruitStage = 0
      showScene('fruit')
      action('peel').focus({ preventScroll: true })
      announce(fruit.titles[0])
      return
    }
    if (which === 'peel' || which === 'rewind') {
      depth(which === 'peel' ? 1 : -1)
      return
    }
    if (!activePart) return
    if (which === 'quran') return openWitness()
    if (which === 'definition') {
      stopTimer()
      pinned = true
      definitionOpen = !definitionOpen
      if (!definitionOpen) closeWitness()
      translated = false
      renderer?.select(activePart.id)
      updateChips()
      updateCard()
      if (definitionOpen) revealCard()
    } else if (which === 'detail') {
      const next = activePart.detail
      if (next) {
        showScene(next)
        sceneSelect.focus({ preventScroll: true })
        announce('عُرض مشهد ' + scene().name)
      }
    } else if (which === 'translate') {
      translated = !translated
      updateCard()
      if (translated) language.focus({ preventScroll: true })
    }
  }
  // A card can appear under a released finger before the browser synthesizes its click.
  // Only the gesture on the drawing is consumed; the next real tap or key remains usable.
  dialog.addEventListener(
    'pointerdown',
    () => {
      swallowStageClick = false
    },
    true,
  )
  dialog.addEventListener(
    'keydown',
    () => {
      swallowStageClick = false
    },
    true,
  )
  dialog.addEventListener(
    'click',
    (e) => {
      if (!swallowStageClick) return
      swallowStageClick = false
      e.preventDefault()
      e.stopImmediatePropagation()
    },
    true,
  )
  dialog.addEventListener('click', (e) => {
    const b = e.target.closest('button')
    if (b?.dataset.seedView && palmSeed() && Object.hasOwn(palmSeedViews, b.dataset.seedView)) {
      seedView = b.dataset.seedView
      showScene('seed')
      announce('عُرض ' + palmSeedViews[seedView].label)
    } else if (b?.dataset.part) {
      if (photoMode) showScene('tree', false)
      pin(b.dataset.part)
      revealCard()
      if (e.detail === 0) action('definition').focus({ preventScroll: true })
    } else if (b?.dataset.act) handle(b.dataset.act)
  })
  card.tabIndex = -1
  plantSelect.addEventListener('change', () => {
    configureSpecies(anatomyPlants.find(item => item.key === plantSelect.value))
    announce('النبات المحدد ' + specimen.name)
  })
  sceneSelect.addEventListener('change', () => {
    showScene(sceneSelect.value)
    announce('عُرض مشهد ' + scene().name)
  })
  language.addEventListener('change', () => {
    updateCard()
    announce(get('[data-translation]').textContent)
  })
  card.addEventListener('pointerenter', stopTimer)
  card.addEventListener('pointerleave', delayedLeave)
  card.addEventListener('focusin', stopTimer)
  card.addEventListener('focusout', (event) => {
    if (!card.contains(event.relatedTarget)) delayedLeave()
  })
  function coords(e) {
    const b = stage.getBoundingClientRect()
    return [e.clientX - b.left - stage.clientLeft, e.clientY - b.top - stage.clientTop]
  }
  function pick(x, y, touch = false) {
    if (photoMode) return field.pick(x, y)
    const id = renderer?.pick(x, y, touch ? 6 : 2)
    return id ? { key: specimen.key, id } : null
  }
  // A native pointer cannot be repositioned by a page. Park an accessible focus
  // cue on Expand, and ignore layout-generated moves under a stationary pointer.
  function armEntry() { dialog.removeAttribute('data-awaiting-input') }
  dialog.addEventListener('pointermove', e => {
    if (!dialog.hasAttribute('data-awaiting-input')) return
    if (!firstPointer || e.clientX !== firstPointer[0] || e.clientY !== firstPointer[1]) armEntry()
    firstPointer = [e.clientX, e.clientY]
  }, true)
  dialog.addEventListener('pointerdown', armEntry, true)
  dialog.addEventListener('keydown', armEntry, true)
  stage.addEventListener('pointerdown', e => {
    if (!e.isPrimary) { pointer = null; return }
    if (e.button !== 0) return
    stopTimer()
    const [x, y] = coords(e)
    const touch = e.pointerType === 'touch'
    let hit = pick(x, y, touch)
    if (!hit && touch && photoMode) {
      for (const [dx, dy] of [[5, 0], [-5, 0], [0, 5], [0, -5]]) {
        hit = pick(x + dx, y + dy)
        if (hit) break
      }
    }
    pointer = { key: e.pointerId, hit, x, y, moved: false }
    if (e.pointerType === 'mouse') stage.focus({ preventScroll: true })
  })
  frame.addEventListener('pointermove', e => {
    if (!e.isPrimary || card.contains(e.target)) return
    const point = coords(e)
    if (pointer?.key === e.pointerId) {
      if (Math.hypot(point[0] - pointer.x, point[1] - pointer.y) > 7) pointer.moved = true
    } else if (!e.buttons && !dialog.hasAttribute('data-awaiting-input') && e.pointerType !== 'touch') {
      hoverAt(pick(...point), point)
    }
  })
  stage.addEventListener('pointercancel', () => { pointer = null })
  stage.addEventListener('pointerup', e => {
    if (pointer?.key !== e.pointerId) return
    const { hit, x, y, moved } = pointer
    pointer = null
    swallowStageClick = true
    const point = coords(e)
    if (moved || Math.hypot(point[0] - x, point[1] - y) > 7) return
    if (photoMode && hit) {
      const next = anatomyPlants.find(item => item.key === hit.key)
      if (next !== specimen) configureSpecies(next)
      handle('explode')
    } else if (!hit || definitionOpen || (pinned && activePart?.id === hit.id)) {
      clearSelection()
      stage.setAttribute('data-clean-view', '')
      suppressedHover = hit && hit.key + '/' + hit.id
    } else {
      pin(hit.id, point)
      if (e.pointerType === 'touch') revealCard()
    }
  })
  frame.addEventListener('pointerleave', e => {
    if (e.pointerType === 'touch' || card.contains(e.relatedTarget)) return
    if (pointer && e.buttons) pointer.moved = true
    if (!pinned) {
      if (photoMode) setGlow(null)
      delayedLeave()
    }
    suppressedHover = null
  })
  stage.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    if (photoMode) handle('explode')
    else if (activePart) action('definition').focus()
    else parts.querySelector('button')?.focus()
  })
  function onResize() {
    field?.layout()
    renderer?.resize()
    origin = activePart ? locate(activePart.id) : null
    if (activePart) setGlow(origin)
    queueLayout()
  }
  window.addEventListener('resize', onResize)
  dialog.addEventListener('scroll', queueLayout, { passive: true })
  if (typeof ResizeObserver === 'function') {
    cardObserver = new ResizeObserver(() => {
      field?.layout()
      queueLayout()
    })
    cardObserver.observe(stage)
    cardObserver.observe(card)
  }
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault()
    escape()
  })
  dialog.addEventListener('close', cleanup)
  try {
    field = mountGarden(picture, stage, asset, (key, allMissing) => {
      if (closed) return
      if (photoMode && allMissing) showScene('tree', false)
      else navigation()
      announce('تعذّر تحميل صورة ' + anatomyPlants.find(item => item.key === key).name + '. يمكنك استكشاف أجزائه من القائمة.')
    })
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else releaseLegacy = openLegacyModal(dialog, trigger, action('expand'), escape)
    const firstScene = specimen.key === 'palm' && initialPart === 'qitmir' ? 'qitmir' : 'tree'
    configureSpecies(specimen, firstScene)
    if (firstScene === 'qitmir') armEntry()
    action(firstScene === 'qitmir' ? 'definition' : 'expand').focus({ preventScroll: true })
  } catch (error) {
    cleanup()
    throw error
  }
  return { close }
}
