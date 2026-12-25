// Chặn trắng màn hình: app lỗi ➔ hiện lý do + nút xoá dữ liệu tạm rồi mở lại (giữ lịch sử làm bài).
import { Component } from 'react'

async function resetAndReload() {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('thl_cache:') || k.startsWith('thl_home_tab')) localStorage.removeItem(k) } catch { /* máy chặn lưu */ }
  try { for (const k of await caches.keys()) if (k.startsWith('thl-')) await caches.delete(k) } catch { /* không có bộ nhớ đệm */ }
  window.location.reload()
}

export default class CrashScreen extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) { return { error } }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <main className="mx-auto max-w-md space-y-4 p-6 text-slate-900 dark:text-slate-100">
        <h1 className="text-2xl font-black">App bị lỗi</h1>
        <p className="text-lg">Bấm nút dưới để mở lại. Lịch sử làm bài vẫn giữ nguyên.</p>
        <button type="button" onClick={resetAndReload} className="min-h-14 w-full rounded-xl bg-orange-500 text-lg font-black text-slate-950">🔄 Mở lại app</button>
        <p className="break-words text-sm">Vẫn lỗi thì chụp màn hình này gửi lại: V{__APP_VERSION__} · {String(error?.message ?? error)}</p>
      </main>
    )
  }
}
