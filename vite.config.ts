import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    watch: {
      // 忽略编辑器和构建产生的临时目录，避免 Windows 上 EBUSY 让 dev server 崩掉。
      ignored: ['**/*.tmpdir/**', '**/.tmp/**', '**/node_modules/**', '**/dist/**'],
    },
  },
})
