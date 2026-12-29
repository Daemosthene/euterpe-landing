import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import fs from 'fs'
import { versionFile } from './src/release.js'

// Euterpe's update check reads /version.json. It is written from src/release.js every time the site
// is built or run, so it always matches the page. Don't edit public/version.json by hand.
fs.writeFileSync(path.resolve(__dirname, './public/version.json'), `${JSON.stringify(versionFile, null, 2)}\n`)

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  },
  publicDir: 'public',
  build: {
    assetsDir: 'assets',
    rollupOptions: {
      output: {
        assetFileNames: 'assets/[name].[ext]'
      }
    }
  }
})
