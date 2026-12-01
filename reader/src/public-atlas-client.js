import atlasFilename from 'virtual:flora-public-atlas'

let atlasRequest

export function loadPublicAtlas() {
  if (!atlasRequest) {
    atlasRequest = fetch(new URL(atlasFilename, import.meta.url))
      .then(async response => {
        if (!response.ok) throw new Error('Unable to load the regional atlas.')
        const atlas = await response.json()
        if (atlas?.schemaVersion !== 1 || !Array.isArray(atlas.regions) || !Array.isArray(atlas.plants) ||
            typeof atlas.palm?.uuid !== 'string' || !Number.isSafeInteger(atlas.palm.year) ||
            !atlas.palm.counts || typeof atlas.palm.counts !== 'object' || Array.isArray(atlas.palm.counts)) {
          throw new Error('Invalid regional atlas.')
        }
        return atlas
      })
      .catch(error => { atlasRequest = undefined; throw error })
  }
  return atlasRequest
}
