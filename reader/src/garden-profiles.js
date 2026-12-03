import { sidrScenes, sidrSources } from './sidr-content.js'
import { buildSidrScene } from './sidr-geometry.js'
import { palmScenes, palmSources, palmFruit } from './palm-anatomy-content.js'
import { buildPalmScene } from './palm-anatomy-geometry.js'
import { khuzamaScenes, khuzamaSources, khuzamaFruit } from './khuzama-anatomy-content.js'
import { buildKhuzamaScene } from './khuzama-anatomy-geometry.js'

export const gardenProfiles = {
  sidr: {
    scenes: sidrScenes,
    sources: sidrSources,
    build: buildSidrScene,
    fruit: {
      shortcut: 'افتح ثمرة النبق',
      layers: ['skin', 'pulp', 'stone', 'seeds'],
      actions: ['افتح قشرة الثمرة', 'اكشف النواة داخل اللب', 'افتح النواة لترى البذرتين'],
      titles: ['ثمرة النبق كاملة. افتح القشرة لاستكشاف ما بداخلها.', 'ظهر لُبّ النبق.', 'ظهرت النواة الصلبة داخل اللب.', 'ظهرت البذرتان'],
      references: ['sidrFruit', 'sidrFruit', 'sidrStone', 'sidrStone'],
      referenceLabels: ['صورة ثمرة سدر مقطوعة', 'صورة ثمرة سدر مقطوعة', 'صورة النواة المفتوحة', 'صورة النواة المفتوحة'],
    },
  },
  palm: { scenes: palmScenes, sources: palmSources, build: buildPalmScene, fruit: palmFruit, minStage: { membrane: 2, endosperm: 3 } },
  khuzama: { scenes: khuzamaScenes, sources: khuzamaSources, build: buildKhuzamaScene, fruit: khuzamaFruit },
}
