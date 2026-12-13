import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Vercel: base '/'. GitHub Pages: đặt biến GITHUB_PAGES=true ➔ base '/TOEIC_Hack_Lab/'
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: process.env.GITHUB_PAGES === 'true' ? '/TOEIC_Hack_Lab/' : '/',
})
