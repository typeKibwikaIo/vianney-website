import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Front-end only: no API server. Content is stored in the browser (see src/lib/local/).
export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
  preview: { port: 4173 },
});
