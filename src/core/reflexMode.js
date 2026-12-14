// Grandmaster: công tắc "⏱ Chế độ Phản Xạ (Ép giờ)". Mặc định TẮT (học chậm rãi, không đồng hồ, không đánh rớt vì chậm).
// Lưu ở localStorage, mọi màn hình dùng chung qua sự kiện 'thl-reflex'.
import { useEffect, useState } from 'react'

const KEY = 'thl_reflex_mode'
export function readReflex(config) {
  try {
    const v = localStorage.getItem(KEY)
    if (v === '1') return true
    if (v === '0') return false
  } catch { /* bỏ qua */ }
  return !!config?.modes?.reflex_mode?.default_on
}
export function writeReflex(on) {
  try { localStorage.setItem(KEY, on ? '1' : '0') } catch { /* bỏ qua */ }
  window.dispatchEvent(new CustomEvent('thl-reflex', { detail: on }))
}
export function useReflexMode(config) {
  const [on, setOn] = useState(() => readReflex(config))
  useEffect(() => {
    const h = (e) => setOn(!!e.detail)
    window.addEventListener('thl-reflex', h)
    return () => window.removeEventListener('thl-reflex', h)
  }, [])
  return [on, writeReflex]
}
