import './style.css'
import './public-reader.js'
import { startExplorer } from './explorer.js'
import { loadPublicAtlas } from './public-atlas-client.js'

startExplorer({
  loadCatalog: loadPublicAtlas,
  hasCoverage: plant => Object.keys(plant.coverage).length > 0,
  defaultUuid: '75778c46-c2eb-433b-9880-54a755d54042'
})
