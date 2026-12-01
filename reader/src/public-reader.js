import { mountMap } from './map.js'
import { loadPublicAtlas } from './public-atlas-client.js'
import { plantViews } from './plant-views.js'
import { openLegacyModal } from './legacy-modal.js'
import { regionCoverageValue } from './regional-coverage.js'
import {
  installMapFonts, mapStyleText, mapHeadingContent, mapNavigation,
  readerMetricChoice, readerLegend, palmMetricLabel, withPalmCounts, displayReaderMetric, displayRegionDetail
} from './reader-ui.js'

// Resolve against the installed widget module even when the dictionary has another origin.
const plantViewDirectory = '../plant-view/'

export class SaudiFloraMap extends HTMLElement {
  static observedAttributes = ['uuid', 'sense-id']

  constructor() {
    super()
    this.attachShadow({ mode: 'open' })
    this.sequence = 0
    this.queued = false
    this.state = 'empty'
    this.metric = 'distribution'
    this.shadowRoot.innerHTML = `
      <style>${mapStyleText}</style>
      <section class="flora-widget no-map reader-view" lang="ar" dir="rtl" aria-label="انتشار النبات">
        <header class="map-heading" hidden>
          ${mapHeadingContent}
          <div class="map-heading-actions" hidden>
            <button type="button" class="plant-view-trigger" aria-haspopup="dialog" data-uds-component="button" hidden>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
                <path d="M18.7 7.7C17 6.8 14.6 6.2 12 6.2c-5.2 0-9.4 2.1-9.4 4.8 0 2.3 3.3 4.2 7.7 4.7m7.9-8.3-1.1-3m1.1 3-3.1 1.1M21.3 10c.2.3.3.7.3 1 0 2.4-3.4 4.3-7.8 4.7m1.5-2.4-2.3 2.5 2.5 2.3"/>
              </svg>
              <span>استعرض النبات <bdi dir="ltr">٣٦٠°</bdi></span>
            </button>
            ${readerMetricChoice()}
          </div>
        </header>
        <p class="plant-view-status" role="status"></p>
        <p class="map-status" role="status" aria-live="polite"></p>
        <div class="empty-state" hidden><p></p><button type="button" class="retry" hidden>إعادة المحاولة</button></div>
        <div class="map-stage" hidden>
          <div class="map-canvas" part="map"></div>
          <slot name="map-attribution"></slot>
          ${mapNavigation}
        </div>
        ${readerLegend}
      </section>`

    this.$('.retry').addEventListener('click', () => this.refresh())
    this.$('.plant-view-trigger').addEventListener('click', () => this.openPlantView())
    this.$('.zoom-in').addEventListener('click', () => this.map?.zoomIn())
    this.$('.zoom-out').addEventListener('click', () => this.map?.zoomOut())
    this.$('.reset-map').addEventListener('click', () => this.map?.reset())
    this.$('.metric-choice').addEventListener('change', event => {
      if (!this.census || !this.mapAvailable) return
      this.metric = event.target.value === 'trees' ? 'trees' : 'distribution'
      this.showMetric()
      this.dispatchEvent(new CustomEvent('flora-map:metric', {
        bubbles: true, composed: true, detail: { uuid: this.uuid, metric: this.metric }
      }))
    })
  }

  $(selector) { return this.shadowRoot.querySelector(selector) }
  get uuid() { return this.getAttribute('uuid') || '' }
  set uuid(value) { value ? this.setAttribute('uuid', value) : this.removeAttribute('uuid') }
  get mapAvailable() { return this.state === 'ready' }

  setPlant(uuid, senseId = null, metric = 'distribution') {
    const changed = this.uuid !== (uuid || '') || this.getAttribute('sense-id') !== (senseId || null)
    this.uuid = uuid
    if (senseId) this.setAttribute('sense-id', senseId)
    else this.removeAttribute('sense-id')
    this.metric = metric === 'trees' ? 'trees' : 'distribution'
    if (!changed && this.isConnected && this.mapAvailable && !this.queued) this.showMetric()
  }

  connectedCallback() {
    installMapFonts()
    this.scheduleRefresh()
  }

  disconnectedCallback() {
    ++this.sequence
    this.dismissPlantView()
    this.map?.destroy()
    this.map = null
  }

  attributeChangedCallback(_name, previous, next) {
    if (previous === next) return
    this.metric = 'distribution'
    this.scheduleRefresh()
  }

  scheduleRefresh() {
    if (!this.isConnected || this.queued) return
    ++this.sequence
    this.dismissPlantView()
    this.queued = true
    queueMicrotask(() => {
      this.queued = false
      if (this.isConnected) this.refresh()
    })
  }

  setState(state, message = '') {
    this.state = state
    const ready = this.mapAvailable
    this.setAttribute('data-map-available', String(ready))
    this.$('.flora-widget').classList.toggle('no-map', !ready)
    this.$('.flora-widget').setAttribute('aria-busy', String(state === 'loading'))
    this.$('.map-stage').hidden = !ready
    this.$('.map-navigation').hidden = !ready
    this.$('.reader-legend').hidden = !ready
    if (!ready) this.$('.census-readout').hidden = true
    this.$('.map-heading').hidden = !this.plant
    this.$('#flora-heading').textContent = this.plant?.name || 'خريطة النبات'
    this.$('.scientific').textContent = ready ? this.plant.scientificName : ''
    this.$('.metric-choice').hidden = !ready || !this.census
    const hasView = ready && plantViews.has(this.plant.uuid)
    this.$('.map-heading-actions').hidden = !ready || (!hasView && !this.census)
    if (ready) this.$('.plant-view-trigger').hidden = !hasView
    else this.dismissPlantView()
    this.$('.map-status').textContent = message
    this.$('.empty-state p').textContent = message
    this.$('.empty-state').hidden = ready
    this.$('.retry').hidden = state !== 'error'
  }

