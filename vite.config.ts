import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Валидная 192x192 PNG иконка (розово-фиолетовый квадрат)
const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAYAAABS3GwHAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAZ0lEQVR4nO3BMQEAAADCoPVPbQ0PoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOA3G9AAAZ7W2r4AAAAASUVORK5CYII=';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'generate-pwa-manifest',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'icon-192.png',
          source: Buffer.from(PNG_BASE64, 'base64'),
        });
        this.emitFile({
          type: 'asset',
          fileName: 'manifest.json',
          source: JSON.stringify(
            {
              name: 'КС — Offline TT',
              short_name: 'КС',
              start_url: '/',
              scope: '/',
              display: 'standalone',
              background_color: '#000000',
              theme_color: '#000000',
              orientation: 'portrait',
              icons: [
                {
                  src: '/icon-192.png',
                  sizes: '192x192',
                  type: 'image/png',
                },
                {
                  src: '/icon-192.png',
                  sizes: '512x512',
                  type: 'image/png',
                },
              ],
            },
            null,
            2
          ),
        });
      },
    },
  ],
});
