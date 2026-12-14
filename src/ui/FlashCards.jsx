// 🃏 Thẻ Lật Anh – Việt (khu vực 1 trang chủ): 3 bộ thẻ
//   words  : từ khoá TOEIC (từ điển chạm dịch) ➔ mặt sau = cách đọc kiểu Việt (nếu có) + nghĩa
//   suffix : đuôi từ sống còn (data/suffix_cards.json) ➔ mặt sau = thấy đuôi này thì khoanh khi nào + ví dụ
//   rules  : 100 công thức mẹo ➔ mặt sau = "Thấy A ➔ Khoanh B" + bẫy, nút "Luyện mã này"
// "Thuộc rồi" lưu ở localStorage thl_flash_known (khoá = bộ:mặt trước).
import { useMemo, useState } from 'react'

const KEY = 'thl_flash_known'
const readKnown = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]')) } catch { return new Set() } }
const shuffle = (list) => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] }
  return a
}

export default function FlashCards({ rules, glossary, phonetics, suffixCards, labels, request = {}, onExit, onTrain }) {
  const [deckKey, setDeckKey] = useState(request.deck ?? 'words')
  const decks = useMemo(() => {
    const say = new Map((phonetics ?? []).map((p) => [p.w.toLowerCase(), p.say]))
    const words = glossary ? [...glossary.single.values(), ...glossary.phrases] : []
    return {
      words: words.map((e) => ({ id: 'w:' + e.w, front: e.w, say: say.get(String(e.w).toLowerCase()), back: e.vi })),
      suffix: (suffixCards ?? []).map((c) => ({ id: 's:' + c.front, front: c.front, back: c.back, ex: c.ex })),
      rules: (rules?.parts ?? []).flatMap((p) => p.rules.map((r) => ({ id: 'r:' + r.rule_code, code: r.rule_code, part: p.part, front: r.name, back: r.visual_rule, trap: r.trap_warning }))),
    }
  }, [glossary, phonetics, suffixCards, rules])
  const [part, setPart] = useState(0)
  const [seed, setSeed] = useState(0)
  const [known, setKnown] = useState(readKnown)
  const [hideKnown, setHideKnown] = useState(false)
  const deck = useMemo(() => {
    const list = (decks[deckKey] ?? []).filter((c) => (!part || c.part === part) && (!hideKnown || !known.has(c.id)))
    return seed ? shuffle(list) : list
  }, [decks, deckKey, part, seed, hideKnown, known])
  const [i, setI] = useState(0)
  const [flip, setFlip] = useState(false)
  const card = deck[Math.min(i, deck.length - 1)]
  const reset = () => { setI(0); setFlip(false) }
  const go = (d) => { setFlip(false); setI((x) => (deck.length ? (x + d + deck.length) % deck.length : 0)) }
  const toggleKnown = () => {
    const n = new Set(known)
    if (n.has(card.id)) n.delete(card.id); else n.add(card.id)
    setKnown(n)
    try { localStorage.setItem(KEY, JSON.stringify([...n])) } catch { /* bỏ qua */ }
  }
  const chip = (on) => `min-h-12 shrink-0 rounded-full px-4 text-sm font-semibold ${on ? 'bg-[#13284b] text-white' : 'bg-white text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`
  const knownInDeck = (decks[deckKey] ?? []).filter((c) => known.has(c.id)).length

  return (
    <div className="mx-auto max-w-xl space-y-3 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onExit} className="min-h-12 px-2 text-blue-600">⬅ {labels.home}</button>
        <h1 className="flex-1 text-lg font-extrabold">🃏 {labels.flash_title}</h1>
        <span className="text-sm tabular-nums text-slate-500">{knownInDeck}/{(decks[deckKey] ?? []).length} ✓</span>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {['words', 'suffix', 'rules'].map((k) => (
          <button key={k} type="button" onClick={() => { setDeckKey(k); setPart(0); reset() }} className={chip(deckKey === k)}>{labels[`flash_deck_${k}`]}</button>
        ))}
      </div>
      {deckKey === 'rules' && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((p) => (
            <button key={p} type="button" onClick={() => { setPart(p); reset() }} className={chip(part === p)}>{p ? `P${p}` : labels.flash_all}</button>
          ))}
        </div>
      )}
      <div className="flex gap-2 text-sm">
        <button type="button" onClick={() => { setSeed(seed + 1); reset() }} className="min-h-12 rounded-lg bg-white px-3 font-semibold dark:bg-slate-800">🔀 {labels.flash_shuffle}</button>
        <button type="button" onClick={() => { setHideKnown(!hideKnown); reset() }} className={`min-h-12 rounded-lg px-3 font-semibold ${hideKnown ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-800'}`}>{labels.flash_hide_known}</button>
      </div>

      {!card ? <p className="rounded-xl bg-emerald-50 p-4 text-center dark:bg-emerald-900/30">{labels.flash_done}</p> : (
        <>
          <button type="button" onClick={() => setFlip(!flip)}
            className={`flex min-h-72 w-full flex-col justify-center gap-3 rounded-3xl p-5 text-left shadow-lg transition active:scale-[0.99] ${flip ? 'bg-white dark:bg-slate-800' : 'bg-gradient-to-br from-[#13284b] to-indigo-600 text-white'}`}>
            <p className="flex items-center gap-2 text-xs font-bold uppercase opacity-80">
              <span>{card.code ?? ''}</span>{known.has(card.id) && <span>✓</span>}
              <span className="ml-auto tabular-nums">{Math.min(i, deck.length - 1) + 1}/{deck.length}</span>
            </p>
            {!flip ? (
              <>
                <p className={`font-black leading-snug ${deckKey === 'rules' ? 'text-2xl' : 'text-4xl'}`}>{card.front}</p>
                <p className="text-sm opacity-80">👆 {deckKey === 'rules' ? labels.flash_tap : labels.flash_tap_word}</p>
              </>
            ) : (
              <>
                <p className="text-lg font-bold text-slate-500">{card.front}{card.say && <span className="ml-2 text-amber-600">({card.say})</span>}</p>
                <p className="rounded-xl border-l-4 border-emerald-500 bg-emerald-50 p-3 text-xl font-bold leading-snug text-slate-900 dark:bg-emerald-900/30 dark:text-emerald-50">{deckKey === 'rules' ? '✍ ' : ''}{card.back}</p>
                {card.ex && <p className="text-base leading-snug text-slate-700 dark:text-slate-200">📌 {card.ex}</p>}
                {card.trap && <p className="rounded-xl border-l-4 border-rose-500 bg-rose-50 p-3 text-sm leading-snug text-slate-900 dark:bg-rose-900/30 dark:text-rose-50">✂ {card.trap}</p>}
              </>
            )}
          </button>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => go(-1)} className="min-h-12 rounded-xl bg-white font-semibold dark:bg-slate-800">◀</button>
            <button type="button" onClick={toggleKnown} className={`min-h-12 rounded-xl font-semibold ${known.has(card.id) ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-800'}`}>{labels.flash_known}</button>
            <button type="button" onClick={() => go(1)} className="min-h-12 rounded-xl bg-[#13284b] font-semibold text-white">▶</button>
          </div>
          {card.code && <button type="button" onClick={() => onTrain(card.code)} className="min-h-12 w-full rounded-xl bg-orange-500 font-semibold text-white">🔥 {labels.rulebook_train}</button>}
        </>
      )}
    </div>
  )
}
