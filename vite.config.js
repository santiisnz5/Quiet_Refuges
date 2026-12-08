import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        home: 'index.html',
        account: 'account/index.html',
        reset: 'account/reset/index.html',
        admin: 'admin/index.html',
      },
    },
  },
});
