import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The admin SPA is served by the API server on port 3500 (middleware mode in dev,
// static dist/ in production), so API calls are same-origin.
export default defineConfig({
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true, sourcemap: false },
});
