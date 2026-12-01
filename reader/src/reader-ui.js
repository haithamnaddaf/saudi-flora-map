import tokens from '../../.design-system/uds-tokens.css?inline'
import mapStyles from './map.css?inline'
import widgetStyles from './widget.css?inline'
import { distributionScale } from './regional-coverage.js'
import { presentAreaName } from './area-name.js'
import arabicRegular from '@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-400-normal.woff2?url'
import arabicSemibold from '@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-600-normal.woff2?url'

export const mapStyleText = [tokens.replace(':root', ':host'), widgetStyles, mapStyles].join('\n')
const number = new Intl.NumberFormat('ar-SA-u-nu-arab').format
const yearText = new Intl.NumberFormat('ar-SA-u-nu-arab', { useGrouping: false }).format

let fontsInstalled = false
export function installMapFonts() {
  if (fontsInstalled || !('FontFace' in window)) return
  fontsInstalled = true
  for (const [weight, url] of [['400', arabicRegular], ['600', arabicSemibold]]) {
    const face = new FontFace('IBM Plex Sans Arabic', `url("${url}")`, { weight, display: 'swap' })
    document.fonts.add(face)
    face.load().catch(() => {})
  }
}

export const mapHeadingContent = `<div><p class="eyebrow">مواضع النبات في المملكة العربية السعودية</p><h2 id="flora-heading">خريطة النبات</h2><p class="scientific" lang="la" dir="ltr"></p></div>`
export const mapNavigation = `<div class="map-navigation" role="group" aria-label="التحكم في تكبير الخريطة">
  <button type="button" class="zoom-in" aria-label="تكبير الخريطة" title="تكبير الخريطة">+</button>
  <button type="button" class="zoom-out" aria-label="تصغير الخريطة" title="تصغير الخريطة">−</button>
  <button type="button" class="reset-map" aria-label="عرض المملكة كاملة" title="عرض المملكة كاملة">↺</button>
</div>`

export function palmMetricLabel(year) {
  return 'عدد النخيل · ' + yearText(year)
}

export function readerMetricChoice(year) {
  return `<fieldset class="metric-choice" hidden>
    <legend class="visually-hidden">المعلومات المعروضة</legend>
    <label><input type="radio" name="metric" value="distribution" checked><span>الانتشار الموثّق</span></label>
    <label><input type="radio" name="metric" value="trees"><span class="palm-metric-label">${year == null ? 'عدد النخيل' : palmMetricLabel(year)}</span></label>
  </fieldset>`
}

const legendTitle = 'نسبة المحافظات التي وُثّق فيها النبات'
export const readerLegend = `<section class="census-readout" aria-labelledby="census-title" hidden>
  <h3 class="census-title" id="census-title"></h3><p class="census-value"></p>
</section>
<section class="reader-legend" aria-labelledby="reader-legend-title" hidden>
  <div class="legend-heading"><h3 class="legend-title" id="reader-legend-title">${legendTitle}</h3><span class="legend-detail"></span></div>
  <ul class="legend-scale">${Object.entries(distributionScale).map(([band, label]) => `
    <li data-band="${band}"><span class="legend-sample" aria-hidden="true"></span>
      <span class="legend-label">${label}</span>
    </li>`).join('')}</ul>
</section>`

export function withPalmCounts(coverage, regions, census) {
  const year = yearText(census.year)
  return new Map(regions.map(region => {
    const value = coverage.get(region.id)
    const count = census.counts[region.id]
    const statistic = Number.isSafeInteger(count) && count >= 0 ? number(count) + ' نخلة' : 'لا تتوفر بيانات عن عدد النخيل'
    return [region.id, { ...value, statistic: presentAreaName(region) + ' · ' + statistic, label: value.label + '، إحصاء ' + year + '، ' + statistic }]
  }))
}

export function displayRegionDetail(root, value) {
  root.querySelector('.legend-detail').textContent = value?.detail || ''
  root.querySelector('.census-value').textContent = value?.statistic || 'اختر منطقة لعرض عدد النخيل فيها.'
}

export function displayReaderMetric(root, map, values, censusYear = null) {
  const readout = root.querySelector('.census-readout')
  readout.hidden = censusYear == null
  readout.querySelector('.census-title').textContent = censusYear == null ? '' : 'عدد أشجار نخيل التمر عام ' + yearText(censusYear)
  displayRegionDetail(root)
  const documented = new Set([...values].filter(([, value]) => value.band !== 'none').map(([id]) => id))
  map.update({ regionalValues: values, documented, selected: '', description: legendTitle + '. تنقّل بين المناطق بالأسهم، أو المس المنطقة لقراءة قيمتها.' })
}
