import styles from './sidr-viewer.css?inline'
import { anatomyPlants, anatomyFor } from './anatomy-plants.js'
import { gardenProfiles } from './garden-profiles.js'
import { mountGarden } from './garden-field.js'
import { createSidrRenderer } from './sidr-renderer.js'

let nextId = 0
const homeAngles = { tree: 5, root: 4, stem: 23, twig: 6, leaf: 3, flower: 7, corolla: 7, fruit: 7, seed: 4 }
const symbols = {
  'rotate-right': ['↷', 'تدوير يمينًا'],
  'rotate-left': ['↶', 'تدوير يسارًا'],
  'tilt-up': ['↑', 'إمالة لأعلى'],
  'tilt-down': ['↓', 'إمالة لأسفل'],
  'zoom-in': ['+', 'تكبير الجزء'],
  'zoom-out': ['−', 'تصغير الجزء'],
}

export function openPlantViewer({ plant, trigger, baseUrl, openLegacyModal, onClose, initialPointer = null, overview = false }) {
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
        <button type="button" data-act="expand" aria-expanded="false" autofocus>ملء الصفحة</button>
        <button type="button" data-act="close" class="sidr-icon" aria-label="إغلاق تشريح السدر" title="إغلاق تشريح السدر">×</button>
      </div>
    </header>
    <section class="sidr-drawing" aria-label="استكشاف أجزاء النبات">
      <div class="sidr-scene-frame">
        <div class="sidr-viewport" tabindex="0" role="group" aria-label="تدوير النبات وتحديد أجزائه" aria-describedby="${prefix}-tip">
          <div class="sidr-landscape" role="group" aria-label="السدر الشوكي ونخيل التمر والخزامى البرّية في وادٍ سعودي"></div>
          <span data-ground-shadow aria-hidden="true" hidden></span>
          <canvas class="sidr-canvas" role="img"></canvas>
          <span class="sidr-caption">رسم نباتي تقريبي</span>
          <span data-glow aria-hidden="true" hidden></span>
        </div>
        <section class="sidr-info" id="${prefix}-card" data-sidr-card hidden aria-labelledby="${prefix}-part-title">
          <div class="sidr-card-head"><div><h3 data-part-title id="${prefix}-part-title"></h3><p data-part-term lang="la" dir="ltr"></p></div>
            <button type="button" data-act="dismiss" class="sidr-icon" aria-label="إغلاق بطاقة الجزء" title="إغلاق بطاقة الجزء">×</button></div>
          <p data-part-text></p>
          <a class="sidr-citation" data-sidr-source target="_blank" rel="noopener noreferrer"></a>
          <div class="sidr-part-actions">
            <button type="button" data-act="detail" class="sidr-primary" hidden></button>
            <button type="button" data-act="separate" aria-pressed="false">افصل الجزء</button>
            <button type="button" data-act="isolate" aria-pressed="false">اعرض الجزء منفردًا</button>
            <button type="button" data-act="translate" aria-expanded="false" aria-controls="${prefix}-languages">ترجمة الاسم</button>
          </div>
          <div id="${prefix}-languages" class="sidr-languages" hidden><label>اللغة <select data-sidr-language><option value="en">الإنجليزية</option><option value="fr">الفرنسية</option></select></label>
            <bdi data-translation dir="ltr"></bdi></div>
        </section>
      </div>
      <div class="sidr-navigation">
        <div class="sidr-fruit-actions" hidden>
          <button type="button" data-act="peel" class="sidr-primary"></button>
          <button type="button" data-act="rewind">أعِد الطبقة السابقة</button>
          <a data-fruit-photo target="_blank" rel="noopener noreferrer"></a>
        </div>
        <div class="sidr-tools" role="group" aria-label="التحكم في المجسّم">
          <button type="button" data-act="model" class="sidr-primary">تدوير المجسّم</button>
          <button type="button" data-act="fruit"></button>
          <span class="sidr-camera"></span>
          <button type="button" data-act="assemble">إعادة تجميع النبتة</button>
        </div>
      </div>
      <p id="${prefix}-tip" class="sidr-tip"></p>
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
  let profile, scenes, sources, fruit, memory, field
  for (const option of anatomyPlants) plantSelect.add(new Option(option.name, option.key))
  const asset = (file) => new URL(file, baseUrl).href
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  for (const [id, [icon, name]] of Object.entries(symbols)) {
    const button = doc.createElement('button')
    button.type = 'button'
    button.dataset.act = id
    button.textContent = icon
    button.title = name
    button.setAttribute('aria-label', name)
    get('.sidr-camera').append(button)
  }
  const host = trigger.getRootNode()
  ;(host.nodeType === 11 ? host : doc.body).append(dialog)
  let renderer = null,
    sceneId = 'tree',
    photoMode = true,
    selected = null,
    preview = null
  let pinnedAt = null,
    origin = null,
    translated = false,
    isolated = false,
    fruitStage = 0
  let expanded = false,
    pointer = null,
    pendingHide = 0,
    layoutFrame = 0,
    closed = false
  let lock,
    releaseLegacy,
    cardObserver,
    swallowStageClick = false
  let suppressedHover = null, firstPointer = initialPointer
  const scene = () => scenes[sceneId]
  const announce = (message) => {
    status.textContent = message
  }
  const current = () => preview || selected
  function configureSpecies(next) {
    specimen = next
    profile = gardenProfiles[next.key]
    ;({ scenes, sources, fruit } = profile)
    // Part IDs repeat across plants; a detached sidr leaf must never detach a date frond.
    memory = new Map(Object.keys(scenes).map(id => [id, new Map()]))
    fruitStage = 0
    plantSelect.value = next.key
    stage.dataset.featured = next.key
    dialog.querySelector('h2').textContent = overview ? 'استكشف أجزاء النباتات' : 'تشريح ' + next.name
    get('.sidr-latin').textContent = next.scientificName
    const closeLabel = overview ? 'إغلاق استكشاف النباتات' : 'إغلاق تشريح ' + (next.key === 'sidr' ? 'السدر' : next.name)
    action('close').setAttribute('aria-label', closeLabel)
    action('close').title = closeLabel
    get('[data-entry-link]').href = sources.siwar.url
    get('[data-entry-link]').textContent = 'صور ' + next.name + ' في معجم سوار'
    get('[data-landscape-credit]').textContent = 'المشهد إعادة بناء تعليمية مولّدة استرشدت بصور النباتات الثلاثة في معجم سوار. وُضعت الخزامى في المقدّمة لتمييز أزهارها وثمارها.'
    action('fruit').textContent = fruit.shortcut
    sceneSelect.textContent = ''
    for (const [id, view] of Object.entries(scenes)) sceneSelect.add(new Option(view.name, id))
    showScene('tree')
  }
  function lookup(id) {
    if (specimen.key === 'sidr' && id === 'bark' && sceneId === 'tree') return scenes.stem.parts.find(p => p.id === id)
    return scene().parts.find(p => p.id === id)
  }
  function detailFor(part) {
    return specimen.key === 'sidr' && sceneId === 'tree' && part?.id === 'bark' ? 'stem' : part?.detail
  }
  function locate(id) {
    return photoMode ? field.anchor(specimen.key, id) : renderer?.anchor(id)
  }
  function setGlow(point) {
    glow.hidden = !point
    if (point) {
      glow.style.left = point[0] + 'px'
      glow.style.top = point[1] + 'px'
      stage.removeAttribute('data-clean-view')
    }
    stage.toggleAttribute('data-over-part', !!point)
    field?.emphasize(point && specimen.key)
  }
  function positionCard() {
    if (card.hidden) return
    const [x, y] = origin || locate(current()?.id) || [stage.clientWidth / 2, stage.clientHeight / 2]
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
      const view = dialog.getBoundingClientRect(),
        box = card.getBoundingClientRect()
      const top = Math.max(0, view.top) + 8,
        bottom = Math.min(window.innerHeight, view.bottom) - 8
      if (box.top < top) dialog.scrollTop += box.top - top
      else if (box.bottom > bottom) dialog.scrollTop += Math.min(box.top - top, box.bottom - bottom)
    })
  }
  function positionShadow() {
    const shadow = get('[data-ground-shadow]')
    if (shadow.hidden || !renderer) return
    const [x, y] = renderer.groundPoint()
    shadow.style.left = x + 'px'
    shadow.style.top = y + 'px'
  }
  function link(a, ref) {
    a.href = ref.url
    a.textContent = ref.label
    a.title = ref.label + ' (يفتح في نافذة جديدة)'
  }
  function updateChips() {
    for (const button of parts.children) {
      button.setAttribute('aria-pressed', String(selected?.id === button.dataset.part))
      button.toggleAttribute('data-detached', memory.get(sceneId).has(button.dataset.part))
    }
  }
  function updateCard() {
    const part = current()
    card.hidden = !part
    if (!part) return
    if (card.dataset.partId !== part.id) {
      card.dataset.partId = part.id
      card.scrollTop = 0
    }
    const pinned = !!selected && part.id === selected.id
    card.dataset.mode = pinned ? 'pinned' : 'hover'
    get('[data-part-title]').textContent = part.name
    const term = get('[data-part-term]')
    term.textContent = part.term
    term.lang = part.termLang || 'la'
    get('[data-part-text]').textContent = part.description
    link(get('[data-sidr-source]'), sources[part.source])
    const next = detailFor(part)
    action('detail').hidden = !next
    if (next) action('detail').textContent = 'استكشف ' + scenes[next].name
    const detached = memory.get(sceneId).has(part.id)
    action('separate').textContent = detached ? 'أعِد الجزء إلى مكانه' : 'افصل الجزء'
    action('separate').setAttribute('aria-pressed', String(detached))
    action('isolate').textContent = isolated ? 'اعرض الأجزاء معًا' : 'اعرض الجزء منفردًا'
    action('isolate').setAttribute('aria-pressed', String(isolated))
    action('translate').setAttribute('aria-expanded', String(translated && pinned))
    languages.hidden = !(translated && pinned)
    get('[data-translation]').textContent = part[language.value] || ''
    get('[data-translation]').lang = language.value
    positionCard()
  }
  function leaveHover() {
    preview = null
    origin = pinnedAt
    renderer?.hover(null)
    setGlow(selected ? pinnedAt || locate(selected.id) : null)
    updateCard()
  }
  function stopTimer() {
    window.clearTimeout(pendingHide)
    pendingHide = 0
  }
  function delayedLeave() {
    if (pendingHide) return
    pendingHide = window.setTimeout(() => {
      pendingHide = 0
      if (!card.matches(':hover') && !card.contains(dialog.getRootNode().activeElement)) leaveHover()
    }, 190)
  }
  function onPathToCard([x, y]) {
    if (!origin || card.hidden || y <= origin[1] || y + stage.clientTop > card.offsetTop) return false
    return Math.abs(x - origin[0]) <= glow.offsetWidth + (y - origin[1]) / 2
  }
  function hoverAt(hit, point) {
    const token = hit && hit.key + '/' + hit.id
    if (suppressedHover && token === suppressedHover) return
    suppressedHover = null
    if (!hit) {
      // Keep a slow pointer crossing empty space below an organ connected to
      // its card, including the gap outside the clipped picture.
      if (preview && onPathToCard(point)) {
        stopTimer()
        setGlow(origin)
        return
      }
      setGlow(null)
      delayedLeave()
      return
    }
    stopTimer()
    if (hit.key !== specimen.key) configureSpecies(anatomyPlants.find(item => item.key === hit.key))
    const id = hit.id, part = lookup(id)
    if (!part) return
    setGlow(point)
    renderer?.hover(id)
    if (preview?.id === id || (!preview && selected?.id === id)) {
      // Keep the short, downward path into the interactive card open. A move
      // across or up the same organ should bring its definition along.
      if (!onPathToCard(point)) {
        origin = point
        queueLayout()
      }
      return
    }
    preview = part
    origin = point
    updateCard()
  }
  function clearSelection() {
    stopTimer()
    selected = preview = origin = pinnedAt = null
    if (isolated) renderer?.isolate('')
    translated = isolated = false
    renderer?.select('')
    leaveHover()
    updateChips()
  }
  function navigation() {
    stage.dataset.mode = photoMode ? 'landscape' : 'model'
    stage.dataset.scene = sceneId
    picture.hidden = !photoMode
    if (photoMode) field.layout()
    get('.sidr-camera').hidden = photoMode
    action('fruit').hidden = !photoMode
    action('model').hidden = sceneId !== 'tree' || (!photoMode && !field.available(specimen.key))
    action('model').textContent = photoMode ? 'تدوير المجسّم' : 'العودة إلى المشهد الطبيعي'
    get('[data-ground-shadow]').hidden =
      photoMode || sceneId !== 'tree' || isolated || selected?.id === 'roots' || memory.get('tree').size > 0
    positionShadow()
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
    const cue = photoMode
      ? 'أشِر إلى جزء من أيّ نبات أو المسه لقراءة معناه. لإخفاء البطاقة، اضغط في أيّ مكان من الصورة.'
      : 'اسحب الجزء لفصله أو الفراغ للتدوير. اضغط على الرسم لإخفاء البطاقة.'
    get('.sidr-tip').textContent = cue
    get('.sidr-canvas').setAttribute('aria-hidden', String(photoMode))
    get('.sidr-canvas').setAttribute(
      'aria-label',
      scene().name +
        (isolated && selected ? '، ' + selected.name : '') +
        (photoMode ? '، مشهد النباتات الثلاثة' : '، رسم تشريحي ثلاثي الأبعاد'),
    )
  }
  function buildModel(keepCamera = false) {
    if (!renderer) renderer = createSidrRenderer(get('.sidr-canvas'), reducedMotion)
    renderer.setScene(
      profile.build(sceneId, fruitStage),
      memory.get(sceneId),
      homeAngles[sceneId] ?? 8,
      keepCamera,
    )
  }
  function showGround() {
    const ground = picture.querySelector('[data-garden-ground]')
    stage.style.setProperty('--sidr-ground', 'url("' + (ground.currentSrc || asset('sidr/wadi-ground.jpg')) + '")')
  }
  function startModel() {
    if (!photoMode) return
    photoMode = false
    // The opening photograph stays decoded, so returning to it is immediate.
    showGround()
    buildModel()
    if (selected) renderer.select(selected.id)
    navigation()
  }
  function showScene(id, natural = true) {
    if (!Object.prototype.hasOwnProperty.call(scenes, id)) return
    stopTimer()
    pointer = null
    sceneId = id
    suppressedHover = null
    stage.removeAttribute('data-clean-view')
    sceneSelect.value = id
    photoMode = id === 'tree' && natural && field.available(specimen.key) && !memory.get('tree').size
    selected = preview = pinnedAt = origin = null
    translated = isolated = false
    details.open = false
    card.hidden = true
    if (photoMode && renderer) {
      renderer.dispose()
      renderer = null
    }
    if (!photoMode) {
      if (id === 'tree') showGround()
      buildModel()
    }
    setGlow(null)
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
    navigation()
  }
  function pin(id, point = null, report = true) {
    const part = lookup(id)
    if (!part) return
    stopTimer()
    if (isolated && id !== selected?.id) {
      isolated = false
      renderer.isolate('')
    }
    if (photoMode && !field.anchor(specimen.key, id)) startModel()
    const neededStage = profile.minStage?.[id] ?? fruit.layers.indexOf(id)
    if (sceneId === 'fruit' && neededStage > fruitStage) {
      fruitStage = neededStage
      buildModel(true)
    }
    translated = selected?.id === id && translated
    selected = part
    preview = null
    pinnedAt = point
    origin = point
    if (!photoMode) {
      renderer.select(id)
      renderer.hover(null)
    }
    setGlow(point || locate(id))
    updateChips()
    navigation()
    updateCard()
    if (report) announce('الجزء المحدد ' + part.name)
  }
  function depth(delta) {
    const last = fruit.layers.length - 1
    const next = Math.max(0, Math.min(last, fruitStage + delta))
    if (next === fruitStage) return
    fruitStage = next
    memory.get('fruit').clear()
    isolated = false
    buildModel(true)
    pin(fruit.layers[next])
    revealCard()
    if ((next === last && delta > 0) || (next === 0 && delta < 0)) card.focus({ preventScroll: true })
  }
  function openModelForPart() {
    if (specimen.key === 'sidr' && photoMode && selected?.id === 'bark') {
      showScene('stem')
      pin('bark', null, false)
    } else if (photoMode) {
      startModel()
      pinnedAt = origin = null
    }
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
    if (!card.hidden) {
      clearSelection()
      stage.focus({ preventScroll: true })
    } else if (expanded) {
      setExpanded(false)
      action('expand').focus()
    } else close()
  }
  function handle(which) {
    if (which === 'close') return close()
    if (which === 'expand') return setExpanded(!expanded)
    if (which === 'dismiss') {
      clearSelection()
      stage.focus({ preventScroll: true })
      return
    }
    if (which === 'assemble') {
      for (const state of memory.values()) state.clear()
      fruitStage = 0
      showScene('tree')
      announce('أُعيد تجميع النبتة كاملة.')
      return
    }
    if (which === 'fruit') {
      fruitStage = 0
      memory.get('fruit').clear()
      showScene('fruit')
      action('peel').focus({ preventScroll: true })
      announce(fruit.titles[0])
      return
    }
    if (which === 'model') {
      if (photoMode) {
        startModel()
        clearSelection()
      } else {
        // A photograph shows the intact specimen. Restore its above-ground parts before returning.
        memory.get('tree').clear()
        showScene('tree')
      }
      stage.focus({ preventScroll: true })
      return
    }
    if (which === 'peel' || which === 'rewind') {
      depth(which === 'peel' ? 1 : -1)
      return
    }
    if (which in symbols) {
      startModel()
      preview = null
      pinnedAt = origin = null
      renderer.hover(null)
      switch (which) {
        case 'rotate-right':
          renderer.rotate(15)
          break
        case 'rotate-left':
          renderer.rotate(-15)
          break
        case 'tilt-up':
          renderer.rotate(0, 12)
          break
        case 'tilt-down':
          renderer.rotate(0, -12)
          break
        case 'zoom-in':
          renderer.zoomBy(1.22)
          break
        case 'zoom-out':
          renderer.zoomBy(1 / 1.22)
          break
      }
      positionShadow()
      setGlow(selected ? locate(selected.id) : null)
      updateCard()
      return
    }
    if (!current()) return
    if (preview) pin(preview.id, origin, false)
    if (which === 'detail') {
      const next = detailFor(selected),
        id = selected.id
      if (next) {
        showScene(next)
        if (id === 'bark') pin('bark')
        sceneSelect.focus({ preventScroll: true })
        announce('عُرض مشهد ' + scene().name)
      }
    } else if (which === 'translate') {
      translated = !translated
      updateCard()
      if (translated) language.focus({ preventScroll: true })
    } else if (which === 'isolate' || which === 'separate') {
      openModelForPart()
      pinnedAt = origin = null
      if (which === 'isolate') {
        isolated = !isolated
        renderer.isolate(isolated ? selected.id : '')
        announce(isolated ? 'عُرض ' + selected.name + ' منفردًا.' : 'عُرضت الأجزاء معًا.')
      } else {
        if (isolated) {
          isolated = false
          renderer.isolate('')
        }
        renderer.separate(selected.id)
        announce((memory.get(sceneId).has(selected.id) ? 'فُصل الجزء ' : 'أُعيد الجزء ') + selected.name)
      }
      updateChips()
      navigation()
      setGlow(locate(selected.id))
      updateCard()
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
    if (b?.dataset.part) {
      pin(b.dataset.part)
      revealCard()
      if (e.detail === 0) card.focus({ preventScroll: true })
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
  card.addEventListener('pointerenter', () => {
    stopTimer()
    if (current()) setGlow(origin || locate(current().id))
  })
  card.addEventListener('pointerleave', () => {
    if (preview) delayedLeave()
  })
  card.addEventListener('focusin', () => {
    stopTimer()
    if (preview) pin(preview.id, origin, false)
  })
  card.addEventListener('focusout', (e) => {
    if (!card.contains(e.relatedTarget) && preview) delayedLeave()
  })
  function coords(e) {
    const b = stage.getBoundingClientRect()
    return [e.clientX - b.left - stage.clientLeft, e.clientY - b.top - stage.clientTop]
  }
  function pick(x, y) {
    if (photoMode) return field.pick(x, y)
    const id = renderer?.pick(x, y)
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
  stage.addEventListener('pointerdown', (e) => {
    if (card.contains(e.target) || !e.isPrimary || e.button !== 0) return
    stopTimer()
    const [x, y] = coords(e)
    let hit = pick(x, y)
    if (!hit && e.pointerType === 'touch') {
      for (const [dx, dy] of [
        [5, 0],
        [-5, 0],
        [0, 5],
        [0, -5],
      ]) {
        hit = pick(x + dx, y + dy)
        if (hit) break
      }
    }
    pointer = { key: e.pointerId, id: hit?.id, plant: hit?.key, closeCard: !card.hidden, ox: x, oy: y, x, y, start: null, dragged: false }
    stage.setPointerCapture?.(e.pointerId)
    if (e.pointerType === 'mouse') stage.focus({ preventScroll: true })
  })
  frame.addEventListener('pointermove', (e) => {
    if (card.contains(e.target) || !e.isPrimary) return
    const [x, y] = coords(e)
    if (!pointer || pointer.key !== e.pointerId) {
      if (!dialog.hasAttribute('data-awaiting-input') && (e.pointerType === 'mouse' || e.pointerType === 'pen')) hoverAt(pick(x, y), [x, y])
      return
    }
    const dx = x - pointer.ox,
      dy = y - pointer.oy
    if (!pointer.dragged) {
      if (Math.hypot(dx, dy) < 5) return
      const gesture = pointer
      if (gesture.id) {
        if (gesture.plant !== specimen.key) configureSpecies(anatomyPlants.find(item => item.key === gesture.plant))
        pin(gesture.id, null, false)
        openModelForPart()
      } else {
        startModel()
        clearSelection()
      }
      pointer = gesture // a photo bark drag enters the wood cross-section
      gesture.dragged = true
      gesture.start = gesture.id ? renderer.getOffset(gesture.id) : null
      stage.dataset.dragging = ''
      card.hidden = true
      setGlow(null)
    }
    if (pointer.id && !isolated) renderer.movePart(pointer.id, pointer.start, dx, dy)
    else renderer.rotate((x - pointer.x) * 0.6, (y - pointer.y) * 0.45)
    positionShadow()
    pointer.x = x
    pointer.y = y
  })
  function finish(e, cancelled = false) {
    if (!pointer || pointer.key !== e.pointerId) return
    const { id, plant: plantKey, dragged, closeCard } = pointer
    if (!cancelled) swallowStageClick = true
    pointer = null
    delete stage.dataset.dragging
    if (stage.hasPointerCapture?.(e.pointerId)) stage.releasePointerCapture(e.pointerId)
    if (id && dragged && !isolated) {
      renderer.release(id)
      pin(id, null, false)
      announce((memory.get(sceneId).has(id) ? 'فُصل الجزء ' : 'أُعيد الجزء ') + selected.name)
    } else if (!dragged && !cancelled) {
      if (closeCard || !id) {
        clearSelection()
        stage.setAttribute('data-clean-view', '')
        suppressedHover = plantKey && plantKey + '/' + id
        if (closeCard) announce('أُغلقت بطاقة الجزء.')
      } else {
        if (plantKey !== specimen.key) configureSpecies(anatomyPlants.find(item => item.key === plantKey))
        pin(id, coords(e))
        if (e.pointerType === 'touch') revealCard()
      }
    }
    else {
      pinnedAt = origin = null
      setGlow(selected ? locate(selected.id) : null)
      updateCard()
    }
  }
  stage.addEventListener('pointerup', (e) => finish(e))
  stage.addEventListener('pointercancel', (e) => finish(e, true))
  stage.addEventListener('lostpointercapture', (e) => finish(e, true))
  frame.addEventListener('pointerleave', (e) => {
    if (!pointer && (e.pointerType === 'mouse' || e.pointerType === 'pen')) {
      if (card.contains(e.relatedTarget)) return
      suppressedHover = null
      if (!selected || preview) setGlow(null)
      delayedLeave()
    }
  })
  stage.addEventListener(
    'wheel',
    (e) => {
      if (card.contains(e.target)) return
      e.preventDefault()
      startModel()
      renderer.zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1)
      pinnedAt = origin = null
      positionShadow()
      leaveHover()
    },
    { passive: false },
  )
  stage.addEventListener('keydown', (e) => {
    if (card.contains(e.target)) return
    const which = {
      ArrowLeft: 'rotate-left',
      ArrowRight: 'rotate-right',
      ArrowUp: 'tilt-up',
      ArrowDown: 'tilt-down',
      '+': 'zoom-in',
      '=': 'zoom-in',
      '-': 'zoom-out',
      Home: 'assemble',
    }[e.key]
    if (which) {
      e.preventDefault()
      handle(which)
    }
  })
  function onResize() {
    field?.layout()
    pinnedAt = origin = null
    if (current()) setGlow(locate(current().id))
    queueLayout()
  }
  window.addEventListener('resize', onResize)
  dialog.addEventListener('scroll', queueLayout, { passive: true })
  if (typeof ResizeObserver === 'function') {
    cardObserver = new ResizeObserver(() => {
      field?.layout()
      positionShadow()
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
      if (photoMode && (allMissing || (key === specimen.key && selected))) {
        clearSelection()
        startModel()
      }
      announce('تعذّر تحميل صورة ' + anatomyPlants.find(item => item.key === key).name + '. يمكنك استكشاف أجزائه من القائمة.')
    })
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else releaseLegacy = openLegacyModal(dialog, trigger, action('expand'), escape)
    configureSpecies(specimen)
    action('expand').focus({ preventScroll: true })
  } catch (error) {
    cleanup()
    throw error
  }
  return { close }
}
