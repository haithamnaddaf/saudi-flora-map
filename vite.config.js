import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { basename, resolve } from 'node:path'
import { defineConfig } from 'vite'
import photoReferences from './docs/plant-viewer-provenance.json' with { type: 'json' }
import { withSaudiRegions } from './scripts/with-saudi-regions.mjs'
import { plantViews } from './reader/src/plant-views.js'

const root = import.meta.dirname
const publicAtlasModule = 'virtual:flora-public-atlas'
const referenceFiles = {
  'favicon.svg': 'public/favicon.svg',
  'BOUNDARIES.txt': 'public/data/SAUDI-REGIONS.txt',
  'OFL.txt': 'node_modules/@fontsource/ibm-plex-sans-arabic/LICENSE'
}
const viewFiles = ['orbit.js', ...Array.from(plantViews.values(), ({ slug }) => 'models/' + slug + '.glb')]
viewFiles.push('sidr/wadi-desktop.webp', 'sidr/wadi-mobile.webp', 'sidr/wadi-fallback.jpg', 'sidr/wadi-ground.webp', 'sidr/wadi-ground.jpg')
viewFiles.push('garden/wadi-small.webp')
for (const name of ['sidr', 'palm', 'khuzama']) {
  for (const image of ['small.webp', 'large.webp', 'fallback.png']) viewFiles.push('garden/' + name + '-' + image)
}
// Keep the already-published photographs at their original URLs.
for (const { slug, featuredDelivery } of photoReferences.plants) {
  if (!featuredDelivery) continue
  for (let frame = 0; frame < 24; frame++) {
    const name = 'spins/' + slug + '/' + String(frame).padStart(2, '0')
    viewFiles.push(name + '.webp', name + '.jpg')
  }
}

function publicReaderAssets() {
  let atlasFilename
  return {
    name: 'flora-public-reader-assets',
    async buildStart() {
      const evidence = JSON.parse(await readFile(resolve(root, 'reader/data/atlas.v2.0.2.json'), 'utf8'))
      const contents = JSON.stringify(await withSaudiRegions(evidence))
      const digest = createHash('sha256').update(contents).digest('hex').slice(0, 16)
      atlasFilename = 'public-atlas-' + digest + '.json'
      this.emitFile({ type: 'asset', fileName: 'assets/' + atlasFilename, source: contents })
      for (const [fileName, file] of Object.entries(referenceFiles)) {
        this.emitFile({ type: 'asset', fileName, source: await readFile(resolve(root, file)) })
      }
      for (const path of viewFiles) {
        const fileName = 'plant-view/' + path
        this.emitFile({ type: 'asset', fileName, source: await readFile(resolve(root, 'public', fileName)) })
      }
    },
    resolveId(id) {
      if (id === publicAtlasModule) return '\0' + publicAtlasModule
    },
    load(id) {
      if (id === '\0' + publicAtlasModule) return 'export default ' + JSON.stringify(atlasFilename)
    },
    generateBundle(_, bundle) {
      const widget = Object.values(bundle).find(item => item.type === 'chunk' && item.isEntry && item.name === 'flora-map')
      if (!widget) this.error('Missing public widget entry.')
      this.emitFile({
        type: 'asset', fileName: 'assets/flora-map.js',
        source: 'export * from "./' + basename(widget.fileName) + '"\n'
      })
    }
  }
}

export default defineConfig({
  root: resolve(root, 'reader'),
  base: './',
  publicDir: false,
  plugins: [publicReaderAssets()],
  build: {
    target: ['es2020', 'safari13.1', 'ios13.4', 'chrome80', 'firefox79', 'edge80'],
    outDir: resolve(root, 'dist'),
    emptyOutDir: true,
    assetsInlineLimit: 0,
    sourcemap: false,
    rollupOptions: {
      input: {
        reader: resolve(root, 'reader/index.html'),
        'flora-map': resolve(root, 'reader/src/public-reader.js')
      },
      output: {
        entryFileNames: 'assets/[name]-[hash].js'
      }
    }
  }
})
