import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  define: {
    __APP_BUILD_ID__: JSON.stringify(
      process.env.BUILD_ID ?? new Date().toISOString().slice(0, 10).replace(/-/g, ''),
    ),
  },
  build: { outDir: 'dist' },
});
