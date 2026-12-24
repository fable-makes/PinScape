import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const projectRoot = process.cwd()

export default defineConfig({
  root: resolve(projectRoot, 'src/renderer'),
  base: '/',
  publicDir: resolve(projectRoot, 'src/renderer/public'),
  plugins: [react()],
  resolve: {
    alias: {
      '@renderer': resolve(projectRoot, 'src/renderer/src'),
      '@shared': resolve(projectRoot, 'src/shared')
    }
  },
  build: {
    outDir: resolve(projectRoot, 'preview-dist'),
    emptyOutDir: true
  }
})
