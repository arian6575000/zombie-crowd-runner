import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `vite build`               -> dist/         installable PWA
// `vite build --mode single` -> dist-single/  one HTML file that opens by double-click
export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    base: './',
    publicDir: single ? false : 'public',
    build: {
      outDir: single ? 'dist-single' : 'dist',
      chunkSizeWarningLimit: 1200,
    },
    plugins: [
      single
        ? viteSingleFile()
        : VitePWA({
            registerType: 'autoUpdate',
            manifest: {
              name: 'Zombie Crowd Runner',
              short_name: 'Zombie Runner',
              display: 'fullscreen',
              background_color: '#1b2233',
              theme_color: '#1b2233',
              icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
            },
            workbox: { globPatterns: ['**/*.{js,css,html,svg}'] },
          }),
    ],
  };
});
