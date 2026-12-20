import { defineConfig } from 'vite';

// The build is left unminified on purpose: the published page stays readable.
export default defineConfig({
  base: './',
  assetsInclude: ['**/*.vox'],   // MagicaVoxel models are imported with ?inline
  build: {
    target: 'es2020',
    minify: false,
    modulePreload: false,
    rollupOptions: { output: { entryFileNames: 'assets/game.js' } },
  },
});
