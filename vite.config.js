import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import pkg from './package.json' with { type: 'json' }

// Vercel: base '/'. GitHub Pages: đặt biến GITHUB_PAGES=true ➔ base '/TOEIC_Hack_Lab/'
export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  base: process.env.GITHUB_PAGES === 'true' ? '/TOEIC_Hack_Lab/' : '/',
})
