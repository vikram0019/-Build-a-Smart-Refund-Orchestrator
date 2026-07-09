import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// During development the React dev server runs on 5173 and proxies /api calls
// to the Node backend on 3000, so there are no CORS headaches.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});
