import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const backendOrigin = loadEnv(mode, process.cwd(), '').VITE_BACKEND_ORIGIN ||
    'http://127.0.0.1:8000';

  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: '127.0.0.1',
      port: 5173,
      proxy: {
        '^/auth/callback(?:\\?|$)': {
          target: backendOrigin,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/auth\/callback/, '/api/auth/callback/'),
        },
        '/backend': {
          target: backendOrigin,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/backend/, ''),
        },
      },
    },
  };
});
