import { mountMap } from './map.js'
import { loadPublicAtlas } from './public-atlas-client.js'
import { regionCoverageValue } from './regional-coverage.js'
import {
  installMapFonts, mapStyleText, mapHeadingContent, mapNavigation,
  readerMetricChoice, readerLegend, palmMetricLabel, withPalmCounts, displayReaderMetric, displayRegionDetail
} from './reader-ui.js'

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
        <header class="map-heading" hidden>${mapHeadingContent}${readerMetricChoice()}</header>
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
    this.$('.map-status').textContent = message
    this.$('.empty-state p').textContent = message
    this.$('.empty-state').hidden = ready
    this.$('.retry').hidden = state !== 'error'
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
      const documented = Object.hasOwn(counts, region.id)
      return [region.id, regionCoverageValue(region, documented ? counts[region.id] : 0, region.total, documented)]
    }))
    this.values = trees ? withPalmCounts(coverage, this.regions, this.census) : coverage
    displayReaderMetric(this.shadowRoot, this.map, this.values, trees ? this.census.year : null)
  }
}

if (!customElements.get('saudi-flora-map')) customElements.define('saudi-flora-map', SaudiFloraMap)
