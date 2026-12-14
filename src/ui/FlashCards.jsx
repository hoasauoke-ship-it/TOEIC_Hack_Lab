// 🃏 Thẻ Lật Phản Xạ 1 Giây: ôn nhẩm 100 công thức mặt chữ. Mặt trước = tên mẹo, chạm ➔ lật ra "Thấy A ➔ Khoanh B" + bẫy.
// Lọc theo Part, xáo thẻ, đánh dấu "Thuộc rồi" (localStorage thl_flash_known).
import { useMemo, useState } from 'react'

const KEY = 'thl_flash_known'
const readKnown = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]')) } catch { return new Set() } }

export default function FlashCards({ rules, labels, onExit, onTrain }) {
  const all = useMemo(() => (rules?.parts ?? []).flatMap((p) => p.rules.map((r) => ({ ...r, part: p.part }))), [rules])
  const [part, setPart] = useState(0)
  const [seed, setSeed] = useState(0)
  const [known, setKnown] = useState(readKnown)
  const [hideKnown, setHideKnown] = useState(false)
  const deck = useMemo(() => {
    const list = all.filter((r) => (!part || r.part === part) && (!hideKnown || !known.has(r.rule_code)))
    if (!seed) return list
    const a = [...list]
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] }
    return a
  }, [all, part, seed, hideKnown, known])
  const [i, setI] = useState(0)
  const [flip, setFlip] = useState(false)
  const card = deck[Math.min(i, deck.length - 1)]
  const go = (d) => { setFlip(false); setI((x) => (deck.length ? (x + d + deck.length) % deck.length : 0)) }
  const toggleKnown = () => {
    const n = new Set(known)
    if (n.has(card.rule_code)) n.delete(card.rule_code); else n.add(card.rule_code)
    setKnown(n)
    try { localStorage.setItem(KEY, JSON.stringify([...n])) } catch { /* bỏ qua */ }
  }
  const chip = (on) => `min-h-10 shrink-0 rounded-full px-3 text-sm font-semibold ${on ? 'bg-[#13284b] text-white' : 'bg-white text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`

  return (
    <div className="mx-auto max-w-xl space-y-3 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onExit} className="min-h-12 px-2 text-blue-600">⬅ {labels.home}</button>
        <h1 className="flex-1 text-lg font-extrabold">🃏 {labels.flash_title}</h1>
        <span className="text-sm tabular-nums text-slate-500">{known.size}/{all.length} ✓</span>
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((p) => (
          <button key={p} type="button" onClick={() => { setPart(p); setI(0); setFlip(false) }} className={chip(part === p)}>{p ? `P${p}` : labels.flash_all}</button>
        ))}
      </div>
      <div className="flex gap-2 text-sm">
        <button type="button" onClick={() => { setSeed(seed + 1); setI(0); setFlip(false) }} className="min-h-10 rounded-lg bg-white px-3 font-semibold dark:bg-slate-800">🔀 {labels.flash_shuffle}</button>
        <button type="button" onClick={() => { setHideKnown(!hideKnown); setI(0) }} className={`min-h-10 rounded-lg px-3 font-semibold ${hideKnown ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-800'}`}>{labels.flash_hide_known}</button>
      </div>

      {!card ? <p className="rounded-xl bg-emerald-50 p-4 text-center dark:bg-emerald-900/30">{labels.flash_done}</p> : (
        <>
          <button type="button" onClick={() => setFlip(!flip)}
            className={`flex min-h-72 w-full flex-col justify-center gap-3 rounded-3xl p-5 text-left shadow-lg transition active:scale-[0.99] ${flip ? 'bg-white dark:bg-slate-800' : 'bg-gradient-to-br from-[#13284b] to-indigo-600 text-white'}`}>
            <p className="flex items-center gap-2 text-xs font-bold uppercase opacity-80">
              <span>{card.rule_code}</span>{known.has(card.rule_code) && <span>✓</span>}
              <span className="ml-auto tabular-nums">{Math.min(i, deck.length - 1) + 1}/{deck.length}</span>
            </p>
            {!flip ? (
              <>
                <p className="text-2xl font-black leading-snug">{card.name}</p>
                <p className="text-sm opacity-80">👆 {labels.flash_tap}</p>
              </>
            ) : (
              <>
                <p className="text-sm font-bold text-slate-500">{card.name}</p>
                <p className="rounded-xl border-l-4 border-emerald-500 bg-emerald-50 p-3 text-lg font-bold leading-snug text-slate-900 dark:bg-emerald-900/30 dark:text-emerald-50">✍ {card.visual_rule}</p>
                <p className="rounded-xl border-l-4 border-rose-500 bg-rose-50 p-3 text-sm leading-snug text-slate-900 dark:bg-rose-900/30 dark:text-rose-50">✂ {card.trap_warning}</p>
              </>
            )}
          </button>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => go(-1)} className="min-h-12 rounded-xl bg-white font-semibold dark:bg-slate-800">◀</button>
            <button type="button" onClick={toggleKnown} className={`min-h-12 rounded-xl font-semibold ${known.has(card.rule_code) ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-800'}`}>{labels.flash_known}</button>
            <button type="button" onClick={() => go(1)} className="min-h-12 rounded-xl bg-[#13284b] font-semibold text-white">▶</button>
          </div>
          <button type="button" onClick={() => onTrain(card.rule_code)} className="min-h-12 w-full rounded-xl bg-orange-500 font-semibold text-white">🔥 {labels.rulebook_train}</button>
        </>
      )}
    </div>
  )
}
