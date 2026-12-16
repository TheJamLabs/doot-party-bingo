import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

// The Vue plugin lets tests import modules that reference .vue views (the pure
// logic under test lives alongside those components).
export default defineConfig({
  plugins: [vue()],
  test: {
    include: ['src/**/*.{test,spec}.ts'],
    exclude: ['**/node_modules/**', '**/dist/**'],
    environment: 'node',
  },
})