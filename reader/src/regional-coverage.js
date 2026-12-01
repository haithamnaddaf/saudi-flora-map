import { REGION_NAMES } from './area-name.js'

const arabicNumber = new Intl.NumberFormat('ar-SA-u-nu-arab')
const arabicPlural = new Intl.PluralRules('ar')

export const distributionScale = {
  high: 'واسع الانتشار',
  medium: 'متوسط الانتشار',
  low: 'قليل الانتشار',
  regional: 'مدى الانتشار غير محدد',
  none: 'لا تتوفر بيانات',
}

function coverageBand(count, total, regionDocumented) {
  if (count === 0) return regionDocumented ? 'regional' : 'none'
  // Classify the exact fraction before formatting any number for display.
  if (3 * count < total) return 'low'
  if (3 * count < 2 * total) return 'medium'
  return 'high'
}

export function regionCoverageValue(region, count, total, documented) {
  const band = coverageBand(count, total, documented)
  const label = distributionScale[band]
  let detail = label
  let description = 'لا تتوفر بيانات موثقة عن وجود النبات في هذه المنطقة'
  if (band === 'regional') {
    detail = 'وجود النبات موثّق في المنطقة، والمحافظة غير محددة'
    description = label + '، ' + detail
  }
  if (count > 0) {
    const numerator = arabicNumber.format(count), denominator = arabicNumber.format(total)
    const noun = arabicPlural.select(total) === 'few' ? 'محافظات' : 'محافظة'
    detail = label + '، ' + numerator + ' من ' + denominator + ' ' + noun
    description = label + '، عدد المحافظات التي وُثّق فيها النبات ' + numerator + ' من أصل ' + denominator + ' ضمن حدود الخريطة'
  }
  const name = REGION_NAMES[region.id] || region.name
  return {band, count, total, detail, label: name + '، ' + description}
}

export function regionalCoverage(regions, governorates, namedCoverage) {
  const documentedGovernorates = new Set(namedCoverage.governorates.map(place => place.id))
  const documentedRegions = new Set(namedCoverage.regions.map(place => place.id))
  const result = new Map()

  for (const region of regions) {
    let count = 0
    let total = 0
    let regionDocumented = documentedRegions.has(region.id)
    for (const unit of governorates) {
      if (unit.regionId !== region.id) continue
      // The boundary layer also has regional seats. These can support presence
      // in the region but are outside the governorate numerator and denominator.
      if (unit.isRegionalCapital) {
        if (documentedGovernorates.has(unit.id)) regionDocumented = true
      } else {
        total++
        if (documentedGovernorates.has(unit.id)) count++
      }
    }
    result.set(region.id, regionCoverageValue(region, count, total, regionDocumented))
  }
  return result
}
