import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backend = env.VITE_BACKEND_URL || 'http://127.0.0.1:8000';

  return {
    plugins: [react(), tailwindcss()],
    build: {
      rollupOptions: {
        output: {
          // Keeps the main file small, the camera library loads in its own file
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            scanner: ['html5-qrcode'],
            ui: ['lucide-react', 'sonner', 'axios'],
          },
        },
      },
      chunkSizeWarningLimit: 700,
    },
    server: {
      port: 5173,
      // Lets you open the app from a phone on the same Wi-Fi
      host: true,
      // During development the Laravel API is reached through this proxy,
      // so there are no CORS problems and image URLs keep working.
      proxy: {
        '/api': { target: backend, changeOrigin: true },
        '/storage': { target: backend, changeOrigin: true },
      },
    },
  };
});
