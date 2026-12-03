import styles from './sidr-viewer.css?inline'
import { sidrScenes, sidrSources } from './sidr-content.js'
import { buildSidrScene } from './sidr-geometry.js'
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

export function openPlantViewer({ plant, trigger, openLegacyModal, onClose }) {
  const doc = trigger.ownerDocument,
    prefix = 'sidr-dissection-' + ++nextId
  const dialog = doc.createElement('dialog')
  dialog.className = 'sidr-dialog'
  dialog.lang = 'ar'
  dialog.dir = 'rtl'
  dialog.setAttribute('aria-modal', 'true')
  dialog.setAttribute('role', 'dialog')
  dialog.setAttribute('aria-labelledby', prefix + '-title')
  dialog.setAttribute('data-uds-component', 'modal')
  dialog.innerHTML = `
    <header class="sidr-heading">
      <div><h2 id="${prefix}-title">تشريح السدر الشوكي</h2><p class="sidr-latin" lang="la" dir="ltr"></p></div>
      <div class="sidr-actions"><button type="button" data-act="expand" aria-expanded="false">ملء الصفحة</button>
        <button type="button" data-act="close" aria-label="إغلاق تشريح السدر" autofocus>إغلاق</button></div>
    </header>
    <div class="sidr-layout">
      <section class="sidr-drawing" aria-label="الرسم التفاعلي">
        <div class="sidr-viewport" tabindex="0" role="group" aria-label="تدوير النبات وتحديد أجزائه" aria-describedby="${prefix}-tip">
          <canvas class="sidr-canvas" role="img"></canvas>
          <div class="sidr-caption" aria-hidden="true"><span data-scene-name></span><span data-stage-part hidden></span><span>رسم نباتي تقريبي</span></div>
        </div>
        <div class="sidr-tools" role="group" aria-label="التحكم في المجسّم"></div>
        <p id="${prefix}-tip" class="sidr-tip">اسحب جزءًا لفصله، أو اسحب الفراغ لتدوير النموذج. ويمكنك اختيار الجزء من القائمة.</p>
      </section>
      <section class="sidr-panel" aria-label="أجزاء النبات وشرحها">
        <label class="sidr-field"><span>المشهد</span><select data-sidr-scene></select></label>
        <div class="sidr-parts" role="group" aria-label="أجزاء المشهد"></div>
        <div class="sidr-info">
          <h3 data-part-title></h3><p data-part-term lang="la" dir="ltr"></p>
          <p data-part-text></p>
          <div class="sidr-part-actions">
            <button type="button" data-act="detail" class="sidr-primary" hidden>تكبير تفاصيل العضو</button>
            <button type="button" data-act="separate" aria-pressed="false" hidden>افصل الجزء</button>
            <button type="button" data-act="isolate" aria-pressed="false" hidden>اعرض الجزء منفردًا</button>
          </div>
          <button type="button" data-act="translate" aria-expanded="false" aria-controls="${prefix}-languages" hidden>ترجمة الاسم</button>
          <div id="${prefix}-languages" class="sidr-languages" hidden><label>اللغة <select data-sidr-language><option value="en">الإنجليزية</option><option value="fr">الفرنسية</option></select></label>
            <bdi data-translation dir="ltr"></bdi></div>
          <div class="sidr-source"><span>المصدر</span> <a data-sidr-source target="_blank" rel="noopener noreferrer"></a></div>
        </div>
        <details class="sidr-note"><summary>عن هذا الرسم ومراجعه</summary><p data-scene-note></p>
          <a data-entry-link target="_blank" rel="noopener noreferrer">مدخل السدر الشوكي وصوره في سوار</a>
          <ul data-scene-sources></ul></details>
      </section>
    </div>
    <p role="status" aria-live="polite" class="sidr-status" data-sidr-status></p>`
  const style = doc.createElement('style')
  style.textContent = styles
  dialog.prepend(style)
  const get = (s) => dialog.querySelector(s),
    actions = (k) => get('[data-act="' + k + '"]')
  const stage = get('.sidr-viewport'),
    parts = get('.sidr-parts'),
    sceneSelect = get('[data-sidr-scene]')
  const tools = get('.sidr-tools'),
    status = get('[data-sidr-status]'),
    language = get('[data-sidr-language]')
  const languages = get('.sidr-languages'),
    heading = get('[data-part-title]'),
    details = get('.sidr-note')
  get('.sidr-latin').textContent = plant.scientificName
  get('[data-entry-link]').href = sidrSources.siwar.url
  for (const [id, s] of Object.entries(sidrScenes)) sceneSelect.add(new Option(s.name, id))
  for (const [id, [symbol, label]] of Object.entries(symbols)) {
    const b = doc.createElement('button')
    b.type = 'button'
    b.dataset.act = id
    b.textContent = symbol
    b.title = label
    b.setAttribute('aria-label', label)
    tools.append(b)
  }
  const assemble = doc.createElement('button')
  assemble.type = 'button'
  assemble.dataset.act = 'assemble'
  assemble.textContent = 'إعادة تجميع النبتة'
  tools.append(assemble)
  const host = trigger.getRootNode()
  const container = host.nodeType === 11 ? host : doc.body
  container.append(dialog)
  const memory = new Map(Object.keys(sidrScenes).map((id) => [id, new Map()]))
  let sceneId = 'tree',
    chosen = null,
    isolated = false,
    expanded = false,
    pointer = null,
    translated = false
  let renderer,
    releaseLegacy,
    lock,
    closed = false
  function announce(s) {
    status.textContent = s
  }
  function hover(id) {
    renderer?.hover(id)
    const label = get('[data-stage-part]')
    const part = sidrScenes[sceneId].parts.find((p) => p.id === id) || chosen
    label.hidden = !part
    label.textContent = part?.name || ''
  }
  function updateCard() {
    const scene = sidrScenes[sceneId],
      part = chosen
    for (const button of parts.children) {
      button.setAttribute('aria-pressed', String(button.dataset.part === part?.id))
      button.toggleAttribute('data-detached', memory.get(sceneId).has(button.dataset.part))
    }
    const detached = part && memory.get(sceneId).has(part.id)
    heading.textContent = part?.name || scene.name
    get('[data-part-term]').textContent = part?.term || ''
    get('[data-part-term]').lang = part?.termLang || 'la'
    get('[data-part-term]').hidden = !part?.term
    get('[data-part-text]').textContent = part?.description || scene.note
    const source = sidrSources[part?.source || (sceneId === 'tree' ? 'ncvc' : scene.parts[0].source)]
    const a = get('[data-sidr-source]')
    a.href = source.url
    a.textContent = source.label
    actions('separate').hidden = actions('isolate').hidden = actions('translate').hidden = !part
    actions('detail').hidden = !part?.detail
    if (part?.detail) actions('detail').textContent = 'استكشف ' + sidrScenes[part.detail].name
    actions('separate').textContent = detached ? 'أعِد الجزء إلى مكانه' : 'افصل الجزء'
    actions('separate').setAttribute('aria-pressed', String(Boolean(detached)))
    actions('isolate').textContent = isolated ? 'اعرض الأجزاء معًا' : 'اعرض الجزء منفردًا'
    actions('isolate').setAttribute('aria-pressed', String(isolated))
    actions('translate').setAttribute('aria-expanded', String(translated && !!part))
    languages.hidden = !(translated && part)
    get('[data-translation]').textContent = part?.[language.value] || ''
    get('[data-translation]').lang = language.value
    hover(null)
    get('.sidr-canvas').setAttribute(
      'aria-label',
      scene.name + (isolated && part ? '، ' + part.name : '') + '، رسم تشريحي ثلاثي الأبعاد',
    )
  }
  function select(id, report = true) {
    if (chosen?.id !== id && isolated) {
      isolated = false
      renderer.isolate('')
    }
    chosen = sidrScenes[sceneId].parts.find((p) => p.id === id) || null
    translated = false
    renderer.select(chosen?.id)
    updateCard()
    if (report && chosen) announce('الجزء المحدد ' + chosen.name)
  }
  function showScene(id) {
    if (!Object.prototype.hasOwnProperty.call(sidrScenes, id)) return
    const scene = sidrScenes[id]
    pointer = null
    sceneId = id
    chosen = null
    isolated = false
    translated = false
    sceneSelect.value = id
    get('[data-scene-name]').textContent = scene.name
    details.open = false
    get('[data-scene-note]').textContent = scene.note
    const sources = get('[data-scene-sources]')
    sources.textContent = ''
    const keys = new Set(scene.parts.map((p) => p.source))
    for (const key of keys) {
      if (key === 'siwar') continue
      const item = doc.createElement('li'),
        a = doc.createElement('a')
      a.href = sidrSources[key].url
      a.textContent = sidrSources[key].label
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      item.append(a)
      sources.append(item)
    }
    const buttons = scene.parts.map((p) => {
      const b = doc.createElement('button')
      b.type = 'button'
      b.dataset.part = p.id
      b.textContent = p.name
      b.setAttribute('aria-pressed', 'false')
      return b
    })
    parts.textContent = ''
    parts.append(...buttons)
    renderer.setScene(buildSidrScene(id), memory.get(id), homeAngles[id])
    updateCard()
  }
  function setExpanded(value) {
    expanded = value
    dialog.toggleAttribute('data-expanded', value)
    const b = actions('expand')
    b.setAttribute('aria-expanded', String(value))
    b.textContent = value ? 'تصغير الإطار' : 'ملء الصفحة'
    if (value) {
      lock = doc.createElement('style')
      lock.textContent = ':root{overflow:hidden!important}'
      doc.head.append(lock)
    } else {
      lock?.remove()
      lock = null
    }
    renderer?.resize()
  }
  function cleanup() {
    if (closed) return
    closed = true
    renderer?.dispose()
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
    if (expanded) {
      setExpanded(false)
      actions('expand').focus()
    } else close()
  }
  function handle(action) {
    if (action === 'close') {
      close()
      return
    }
    if (action === 'expand') {
      setExpanded(!expanded)
      return
    }
    if (!renderer) return
    switch (action) {
      case 'assemble':
        for (const state of memory.values()) state.clear()
        showScene('tree')
        announce('أُعيد تجميع النبتة كاملة.')
        break
      case 'detail':
        if (chosen?.detail) {
          showScene(chosen.detail)
          sceneSelect.focus({ preventScroll: true })
          announce('عُرض مشهد ' + sidrScenes[sceneId].name)
        }
        break
      case 'separate':
        if (!chosen) break
        if (isolated) {
          isolated = false
          renderer.isolate('')
        }
        renderer.separate(chosen.id)
        updateCard()
        announce((memory.get(sceneId).has(chosen.id) ? 'فُصل الجزء ' : 'أُعيد الجزء ') + chosen.name)
        break
      case 'isolate':
        if (!chosen) break
        isolated = !isolated
        renderer.isolate(isolated ? chosen.id : '')
        updateCard()
        announce(isolated ? 'عُرض ' + chosen.name + ' منفردًا.' : 'عُرضت الأجزاء معًا.')
        break
      case 'translate':
        translated = !translated
        updateCard()
        if (translated) language.focus({ preventScroll: true })
        break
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
  }
  dialog.addEventListener('click', (event) => {
    const b = event.target.closest('button')
    if (b?.dataset.part) select(b.dataset.part)
    else if (b?.dataset.act) handle(b.dataset.act)
  })
  sceneSelect.addEventListener('change', () => {
    showScene(sceneSelect.value)
    announce('عُرض مشهد ' + sidrScenes[sceneId].name)
  })
  language.addEventListener('change', () => {
    updateCard()
    announce(get('[data-translation]').textContent)
  })
  parts.addEventListener('pointerover', (e) => hover(e.target.closest('[data-part]')?.dataset.part))
  parts.addEventListener('pointerleave', () => hover(''))
  parts.addEventListener('focusin', (e) => hover(e.target.dataset.part))
  parts.addEventListener('focusout', () => hover(''))
  function position(e) {
    const box = stage.getBoundingClientRect()
    return [e.clientX - box.left, e.clientY - box.top]
  }
  stage.addEventListener('pointerdown', (e) => {
    if (!renderer || !e.isPrimary || e.button !== 0) return
    const [x, y] = position(e)
    let id = renderer.pick(x, y)
    if (!id && e.pointerType === 'touch') {
      for (const [dx, dy] of [
        [5, 0],
        [-5, 0],
        [0, 5],
        [0, -5],
      ]) {
        id = renderer.pick(x + dx, y + dy)
        if (id) break
      }
    }
    pointer = {
      key: e.pointerId,
      id,
      ox: x,
      oy: y,
      x,
      y,
      start: id ? renderer.getOffset(id) : null,
      dragged: false,
    }
    if (id && chosen?.id !== id) select(id, false)
    stage.setPointerCapture?.(e.pointerId)
    if (e.pointerType === 'mouse') stage.focus({ preventScroll: true })
  })
  stage.addEventListener('pointermove', (e) => {
    if (!renderer || !e.isPrimary) return
    const [x, y] = position(e)
    if (!pointer || pointer.key !== e.pointerId) {
      if (e.pointerType === 'mouse') {
        const id = renderer.pick(x, y)
        hover(id)
        stage.toggleAttribute('data-over-part', !!id)
      }
      return
    }
    const dx = x - pointer.ox,
      dy = y - pointer.oy
    if (!pointer.dragged && Math.hypot(dx, dy) < 5) return
    pointer.dragged = true
    if (pointer.id && !isolated) renderer.movePart(pointer.id, pointer.start, dx, dy)
    else renderer.rotate((x - pointer.x) * 0.6, (y - pointer.y) * 0.45)
    pointer.x = x
    pointer.y = y
  })
  function finish(e, cancelled = false) {
    if (!pointer || pointer.key !== e.pointerId) return
    const { id, dragged } = pointer
    pointer = null
    if (stage.hasPointerCapture?.(e.pointerId)) stage.releasePointerCapture(e.pointerId)
    if (id && dragged && !isolated) {
      renderer.release(id)
      updateCard()
      announce((memory.get(sceneId).has(id) ? 'فُصل الجزء ' : 'أُعيد الجزء ') + (chosen?.name || ''))
    } else if (id && !cancelled) select(id)
  }
  stage.addEventListener('pointerup', (e) => finish(e))
  stage.addEventListener('pointercancel', (e) => finish(e, true))
  stage.addEventListener('lostpointercapture', (e) => finish(e, true))
  stage.addEventListener('pointerleave', () => {
    if (!pointer) {
      hover('')
      stage.removeAttribute('data-over-part')
    }
  })
  stage.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      renderer?.zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1)
    },
    { passive: false },
  )
  stage.addEventListener('keydown', (e) => {
    const action = {
      ArrowLeft: 'rotate-left',
      ArrowRight: 'rotate-right',
      ArrowUp: 'tilt-up',
      ArrowDown: 'tilt-down',
      '+': 'zoom-in',
      '=': 'zoom-in',
      '-': 'zoom-out',
      Home: 'assemble',
    }[e.key]
    if (action) {
      e.preventDefault()
      handle(action)
    }
  })
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault()
    escape()
  })
  dialog.addEventListener('close', cleanup)
  try {
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else releaseLegacy = openLegacyModal(dialog, trigger, actions('close'), escape)
    renderer = createSidrRenderer(
      get('.sidr-canvas'),
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    )
    showScene('tree')
  } catch (e) {
    cleanup()
    throw e
  }
  return { close }
}
