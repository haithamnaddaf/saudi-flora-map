import tokens from '../../.design-system/uds-tokens.css?inline'
import portalStyles from './legacy-modal.css?inline'

// Move the dialog outside its host's clipping and stacking contexts. A shadow
// widget keeps its own styles and design tokens inside the body-level portal.
export function openLegacyModal(dialog, trigger, initialFocus, dismiss) {
  const doc = dialog.ownerDocument
  const sourceRoot = dialog.getRootNode()
  const placeholder = doc.createComment('flora-modal')
  dialog.before(placeholder)
  const portal = doc.createElement('div')
  portal.setAttribute('data-flora-modal-portal', '')
  const mount = sourceRoot.host ? portal.attachShadow({mode:'open'}) : portal
  const style = doc.createElement('style')
  style.textContent = (sourceRoot.host ? tokens.replace(':root', ':host') : '') + '\n' + portalStyles
  const backdrop = doc.createElement('div')
  backdrop.className = 'flora-modal-backdrop'
  mount.append(style, backdrop)
  backdrop.append(dialog)
  dialog.setAttribute('open', '')
  doc.body.append(portal)

  function isTopModal() {
    const overlays = doc.querySelectorAll('[data-flora-modal-portal]')
    return overlays[overlays.length - 1] === portal
  }
  function focusFirst() { initialFocus.focus({preventScroll:true}) }
  function guardFocus(event) {
    if (isTopModal() && !event.composedPath().includes(dialog)) focusFirst()
  }
  function handleKey(event) {
    if (!isTopModal()) return
    if (event.key === 'Escape' || event.key === 'Esc') {
      event.preventDefault()
      event.stopPropagation()
      dismiss()
      return
    }
    if (event.key !== 'Tab') return
    const candidates = [...dialog.querySelectorAll('button, input, select, textarea, a[href], [tabindex]')]
      .filter(el => !el.disabled && el.tabIndex >= 0 && !el.closest('[hidden]'))
    const first = candidates[0], last = candidates[candidates.length - 1]
    const active = dialog.getRootNode().activeElement
    if (!dialog.contains(active) || event.shiftKey && active === first || !event.shiftKey && active === last) {
      event.preventDefault()
      const next = event.shiftKey ? last : first
      if (next) next.focus()
    }
  }
  backdrop.addEventListener('click', event => { if (event.target === backdrop) dismiss() })
  backdrop.addEventListener('touchmove', event => { if (event.target === backdrop) event.preventDefault() }, {passive:false})
  doc.addEventListener('focusin', guardFocus, true)
  doc.addEventListener('keydown', handleKey, true)
  focusFirst()

  let open = true
  return () => {
    if (!open) return
    open = false
    doc.removeEventListener('focusin', guardFocus, true)
    doc.removeEventListener('keydown', handleKey, true)
    dialog.removeAttribute('open')
    if (placeholder.parentNode) placeholder.replaceWith(dialog)
    portal.remove()
    if (trigger.isConnected && !trigger.hidden) trigger.focus({preventScroll:true})
  }
}
