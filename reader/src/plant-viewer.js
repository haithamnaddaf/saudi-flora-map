import viewerStyles from './plant-viewer.css?inline'

const frameCount = 24
const degreesPerFrame = 360 / frameCount
const imageTimeoutMs = 20_000
const arabicNumber = new Intl.NumberFormat('ar-SA-u-nu-arab')
let nextDialogId = 0

function wrapped(index) {
  return (index % frameCount + frameCount) % frameCount
}

export function openPlantViewer({ plant, trigger, baseUrl, onClose, openLegacyModal }) {
  const doc = trigger.ownerDocument
  const dialog = doc.createElement('dialog')
  const prefix = 'flora-view-' + (++nextDialogId)
  dialog.className = 'plant-view-dialog'
  dialog.lang = 'ar'
  dialog.dir = 'rtl'
  dialog.setAttribute('role', 'dialog')
  dialog.setAttribute('aria-modal', 'true')
  dialog.setAttribute('aria-labelledby', prefix + '-title')
  dialog.setAttribute('data-uds-component', 'modal')
  dialog.innerHTML = `
    <div class="pv-head">
      <div><h2 class="pv-title"></h2><p class="pv-latin" lang="la" dir="ltr"></p></div>
      <div class="pv-head-actions">
        <button type="button" class="pv-expand" data-model-only aria-expanded="false" hidden>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
            <path class="pv-expand-icon" d="M8 3H3v5M16 3h5v5M21 16v5h-5M8 21H3v-5"/>
            <path class="pv-restore-icon" d="M3 8h5V3M16 3v5h5M21 16h-5v5M8 21v-5H3"/>
          </svg><span>ملء الصفحة</span>
        </button>
        <button type="button" class="pv-close" aria-label="إغلاق عرض النبات" autofocus>إغلاق</button>
      </div>
    </div>
    <div class="pv-tabs" role="group" aria-label="طريقة استعراض النبات" data-uds-component="content-switcher">
      <button type="button" data-mode="spin" aria-pressed="true">صور ٣٦٠°</button>
      <button type="button" data-mode="model" aria-pressed="false">مجسّم ثلاثي الأبعاد</button>
    </div>
    <figure class="pv-figure">
      <div class="pv-stage" role="group" tabindex="0" aria-label="استعراض النبات">
        <div class="pv-frame"></div>
        <span class="pv-angle" dir="ltr" aria-hidden="true"></span>
      </div>
      <figcaption><span class="pv-type"></span><span class="pv-feature" hidden></span></figcaption>
    </figure>
    <p class="pv-tip"></p>
    <div class="pv-controls" role="group" aria-label="التحكم في العرض">
      <button type="button" data-action="right" title="تدوير يمينًا" aria-label="تدوير يمينًا">↷</button>
      <button type="button" data-action="left" title="تدوير يسارًا" aria-label="تدوير يسارًا">↶</button>
      <button type="button" data-action="up" data-model-only title="إمالة لأعلى" aria-label="إمالة لأعلى" hidden>↑</button>
      <button type="button" data-action="down" data-model-only title="إمالة لأسفل" aria-label="إمالة لأسفل" hidden>↓</button>
      <button type="button" data-action="plus" data-model-only title="تكبير المجسّم" aria-label="تكبير المجسّم" hidden>+</button>
      <button type="button" data-action="minus" data-model-only title="تصغير المجسّم" aria-label="تصغير المجسّم" hidden>−</button>
      <button type="button" data-action="reset" class="pv-reset" aria-label="إعادة العرض" title="إعادة العرض"><span class="pv-reset-symbol" aria-hidden="true">↺</span><span class="pv-reset-label">إعادة العرض</span></button>
    </div>
    <p class="pv-status" role="status" aria-live="polite"></p>
    <button type="button" class="pv-retry" hidden>إعادة تحميل الصورة</button>`
  const style = doc.createElement('style')
  style.textContent = viewerStyles
  dialog.prepend(style)
  const get = selector => dialog.querySelector(selector)
  const stage = get('.pv-stage'), frame = get('.pv-frame'), angle = get('.pv-angle')
  const tip = get('.pv-tip'), status = get('.pv-status'), retry = get('.pv-retry')
  const closeButton = get('.pv-close'), expandButton = get('.pv-expand')
  const type = get('.pv-type'), feature = get('.pv-feature'), tabs = get('.pv-tabs')
  get('.pv-title').id = prefix + '-title'
  get('.pv-title').textContent = plant.name
  get('.pv-latin').textContent = plant.scientificName
  stage.id = prefix + '-stage'
  expandButton.setAttribute('aria-controls', stage.id)
  tip.id = prefix + '-tip'
  stage.setAttribute('aria-describedby', tip.id)
  const root = trigger.getRootNode()
  const container = root.nodeType === 11 ? root : doc.body
  container.append(dialog)
  let mode = 'spin', index = 0, generation = 0, closed = false, visibleImage = null
  let abortModel = null, orbit = null, canvas = null, drag, lastTap = null
  let releaseLegacy = null, preferredFormat = 'webp', expanded = false, pageLock = null
  const images = new Map()

  function mediaUrl(path) {
    const url = new URL(path, baseUrl)
    url.searchParams.set('v', 'photo-1')
    return url
  }

  function caption(label, detail = '') {
    type.textContent = label
    feature.textContent = detail
    feature.hidden = !detail
  }

  function resetImages() {
    for (const n of images.keys()) forgetImage(n)
    visibleImage = null
    frame.textContent = ''
  }

  function forgetImage(n) {
    const entry = images.get(n)
    if (!entry) return
    images.delete(n)
    clearTimeout(entry.timer)
    entry.image.onload = entry.image.onerror = null
    entry.image.removeAttribute('src')
  }

  // Only the desired frame and its immediate neighbours belong to the cache.
  // During a slow fetch the previous visible image stays on screen until it can be replaced.
  function requestFrame(n, isCurrent, format = preferredFormat, tryOtherFormat = true) {
    if (images.has(n)) return images.get(n).image
    const image = new Image()
    image.alt = n === 0 ? 'صورة ' + plant.name + ' الأصلية من المعجم' + (plant.sourceNote ? '. ' + plant.sourceNote : '')
      : plant.name + '، زاوية ' + arabicNumber.format(n * degreesPerFrame) + ' درجة معاد بناؤها من صورة المعجم'
    image.decoding = 'async'
    image.draggable = false
    const entry = {image, timer:null}
    images.set(n, entry)
    function isPending() { return !closed && images.get(n) === entry && entry.timer !== null }
    image.onload = () => {
      if (!isPending()) return
      clearTimeout(entry.timer)
      entry.timer = null
      image.onload = image.onerror = null
      if (format === 'jpg') preferredFormat = 'jpg'
      if (mode === 'spin' && index === n) displayImage(n, image)
    }
    function failed() {
      if (!isPending()) return
      forgetImage(n)
      if (mode !== 'spin') return
      if (tryOtherFormat) {
        requestFrame(n, index === n, format === 'webp' ? 'jpg' : 'webp', false)
      } else if (index === n) {
        status.textContent = 'تعذّر تحميل هذه الزاوية. أعد المحاولة.'
        retry.hidden = false
        stage.removeAttribute('aria-busy')
      }
    }
    image.onerror = failed
    entry.timer = setTimeout(failed, imageTimeoutMs)
    image.fetchPriority = isCurrent ? 'high' : 'low'
    image.src = mediaUrl('spins/' + plant.slug + '/' + String(n).padStart(2, '0') + '.' + format).href
    return image
  }

  function displayAngle(yaw) {
    angle.textContent = arabicNumber.format((Math.round(yaw) % 360 + 360) % 360) + '°'
  }

  function displayImage(n, image) {
    if (closed || mode !== 'spin' || index !== n || images.get(n)?.image !== image) return
    if (visibleImage !== image) {
      frame.textContent = ''
      frame.appendChild(image)
      visibleImage = image
    }
    if (n === 0) caption('صورة المعجم الأصلية', plant.sourceNote)
    else caption('زاوية معاد بناؤها من صورة المعجم')
    retry.hidden = true
    stage.removeAttribute('aria-busy')
    if (status.textContent.startsWith('جارٍ') || status.textContent.startsWith('تعذّر تحميل هذه')) status.textContent = ''
    displayAngle(n * degreesPerFrame)
    for (const k of [...images.keys()]) {
      if (![n, wrapped(n-1), wrapped(n+1)].includes(k)) forgetImage(k)
    }
  }

  function spinTo(next, warm = true) {
    index = wrapped(next)
    const prefetch = warm && doc.defaultView.navigator.connection?.saveData === false
    const keep = prefetch ? [index, wrapped(index-1), wrapped(index+1)] : [index]
    for (const [k, entry] of images) {
      if (entry.image !== visibleImage && !keep.includes(k)) forgetImage(k)
    }
    const image = requestFrame(index, true)
    if (image.complete && image.naturalWidth) displayImage(index, image)
    else {
      stage.setAttribute('aria-busy', 'true')
      if (!visibleImage && !status.textContent) status.textContent = 'جارٍ تحميل صورة النبات…'
    }
    if (prefetch) {
      requestFrame(wrapped(index + 1), false)
      requestFrame(wrapped(index - 1), false)
    }
  }

  function releaseModel() {
    abortModel?.abort()
    abortModel = null
    if (orbit) orbit.dispose(true)
    orbit = null
    canvas?.remove()
    canvas = null
  }

  function setExpanded(value) {
    if (expanded === value) return
    expanded = value
    dialog.toggleAttribute('data-expanded', value)
    expandButton.setAttribute('aria-expanded', String(value))
    expandButton.querySelector('span').textContent = value ? 'تصغير الإطار' : 'ملء الصفحة'
    tabs.hidden = value
    // Each dialog owns its scroll lock; removing it restores the host page's own styles.
    if (value) {
      pageLock = doc.createElement('style')
      pageLock.textContent = ':root {overflow:hidden!important;scrollbar-gutter:auto!important}'
      doc.head.append(pageLock)
    } else {
      pageLock?.remove()
      pageLock = null
    }
    // Some supported browsers have no ResizeObserver. Reframe the same camera after layout.
    orbit?.rotate(0, 0)
  }

  function controls() {
    const model = mode === 'model'
    dialog.dataset.mode = mode
    for (const button of dialog.querySelectorAll('[data-mode]')) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === mode))
    }
    for (const button of dialog.querySelectorAll('[data-model-only]')) button.hidden = !model
    tip.textContent = model
      ? 'اسحب للتدوير والإمالة. اضغط مرتين على التفصيل الذي تريد تكبيره.'
      : 'اسحب يمينًا أو يسارًا لتدوير النبات. للتقريب والإمالة، اختر المجسّم.'
  }

  function showSpin(message = '') {
    generation++
    const hiddenFocus = dialog.getRootNode().activeElement?.closest('[data-model-only]')
    releaseModel()
    if (expanded) setExpanded(false)
    mode = 'spin'
    drag = lastTap = null
    controls()
    if (!visibleImage) caption('')
    if (hiddenFocus) get('[data-mode="spin"]').focus({preventScroll:true})
    status.textContent = message
    retry.hidden = true
    spinTo(index, false)
  }

  async function showModel() {
    if (closed || mode === 'model') return
    const ticket = ++generation
    mode = 'model'
    drag = lastTap = null
    retry.hidden = true
    status.textContent = 'جارٍ تحميل مجسّم النبات…'
    stage.setAttribute('aria-busy', 'true')
    controls()
    abortModel = new AbortController()
    const signal = abortModel.signal
    try {
      const rendererUrl = mediaUrl('orbit.js').href
      const modelUrl = mediaUrl('models/' + plant.slug + '.glb')
      const [renderer, bytes] = await Promise.all([
        import(/* @vite-ignore */ rendererUrl),
        fetch(modelUrl, {signal}).then(response => {
          if (!response.ok) throw Error('Model download failed')
          return response.arrayBuffer()
        })
      ])
      if (closed || generation !== ticket) return
      resetImages()
      canvas = doc.createElement('canvas')
      canvas.setAttribute('role', 'img')
      canvas.setAttribute('aria-label', 'مجسّم ' + plant.name + ' ثلاثي الأبعاد. ' + plant.feature)
      frame.append(canvas)
      orbit = renderer.createOrbit(canvas, bytes, plant.initialPitch)
      orbit.rotate(index * degreesPerFrame, 0)
      caption('رسم نباتي تقريبي', plant.feature)
      canvas.addEventListener('plant-orbit-lost', () => showSpin('توقف العرض الثلاثي. يمكنك متابعة التدوير بالصور.'), { once:true })
      canvas.addEventListener('plant-orbit-error', () => showSpin('يمكنك متابعة تدوير النبات بالصور.'), { once:true })
      status.textContent = ''
      stage.removeAttribute('aria-busy')
      displayAngle(index * degreesPerFrame)
    } catch (error) {
      if (!closed && ticket === generation && error.name !== 'AbortError') {
        console.warn('Plant 3D viewer:', error.name, error.message)
        showSpin('تعذّر تشغيل المجسّم على هذا الجهاز. يمكنك تدوير النبات بالصور.')
      }
    }
  }

  const baseYaw = () => orbit?.initialYaw ?? 0
  function move(horizontal, vertical = 0) {
    if (!orbit) return
    orbit.rotate(horizontal, vertical)
    const yaw = orbit.view.yaw - baseYaw()
    index = wrapped(Math.round(yaw / degreesPerFrame))
    displayAngle(yaw)
  }

  function act(action) {
    if (mode === 'spin') {
      if (action === 'left') spinTo(index - 1)
      if (action === 'right') spinTo(index + 1)
      if (action === 'reset') spinTo(0, false)
    } else if (orbit) {
      if (action === 'left') move(-degreesPerFrame)
      if (action === 'right') move(degreesPerFrame)
      if (action === 'up') move(0, 12)
      if (action === 'down') move(0, -12)
      if (action === 'plus') orbit.zoom(1.25)
      if (action === 'minus') orbit.zoom(1 / 1.25)
      if (action === 'reset') { orbit.reset(); index = 0; displayAngle(0) }
    }
  }

  function zoomAt(event, factor) {
    if (!orbit) return
    const box = stage.getBoundingClientRect()
    orbit.zoom(factor, 2 * (event.clientX - box.left) / box.width - 1, 1 - 2 * (event.clientY - box.top) / box.height)
  }

  get('[data-mode="spin"]').addEventListener('click', () => { if (mode !== 'spin') showSpin() })
  get('[data-mode="model"]').addEventListener('click', showModel)
  expandButton.addEventListener('click', () => setExpanded(!expanded))
  get('.pv-controls').addEventListener('click', event => {
    const button = event.target.closest('[data-action]')
    if (button) act(button.dataset.action)
  })
  retry.addEventListener('click', () => { status.textContent = ''; retry.hidden = true; spinTo(index, false) })
  stage.addEventListener('keydown', event => {
    const actions = { ArrowLeft:'left', ArrowRight:'right', ArrowUp:'up', ArrowDown:'down', '+':'plus', '=':'plus', '-':'minus', Home:'reset' }
    const action = actions[event.key]
    if (!action || mode === 'spin' && !['left','right','reset'].includes(action)) return
    event.preventDefault()
    act(action)
  })
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || mode === 'model' && !orbit) return
    drag = { id:event.pointerId, x:event.clientX, y:event.clientY, sx:event.clientX, sy:event.clientY, fraction:0, moved:false }
    stage.setPointerCapture?.(event.pointerId)
  })
  stage.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y
    if (Math.hypot(event.clientX - drag.sx, event.clientY - drag.sy) > 6) drag.moved = true
    drag.x = event.clientX
    drag.y = event.clientY
    if (mode === 'model') {
      if (drag.moved) move(-dx * .55, dy * .36)
    } else {
      drag.fraction -= dx
      const step = Math.max(8, Math.min(18, stage.clientWidth / 25))
      const steps = Math.trunc(drag.fraction / step)
      if (steps) { drag.fraction -= steps * step; spinTo(index + steps) }
    }
  })
  stage.addEventListener('pointerup', event => {
    if (!drag || drag.id !== event.pointerId) return
    if (!drag.moved && orbit) {
      const now = performance.now()
      if (lastTap && now-lastTap.time < 420 && Math.hypot(event.clientX-lastTap.x, event.clientY-lastTap.y) < 36) {
        zoomAt(event, orbit.view.zoom >= 3.3 ? 1/orbit.view.zoom : 1.7)
        lastTap = null
      } else lastTap = {time:now, x:event.clientX, y:event.clientY}
    }
    drag = null
  })
  stage.addEventListener('pointercancel', () => { drag = lastTap = null })
  stage.addEventListener('wheel', event => {
    if (!orbit) return
    event.preventDefault()
    zoomAt(event, event.deltaY < 0 ? 1.10 : 1/1.10)
  }, {passive:false})
  function cleanup() {
    if (closed) return
    closed = true
    generation++
    releaseModel()
    resetImages()
    pageLock?.remove()
    releaseLegacy?.()
    dialog.remove()
    if (!releaseLegacy && trigger.isConnected && !trigger.hidden) trigger.focus({preventScroll:true})
    onClose?.()
  }
  function close() {
    if (closed) return
    if (!releaseLegacy && dialog.open) dialog.close()
    cleanup()
  }
  function restoreFrame() {
    setExpanded(false)
    expandButton.focus({preventScroll:true})
  }
  closeButton.addEventListener('click', close)
  dialog.addEventListener('cancel', event => {
    if (!expanded) return
    event.preventDefault()
    restoreFrame()
  })
  dialog.addEventListener('close', cleanup)
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close()
  })
  try {
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else releaseLegacy = openLegacyModal(dialog, trigger, closeButton, () => {
      if (expanded) restoreFrame()
      else close()
    })
  } catch (error) { cleanup(); throw error }
  controls()
  spinTo(0, false)
  return {close}
}