  dismissPlantView() {
    const trigger = this.$('.plant-view-trigger')
    trigger.hidden = true
    trigger.removeAttribute('aria-busy')
    trigger.removeAttribute('aria-disabled')
    this.$('.plant-view-status').textContent = ''
    this.viewer?.close()
    this.viewer = null
  }

  async openPlantView() {
    const trigger = this.$('.plant-view-trigger')
    const view = plantViews.get(this.plant?.uuid)
    if (!this.isConnected || !this.mapAvailable || !view || trigger.hidden || this.viewer || trigger.hasAttribute('aria-busy')) return
    const request = this.sequence
    const status = this.$('.plant-view-status')
    trigger.setAttribute('aria-busy', 'true')
    trigger.setAttribute('aria-disabled', 'true')
    status.textContent = 'جارٍ فتح استعراض النبات…'
    try {
      const { openPlantViewer } = await import('./plant-viewer.js')
      if (request !== this.sequence || !this.isConnected) return
      const { name, scientificName } = this.plant
      status.textContent = ''
      let controller
      controller = openPlantViewer({
        plant: { ...view, name, scientificName }, trigger, openLegacyModal,
        baseUrl: new URL(plantViewDirectory, import.meta.url),
        onClose: () => { if (this.viewer === controller) this.viewer = null },
      })
      this.viewer = controller
    } catch {
      if (request === this.sequence) status.textContent = 'تعذّر فتح استعراض النبات. اضغط زر الاستعراض للمحاولة مجددًا.'
    } finally {
      if (request === this.sequence) {
        trigger.removeAttribute('aria-busy')
        trigger.removeAttribute('aria-disabled')
      }
    }
  }

  emitState() {
    this.dispatchEvent(new CustomEvent('flora-map:state', {
      bubbles: true, composed: true, detail: { uuid: this.uuid, state: this.state, mapAvailable: this.mapAvailable }
    }))
  }

  async refresh() {
    const request = ++this.sequence
    this.plant = null
    this.census = null
    this.values = null
    this.$('.metric-choice input[value=distribution]').checked = true
    displayRegionDetail(this.shadowRoot)
    this.map?.update({ documented: new Set(), regionalValues: new Map(), selected: '' })
    this.map?.reset()
    if (!this.uuid) {
      this.setState('empty', 'اختر نباتًا لعرض خريطته.')
      this.emitState()
      return
    }
    this.setState('loading', 'جارٍ تحميل خريطة النبات…')
    this.emitState()
    try {
      const atlas = await loadPublicAtlas()
      if (request !== this.sequence || !this.isConnected) return
      const plant = atlas.plants.find(item => item.uuid === this.uuid)
      const senseId = this.getAttribute('sense-id')
      if (!plant) {
        this.setState('unknown_uuid', 'غير متوفر')
      } else if (senseId !== null && plant.senseId !== senseId) {
        this.setState('sense_mismatch', 'غير متوفر')
      } else {
        this.plant = plant
        if (Object.keys(plant.coverage).length) this.showPlant(atlas)
        else this.setState('empty', 'غير متوفر')
      }
    } catch {
      if (request !== this.sequence || !this.isConnected) return
      this.setState('error', 'تعذر تحميل بيانات الخريطة. أعد المحاولة.')
    }
    this.emitState()
  }

  showPlant(atlas) {
    this.census = this.plant.uuid === atlas.palm.uuid ? atlas.palm : null
    if (this.census) this.$('.palm-metric-label').textContent = palmMetricLabel(this.census.year)
    this.setState('ready')
    if (!this.map || this.regions !== atlas.regions) {
      this.map?.destroy()
      this.regions = atlas.regions
      this.map = mountMap(this.$('.map-canvas'), this.regions, {
        onEmphasisChange: id => displayRegionDetail(this.shadowRoot, this.values?.get(id)),
        onViewChange: view => {
          this.$('.zoom-in').disabled = !view.canZoomIn
          this.$('.zoom-out').disabled = !view.canZoomOut
          this.$('.reset-map').disabled = view.isOverview
        }
      })
    }
    this.showMetric()
  }

  showMetric() {
    const trees = this.census && this.metric === 'trees'
    this.metric = trees ? 'trees' : 'distribution'
    this.$('.metric-choice input[value=' + this.metric + ']').checked = true
    const counts = this.plant.coverage
    const coverage = new Map(this.regions.map(region => {
      const documented = Object.prototype.hasOwnProperty.call(counts, region.id)
      return [region.id, regionCoverageValue(region, documented ? counts[region.id] : 0, region.total, documented)]
    }))
    this.values = trees ? withPalmCounts(coverage, this.regions, this.census) : coverage
    displayReaderMetric(this.shadowRoot, this.map, this.values, trees ? this.census.year : null)
  }
}

if (!customElements.get('saudi-flora-map')) customElements.define('saudi-flora-map', SaudiFloraMap)
