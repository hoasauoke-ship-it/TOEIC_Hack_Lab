// Giao diện tối giản cực độ V8.0 – đúng 4 Tab lớn cố định ở đáy màn hình:
//   Tab 1 🔥 Luyện Mẹo · Tab 2 ⚡ Sổ Tay 7 Part · Tab 3 👂 Luyện Tai · Tab 4 📝 Thi Thử.
// Đã dọn sạch bảng thống kê rối mắt và ngăn kéo phức tạp.
import EarLab from './EarLab.jsx'

export default function Dashboard({ config, engine, labels, tab, onTab, onSync, syncMsg, sounds100, pairs, drillTab, rulesTab, examTab }) {
  const tabs = config.home?.tabs ?? []
  const cur = tabs.find((t) => t.key === tab) ?? tabs[0]

  return (
    <div className="mx-auto max-w-5xl space-y-3 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-black tracking-tight sm:text-2xl">{config.app.slogan}</h1>
          <p className="text-xs font-semibold text-slate-500">{cur ? `${cur.icon} ${cur.title}` : ''} · V{config.app.version}</p>
        </div>
        <button type="button" onClick={onSync}
          className="min-h-11 shrink-0 rounded-xl bg-white px-3 text-sm font-bold text-[#13284b] shadow-sm ring-1 ring-slate-200 active:scale-95 dark:bg-slate-800 dark:text-blue-200 dark:ring-slate-700">
          🔄 {config.ui.sync_button_label}
        </button>
      </header>
      {syncMsg && <p className="rounded-xl bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 dark:bg-sky-900/30 dark:text-sky-100">{syncMsg}</p>}

      {tab === 'drill' && drillTab}
      {tab === 'rules' && rulesTab}
      {tab === 'ear' && <EarLab config={config} engine={engine} labels={labels} sounds={sounds100} pairs={pairs} />}
      {tab === 'exam' && examTab}

      {/* Thanh 4 Tab lớn cố định dưới đáy màn hình – bấm 1 chạm bằng ngón cái */}
      <nav aria-label="Điều hướng chính"
        className="fixed inset-x-0 bottom-0 z-[5] border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
        <div className="mx-auto grid max-w-3xl grid-cols-4">
          {tabs.map((t) => {
            const active = tab === t.key
            return (
              <button key={t.key} type="button" onClick={() => onTab(t.key)} aria-pressed={active}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 px-1 text-xs font-black active:scale-95 sm:text-sm ${active ? 'text-[#13284b] dark:text-blue-300' : 'text-slate-500'}`}>
                <span className={`text-2xl leading-none ${active ? '' : 'opacity-70'}`}>{t.icon}</span>
                <span className={active ? 'rounded-full bg-amber-300 px-2 text-slate-900' : ''}>{t.short}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
