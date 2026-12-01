export const REGION_NAMES = Object.freeze({
  'SA-01': 'منطقة الرياض', 'SA-02': 'منطقة مكة المكرمة', 'SA-03': 'منطقة المدينة المنورة',
  'SA-04': 'المنطقة الشرقية', 'SA-05': 'منطقة القصيم', 'SA-06': 'منطقة حائل',
  'SA-07': 'منطقة تبوك', 'SA-08': 'منطقة الحدود الشمالية', 'SA-09': 'منطقة جازان',
  'SA-10': 'منطقة نجران', 'SA-11': 'منطقة الباحة', 'SA-12': 'منطقة الجوف', 'SA-14': 'منطقة عسير'
})

export function presentAreaName(area) {
  if (area.level === 'governorate') return (area.isRegionalCapital ? 'نطاق مدينة ' : 'محافظة ') + area.name
  return REGION_NAMES[area.id] || 'منطقة ' + area.name
}
