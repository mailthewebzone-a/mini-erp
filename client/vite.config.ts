import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // In development, /api calls go to the Express server, so cookies just work.
    proxy: { '/api': 'http://localhost:5000' },
  },
});
