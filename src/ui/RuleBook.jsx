// ⚡ Tab 2: Phao Thi Bỏ Túi – các chiêu tủ trong data/cheatsheet.json.
// Mỗi thẻ đúng 5 mảnh: tiêu đề + tỷ lệ ➔ 👀 THẤY / NGHE ➔ 🎯 KHOANH NGAY ➔ ⚡ ví dụ ➔ 🚫 GẠCH NGAY, dưới đáy là nút luyện.
import { useState } from 'react'
import { Ticks, fill } from './common.jsx'

const PART_KEY = 'thl_cheat_part'
const PARTS = [1, 2, 3, 4, 5, 6, 7]

export default function RuleBook({ tricks, labels, onTrain, onOpenFlash }) {
  const [part, setPartState] = useState(() => { try { return Number(localStorage.getItem(PART_KEY)) || 0 } catch { return 0 } })
  const setPart = (p) => { setPartState(p); try { localStorage.setItem(PART_KEY, String(p)) } catch { /* bỏ qua */ } }
  const chip = (on) => `min-h-12 rounded-xl font-black active:scale-95 ${on
    ? 'bg-slate-950 text-yellow-300 shadow dark:bg-yellow-300 dark:text-slate-950'
    : 'bg-white text-slate-800 ring-1 ring-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-600'}`

  return (
    <div className="space-y-3">
      <div className="sticky top-0 z-[4] -mx-3 space-y-1.5 bg-[#f1f5f9] px-3 py-2 sm:mx-0 sm:px-0 dark:bg-[#0f172a]">
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setPart(0)} aria-pressed={!part} className={`${chip(!part)} flex-1 text-base`}>🔥 {labels.cheat_all}</button>
          <button type="button" onClick={onOpenFlash} className="min-h-12 shrink-0 rounded-xl bg-amber-400 px-3 text-base font-black text-slate-950 active:scale-95">{labels.cheat_flash}</button>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {PARTS.map((p) => (
            <button key={p} type="button" onClick={() => setPart(p)} aria-pressed={part === p} className={`${chip(part === p)} text-base`}>P{p}</button>
          ))}
        </div>
      </div>

      <ul className="grid gap-4 md:grid-cols-2">
        {tricks.filter((t) => !part || t.part === part).map((t) => <TrickCard key={t.id} t={t} labels={labels} onTrain={onTrain} />)}
      </ul>
    </div>
  )
}

function TrickCard({ t, labels, onTrain }) {
  const rate = Number(/\d+/.exec(t.rate)?.[0] ?? 0)
  const lines = t.pick.split('\n').length
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl bg-white shadow-lg ring-2 ring-slate-950 dark:bg-slate-900 dark:ring-slate-600">
      <div className="flex items-center gap-2 bg-slate-950 px-3 py-2.5 text-white">
        <span className="shrink-0 rounded-md bg-white px-1.5 py-0.5 text-sm font-black text-slate-950">P{t.part}</span>
        <h2 className="min-w-0 flex-1 text-lg font-black leading-tight"><Ticks text={t.title} /></h2>
        <p className={`shrink-0 rounded-xl px-2 py-1 text-center leading-tight ${rate >= 70 ? 'bg-orange-600 text-white' : 'bg-slate-600 text-white'}`}>
          <span className="block text-sm font-black">{rate >= 70 ? '🔥' : '⚠'} {t.rate}</span>
          <span className="block text-xs font-bold">{t.basis === 'do' ? fill(labels.cheat_measured, { n: t.sample }) : labels.cheat_estimated}</span>
        </p>
      </div>

      <div className="bg-yellow-300 px-3 py-2.5 text-slate-950">
        <p className="text-sm font-black">👀 {labels.cheat_see}</p>
        <p className="whitespace-pre-line text-xl font-black leading-snug"><Ticks text={t.see} /></p>
      </div>

      <div className="flex-1 bg-emerald-700 px-3 py-3 text-white">
        <p className="text-sm font-black text-emerald-100">🎯 {labels.cheat_pick}</p>
        <p className={`whitespace-pre-line font-black leading-snug ${lines > 2 ? 'text-xl' : 'text-[1.7rem]'}`}><Ticks text={t.pick} /></p>
      </div>

      <p className="px-3 py-2.5 text-lg font-bold leading-snug text-slate-900 dark:text-white">⚡ <Ticks text={t.example} /></p>
      <p className="bg-red-100 px-3 py-2.5 text-lg font-bold leading-snug text-red-800 dark:bg-red-950 dark:text-red-200">
        <b className="font-black">🚫 {labels.cheat_avoid}: </b><Ticks text={t.avoid} />
      </p>

      <button type="button" onClick={() => onTrain(t)}
        className="m-3 min-h-14 rounded-xl bg-orange-500 text-lg font-black text-slate-950 active:scale-[0.98]">
        🔥 {labels.cheat_train}
      </button>
    </li>
  )
}
