import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { basename, resolve } from 'node:path'
import { defineConfig } from 'vite'

const root = import.meta.dirname
const publicAtlasModule = 'virtual:flora-public-atlas'
const referenceFiles = {
  'favicon.svg': 'public/favicon.svg',
  'BOUNDARIES.txt': 'public/data/BOUNDARIES.txt',
  'OFL.txt': 'node_modules/@fontsource/ibm-plex-sans-arabic/LICENSE'
}

function publicReaderAssets() {
  let atlasFilename
  return {
    name: 'flora-public-reader-assets',
    async buildStart() {
      const contents = await readFile(resolve(root, 'reader/data/atlas.v2.0.2.json'))
      const digest = createHash('sha256').update(contents).digest('hex').slice(0, 16)
      atlasFilename = 'public-atlas-' + digest + '.json'
      this.emitFile({ type: 'asset', fileName: 'assets/' + atlasFilename, source: contents })
      for (const [fileName, file] of Object.entries(referenceFiles)) {
        this.emitFile({ type: 'asset', fileName, source: await readFile(resolve(root, file)) })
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
