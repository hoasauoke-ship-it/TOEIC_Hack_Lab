// Khung giao diện ưu tiên điện thoại dọc:
// - ScreenFrame: chiếm trọn chiều cao màn hình, thanh trên luôn nằm yên, phần dưới tự cuộn.
// - SplitView: nhóm nhiều câu (Part 3, 4, 6, 7) ➔ khung bài đọc cuộn riêng ở trên + khung đáp án cuộn riêng ở dưới.
//   Màn hình rộng (≥1024px) ➔ 2 cột trái/phải.
import { useEffect, useState } from 'react'

export function TopBar({ children }) {
  return (
    <div className="flex-none border-b border-slate-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
      <div className="flex min-h-12 items-center gap-2 py-1.5 text-sm">{children}</div>
    </div>
  )
}

export function ScreenFrame({ bar, children }) {
  return (
    <section className="-mx-3 flex h-dvh flex-col px-3 sm:-mx-6 sm:px-6">
      <TopBar>{bar}</TopBar>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </section>
  )
}

const SIZES = [
  { basis: '32%', label: '↕ Mở rộng bài đọc' },
  { basis: '50%', label: '↕ Mở rộng bài đọc' },
  { basis: '68%', label: '↕ Thu nhỏ bài đọc' },
]

const scrollPane = 'min-h-0 overflow-y-auto overscroll-contain'

/** top: bài đọc / hội thoại (null = câu lẻ ➔ chỉ 1 khung cuộn). resetKey đổi ➔ cuộn về đầu. */
export function SplitView({ top, bottom, resetKey }) {
  const [size, setSize] = useState(1)
  const [topEl, setTopEl] = useState(null)
  const [bottomEl, setBottomEl] = useState(null)
  useEffect(() => { topEl?.scrollTo(0, 0); bottomEl?.scrollTo(0, 0) }, [resetKey, topEl, bottomEl])

  if (!top) {
    return <div ref={setBottomEl} className={`${scrollPane} flex-1 space-y-4 py-3 pb-[calc(1rem+env(safe-area-inset-bottom))]`}>{bottom}</div>
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 pt-2 lg:grid lg:grid-cols-2 lg:gap-4" style={{ '--top-basis': SIZES[size].basis }}>
      <div className="relative flex min-h-0 flex-none basis-(--top-basis) flex-col rounded-xl border border-slate-200 dark:border-slate-700 lg:basis-auto">
        <div ref={setTopEl} className={`${scrollPane} flex-1 space-y-3 p-2`}>{top}</div>
        <button type="button" onClick={() => setSize((s) => (s + 1) % SIZES.length)}
          className="flex-none border-t border-slate-200 py-1.5 text-xs font-semibold text-slate-500 active:bg-slate-100 dark:border-slate-700 dark:active:bg-slate-800 lg:hidden">
          {SIZES[size].label}
        </button>
      </div>
      <div ref={setBottomEl} className={`${scrollPane} flex-1 space-y-4 pb-[calc(1rem+env(safe-area-inset-bottom))]`}>{bottom}</div>
    </div>
  )
}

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
