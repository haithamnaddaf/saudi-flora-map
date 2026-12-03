// These are dictionary entries, including the exact thorny variety and desert wildflower.
export const anatomyPlants = [
  { key: 'sidr', uuid: '93d8965c-96bf-4874-887d-09f126d12a8c', name: 'السدر الشوكي', scientificName: 'Ziziphus spina-christi var. divaricata' },
  { key: 'palm', uuid: '2e616c6d-d044-4ef3-981c-99b358724605', name: 'نخيل التمر', scientificName: 'Phoenix dactylifera' },
  { key: 'khuzama', uuid: 'f4fed0ca-96e4-4b9c-9474-e6e94f619a1a', name: 'الخزامى', scientificName: 'Horwoodia dicksoniae' },
]

export function anatomyFor(uuid) {
  return anatomyPlants.find(plant => plant.uuid === uuid)
}
