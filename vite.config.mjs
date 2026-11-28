import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { fileURLToPath } from 'node:url'

const shim = fileURLToPath(new URL('./three-shim.js', import.meta.url))

// mind-ar 1.2.5 imports `sRGBEncoding`, which new three.js removed. Only mind-ar's wrapper gets the shim.
const mindarThreeShim = {
  name: 'mindar-three-shim',
  enforce: 'pre',
  resolveId(source, importer) {
    if (source === 'three' && importer?.includes('mind-ar/src/image-target/three.js')) return shim
  },
}

// basicSsl: phones only allow camera access over HTTPS.
export default defineConfig({
  plugins: [mindarThreeShim, react(), basicSsl()],
  build: { outDir: 'dist-ar' },
  // mind-ar's source uses '?raw' html imports that the dependency pre-bundler can't load.
  optimizeDeps: { exclude: ['mind-ar'], include: ['@tensorflow/tfjs'] },
})
