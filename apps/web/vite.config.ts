import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '../..', '');
  const api = `http://127.0.0.1:${process.env.API_PORT || env.API_PORT || 3001}`;

  return {
    cacheDir: process.env.VITE_CACHE_DIR,
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        '/api': api,
        '/socket.io': { target: api, ws: true },
      },
    },
  };
});
