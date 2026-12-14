// Hướng dẫn cài app lên màn hình chính (PWA).
import { useEffect, useState } from 'react'

// Hướng dẫn "Thêm vào màn hình chính". Android/Chrome có nút cài 1 chạm; iPhone phải làm tay qua nút Chia sẻ.
export function InstallGuide() {
  const [prompt, setPrompt] = useState(null)
  const [installed, setInstalled] = useState(() =>
    typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true))

  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); setPrompt(e) }
    const onInstalled = () => setInstalled(true)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled) }
  }, [])

  if (installed) return <p className="text-sm text-emerald-600">✓ Đang chạy như app trên màn hình chính.</p>
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)

  return (
    <details className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700" open={!!prompt}>
      <summary className="cursor-pointer font-semibold">📲 Thêm vào màn hình chính (chạy như app)</summary>
      <div className="mt-3 space-y-3">
        {prompt && (
          <button type="button" onClick={async () => { prompt.prompt(); await prompt.userChoice; setPrompt(null) }}
            className="w-full rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white active:scale-95">Cài app ngay</button>
        )}
        <div className={ios ? '' : 'opacity-70'}>
          <p className="font-semibold">iPhone / iPad (Safari)</p>
          <ol className="ml-5 list-decimal space-y-0.5">
            <li>Mở trang này bằng <b>Safari</b>.</li>
            <li>Bấm nút <b>Chia sẻ</b> (ô vuông có mũi tên ⬆).</li>
            <li>Kéo xuống ➔ chọn <b>Thêm vào MH chính</b> ➔ <b>Thêm</b>.</li>
          </ol>
        </div>
        <div className={ios ? 'opacity-70' : ''}>
          <p className="font-semibold">Android (Chrome)</p>
          <ol className="ml-5 list-decimal space-y-0.5">
            <li>Bấm nút <b>Cài app ngay</b> ở trên (nếu có), hoặc:</li>
            <li>Bấm dấu <b>⋮</b> góc trên phải ➔ <b>Thêm vào màn hình chính</b> / <b>Cài đặt ứng dụng</b>.</li>
          </ol>
        </div>
        <p className="text-xs text-slate-500">Sau khi cài: mở bằng icon tia sét ⚡, toàn màn hình, không còn thanh địa chỉ. Mất mạng vẫn mở được bản đã tải.</p>
      </div>
    </details>
  )
}
