import viewerStyles from './plant-viewer.css?inline'

const degreesPerStep = 15
const arabicNumber = new Intl.NumberFormat('ar-SA-u-nu-arab')
let nextDialogId = 0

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
        <button type="button" class="pv-expand" aria-expanded="false">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
            <path class="pv-expand-icon" d="M8 3H3v5M16 3h5v5M21 16v5h-5M8 21H3v-5"/>
            <path class="pv-restore-icon" d="M3 8h5V3M16 3v5h5M21 16h-5v5M8 21v-5H3"/>
          </svg><span>ملء الصفحة</span>
        </button>
        <button type="button" class="pv-close" aria-label="إغلاق عرض النبات" autofocus>إغلاق</button>
      </div>
    </div>
    <figure class="pv-figure">
      <div class="pv-stage" role="group" tabindex="0" aria-label="استعراض المجسّم">
        <div class="pv-frame"></div>
        <div class="pv-feedback">
          <p class="pv-status" role="status" aria-live="polite"></p>
          <button type="button" class="pv-retry" hidden>إعادة تحميل المجسّم</button>
        </div>
        <span class="pv-angle" dir="ltr" aria-hidden="true" hidden></span>
      </div>
      <figcaption class="pv-type">رسم نباتي تقريبي</figcaption>
    </figure>
    <p class="pv-tip">اسحب للتدوير والإمالة. اضغط مرتين على التفصيل الذي تريد تكبيره.</p>
    <div class="pv-controls" role="group" aria-label="التحكم في العرض">
      <button type="button" data-action="right" title="تدوير يمينًا" aria-label="تدوير يمينًا">↷</button>
      <button type="button" data-action="left" title="تدوير يسارًا" aria-label="تدوير يسارًا">↶</button>
      <button type="button" data-action="up" title="إمالة لأعلى" aria-label="إمالة لأعلى">↑</button>
      <button type="button" data-action="down" title="إمالة لأسفل" aria-label="إمالة لأسفل">↓</button>
      <button type="button" data-action="plus" title="تكبير المجسّم" aria-label="تكبير المجسّم">+</button>
      <button type="button" data-action="minus" title="تصغير المجسّم" aria-label="تصغير المجسّم">−</button>
      <button type="button" data-action="reset" class="pv-reset" aria-label="إعادة العرض" title="إعادة العرض"><span class="pv-reset-symbol" aria-hidden="true">↺</span><span class="pv-reset-label">إعادة العرض</span></button>
    </div>`
  const style = doc.createElement('style')
  style.textContent = viewerStyles
  dialog.prepend(style)
  const get = selector => dialog.querySelector(selector)
  const stage = get('.pv-stage'), frame = get('.pv-frame'), angle = get('.pv-angle')
  const status = get('.pv-status'), retry = get('.pv-retry'), feedback = get('.pv-feedback')
  const closeButton = get('.pv-close'), expandButton = get('.pv-expand')
  const controlButtons = dialog.querySelectorAll('[data-action]')
  get('.pv-title').id = prefix + '-title'
  get('.pv-title').textContent = plant.name
  get('.pv-latin').textContent = plant.scientificName
  stage.id = prefix + '-stage'
  expandButton.setAttribute('aria-controls', stage.id)
  get('.pv-tip').id = prefix + '-tip'
  stage.setAttribute('aria-describedby', prefix + '-tip')
  const root = trigger.getRootNode()
  const container = root.nodeType === 11 ? root : doc.body
  container.append(dialog)
  let closed = false, expanded = false, pageLock = null, releaseLegacy = null
  let pending = null, deadline = null, orbit = null, drag = null, lastTap = null
  let rendererModule = null, rendererAttempts = 0

  function mediaUrl(path) {
    const url = new URL(path, baseUrl)
    url.searchParams.set('v', 'photo-1')
    return url
  }

  async function renderer() {
    if (!rendererModule) {
      const url = mediaUrl('orbit.js')
      if (rendererAttempts) url.searchParams.set('retry', String(rendererAttempts))
      rendererAttempts++
      rendererModule = await import(/* @vite-ignore */ url.href)
    }
    return rendererModule
  }

  function displayAngle() {
    angle.textContent = arabicNumber.format(Math.round(orbit.view.yaw) % 360) + '°'
  }

  function setExpanded(value) {
    expanded = value
    dialog.toggleAttribute('data-expanded', value)
    expandButton.setAttribute('aria-expanded', String(value))
    expandButton.querySelector('span').textContent = value ? 'تصغير الإطار' : 'ملء الصفحة'
    if (value) {
      pageLock = doc.createElement('style')
      pageLock.textContent = ':root {overflow:hidden!important;scrollbar-gutter:auto!important}'
      doc.head.append(pageLock)
    } else {
      pageLock?.remove()
      pageLock = null
    }
    orbit?.rotate(0, 0)
  }

  function releaseModel() {
    clearTimeout(deadline)
    pending?.abort()
    pending = null
    orbit?.dispose(true)
    orbit = null
    frame.textContent = ''
    drag = lastTap = null
  }

  function showFailure() {
    releaseModel()
    stage.removeAttribute('aria-busy')
    for (const button of controlButtons) button.disabled = true
    feedback.hidden = false
    status.textContent = 'تعذّر تشغيل المجسّم. أعد المحاولة.'
    retry.hidden = false
    angle.hidden = true
  }

  async function loadModel() {
    if (closed || pending || orbit) return
    const request = new AbortController()
    pending = request
    stage.setAttribute('aria-busy', 'true')
    for (const button of controlButtons) button.disabled = true
    feedback.hidden = false
    status.textContent = 'جارٍ تحميل مجسّم النبات…'
    retry.hidden = true
    // Abort a stalled transfer and offer the same retry path as a network error.
    deadline = setTimeout(() => { if (pending === request) showFailure() }, 45_000)
    try {
      const [module, bytes] = await Promise.all([
        renderer(),
        fetch(mediaUrl('models/' + plant.slug + '.glb'), {signal: request.signal}).then(response => {
          if (!response.ok) throw Error('Model download failed')
          return response.arrayBuffer()
        }),
      ])
      if (pending !== request) return
      const canvas = doc.createElement('canvas')
      canvas.setAttribute('role', 'img')
      canvas.setAttribute('aria-label', 'مجسّم ' + plant.name + ' ثلاثي الأبعاد')
      frame.append(canvas)
      orbit = module.createOrbit(canvas, bytes, plant.initialPitch)
      clearTimeout(deadline)
      pending = null
      canvas.addEventListener('plant-orbit-lost', showFailure, {once: true})
      canvas.addEventListener('plant-orbit-error', showFailure, {once: true})
      stage.removeAttribute('aria-busy')
      status.textContent = ''
      feedback.hidden = true
      angle.hidden = false
      displayAngle()
      for (const button of controlButtons) button.disabled = false
    } catch {
      if (pending === request) showFailure()
    }
  }

  function move(horizontal, vertical = 0) {
    orbit.rotate(horizontal, vertical)
    displayAngle()
  }

  function act(action) {
    if (!orbit) return
    switch (action) {
      case 'left': move(-degreesPerStep); break
      case 'right': move(degreesPerStep); break
      case 'up': move(0, 12); break
      case 'down': move(0, -12); break
      case 'plus': orbit.zoom(1.25); break
      case 'minus': orbit.zoom(1 / 1.25); break
      case 'reset': orbit.reset(); displayAngle(); break
    }
  }

  function zoomAt(event, factor) {
    const box = stage.getBoundingClientRect()
    orbit.zoom(factor, 2 * (event.clientX - box.left) / box.width - 1, 1 - 2 * (event.clientY - box.top) / box.height)
  }

  expandButton.addEventListener('click', () => setExpanded(!expanded))
  get('.pv-controls').addEventListener('click', event => {
    const button = event.target.closest('[data-action]')
    if (button) act(button.dataset.action)
  })
  retry.addEventListener('click', () => {
    stage.focus({preventScroll: true})
    loadModel()
  })
  stage.addEventListener('keydown', event => {
    const actions = { ArrowLeft:'left', ArrowRight:'right', ArrowUp:'up', ArrowDown:'down', '+':'plus', '=':'plus', '-':'minus', Home:'reset' }
    if (!orbit || !actions[event.key]) return
    event.preventDefault()
    act(actions[event.key])
  })
  stage.addEventListener('pointerdown', event => {
    if (!orbit || !event.isPrimary || event.button !== 0) return
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, sx:event.clientX, sy:event.clientY, moved:false}
    stage.setPointerCapture?.(event.pointerId)
  })
  stage.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y
    if (Math.hypot(event.clientX - drag.sx, event.clientY - drag.sy) > 6) drag.moved = true
    drag.x = event.clientX
    drag.y = event.clientY
    if (drag.moved) move(-dx * .55, dy * .36)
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
    releaseModel()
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
  loadModel()
  return {close}
}
