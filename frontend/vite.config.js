import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The backend only accepts requests from this port (CORS_ORIGIN), so fail
// instead of silently moving to another one.
export default defineConfig({
  plugins: [react()],
  server: { port: 5174, strictPort: true },
  preview: { port: 5174, strictPort: true },
});
