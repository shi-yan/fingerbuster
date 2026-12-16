import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  base: '/fingerbuster/',
  build: {
    rollupOptions: { input: ['index.html', 'tab/index.html'] },
    minify: false, // Disable minification for debugging
    sourcemap: true
  }
})
