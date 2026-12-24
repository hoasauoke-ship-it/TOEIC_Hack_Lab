import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// Dọn cache đề của bản cũ (V8 trở về trước) còn nằm trong máy.
try {
  Object.keys(localStorage).filter((k) => k.startsWith('thl_cache:')).forEach((k) => localStorage.removeItem(k))
} catch { /* máy chặn lưu ➔ không có gì để dọn */ }

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
)

// PWA: chạy như app, mất mạng vẫn mở được (chỉ bản build).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => {})
  })
}
