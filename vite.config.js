import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [sveltekit()],
  ssr: {
    // Externalize fintekkers to let Node.js handle CommonJS natively
    // This prevents Vite from trying to bundle CommonJS modules
    external: ['@fintekkers/ledger-models'],
    noExternal: ['uuid', 'luxon']
  },
  resolve: {
    // Ensure proper module resolution
    conditions: ['node', 'import', 'module', 'default']
  },
  optimizeDeps: {
    include: ['uuid', 'luxon'],
    exclude: ['@fintekkers/ledger-models']
  }
});
