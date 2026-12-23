import { defineConfig } from 'vite';

// The build is left unminified on purpose: the published page stays readable.
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    minify: false,
    modulePreload: false,
    assetsInlineLimit: 200000,        // the font travels inside the stylesheet, so the game works offline
    chunkSizeWarningLimit: 3000,
    rollupOptions: { output: { entryFileNames: 'assets/game.js', assetFileNames: 'assets/game[extname]' } },
  },
});
