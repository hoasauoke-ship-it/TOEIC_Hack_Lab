// 🃏 Thẻ Lật Anh – Việt (khu vực 1 trang chủ): 3 bộ thẻ
//   words  : từ khoá TOEIC (từ điển chạm dịch) ➔ 🔊 loa đọc giọng Mỹ / Anh (tự đọc khi mở thẻ nếu bật loa),
//            mặt sau = đọc bồi kiểu Việt (say) + nghĩa + 1 cụm hay gặp trong đề (ex)
//   suffix : đuôi từ sống còn (data/suffix_cards.json) ➔ mặt sau = thấy đuôi này thì khoanh khi nào + ví dụ
//   rules  : các chiêu tủ trong data/cheatsheet.json ➔ mặt trước 👀 THẤY / NGHE, mặt sau 🎯 KHOANH NGAY + ví dụ, nút luyện đúng chiêu
// "Thuộc rồi" lưu ở localStorage thl_flash_known (khoá = bộ:mặt trước).
import { useMemo, useState } from 'react'
import { Ticks } from './common.jsx'

const KEY = 'thl_flash_known'
const AUTO_KEY = 'thl_flash_autoplay'
const ACC_KEY = 'thl_flash_accent'
const readPref = (k, d) => { try { return localStorage.getItem(k) ?? d } catch { return d } }
const savePref = (k, v) => { try { localStorage.setItem(k, v) } catch { /* bỏ qua */ } }
const readKnown = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]')) } catch { return new Set() } }
const shuffle = (list) => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] }
  return a
}

export default function FlashCards({ tricks, glossary, phonetics, suffixCards, engine, labels, request = {}, onExit, onTrain }) {
  const ve = engine?.neural_voice_engine
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window
  const [auto, setAuto] = useState(() => readPref(AUTO_KEY, '1') === '1')
  const [accent, setAccent] = useState(() => readPref(ACC_KEY, 'US'))
  const speak = (text) => {
    if (!canSpeak || !text) return
    const ss = window.speechSynthesis
    ss.cancel()
    const u = new SpeechSynthesisUtterance(text)
    const pv = ve?.pickVoice?.(accent, 'narrator', ve.settings?.accents)
    if (pv?.voice) u.voice = pv.voice
    u.lang = pv?.lang ?? (accent === 'UK' ? 'en-GB' : 'en-US')
    u.rate = 0.85
    ss.speak(u)
  }
  const [deckKey, setDeckKey] = useState(request.deck ?? 'words')
  const decks = useMemo(() => {
    const say = new Map((phonetics ?? []).map((p) => [p.w.toLowerCase(), p.say]))
    const words = glossary ? [...glossary.single.values(), ...glossary.phrases] : []
    return {
      words: words.map((e) => ({ id: 'w:' + e.w, front: e.w, say: e.say ?? say.get(String(e.w).toLowerCase()), back: e.vi, ex: e.ex, speak: true })),
      suffix: (suffixCards ?? []).map((c) => ({ id: 's:' + c.front, front: c.front, back: c.back, ex: c.ex })),
      rules: (tricks ?? []).map((t) => ({ id: 'c:' + t.id, trick: t, part: t.part, front: t.see, back: t.pick, ex: t.example })),
    }
  }, [glossary, phonetics, suffixCards, tricks])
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
  // Bật loa ➔ phát đồng bộ trực tiếp trong sự kiện chạm nút để iOS Safari không chặn tiếng.
  const go = (d) => {
    setFlip(false)
    if (!deck.length) { setI(0); return }
    const nextIdx = (Math.min(i, deck.length - 1) + d + deck.length) % deck.length
    setI(nextIdx)
    const nextCard = deck[nextIdx]
    if (auto && nextCard?.speak) speak(nextCard.front)
  }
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
          <button key={k} type="button" onClick={() => { setDeckKey(k); setPart(0); reset(); if (k === 'words' && auto && decks.words?.[0]?.speak) speak(decks.words[0].front) }} className={chip(deckKey === k)}>{labels[`flash_deck_${k}`]}</button>
        ))}
      </div>
      {deckKey === 'rules' && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((p) => (
            <button key={p} type="button" onClick={() => { setPart(p); reset() }} className={chip(part === p)}>{p ? `P${p}` : labels.flash_all}</button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2 text-sm">
        <button type="button" onClick={() => { setSeed(seed + 1); reset() }} className="min-h-12 rounded-lg bg-white px-3 font-semibold dark:bg-slate-800">🔀 {labels.flash_shuffle}</button>
        {deckKey === 'words' && canSpeak && (
          <>
            <button type="button" onClick={() => { const next = !auto; setAuto(next); savePref(AUTO_KEY, next ? '1' : '0'); if (next && card?.speak) speak(card.front) }} className={`min-h-12 rounded-lg px-3 font-semibold ${auto ? 'bg-sky-600 text-white' : 'bg-white dark:bg-slate-800'}`}>{auto ? '🔊' : '🔇'} {labels.flash_auto}</button>
            <button type="button" onClick={() => { const a = accent === 'US' ? 'UK' : 'US'; setAccent(a); savePref(ACC_KEY, a) }} className="min-h-12 rounded-lg bg-white px-3 font-semibold dark:bg-slate-800">{accent === 'US' ? '🇺🇸 Mỹ' : '🇬🇧 Anh'}</button>
          </>
        )}
        <button type="button" onClick={() => { setHideKnown(!hideKnown); reset() }} className={`min-h-12 rounded-lg px-3 font-semibold ${hideKnown ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-800'}`}>{labels.flash_hide_known}</button>
      </div>

      {!card ? <p className="rounded-xl bg-emerald-50 p-4 text-center dark:bg-emerald-900/30">{labels.flash_done}</p> : (
        <>
          <div role="button" tabIndex={0} onClick={() => setFlip(!flip)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setFlip(!flip) }}
            className={`relative flex min-h-72 w-full cursor-pointer flex-col justify-center gap-3 rounded-3xl p-5 text-left shadow-lg transition active:scale-[0.99] ${flip ? 'bg-white dark:bg-slate-800' : 'bg-gradient-to-br from-[#13284b] to-indigo-600 text-white'}`}>
            <p className="flex items-center gap-2 text-sm font-bold opacity-80">
              <span>{card.trick ? `P${card.part} · ${card.trick.title}` : ''}</span>{known.has(card.id) && <span>✓</span>}
              <span className="ml-auto tabular-nums">{Math.min(i, deck.length - 1) + 1}/{deck.length}</span>
            </p>
            {!flip ? (
              <>
                {card.trick && <p className="text-base font-black text-yellow-300">👀 {labels.cheat_see}</p>}
                <p className={`whitespace-pre-line font-black leading-snug ${card.trick ? 'text-3xl' : 'text-4xl'}`}>{card.trick ? <Ticks text={card.front} /> : card.front}</p>
                <p className="text-sm opacity-80">👆 {deckKey === 'rules' ? labels.flash_tap : labels.flash_tap_word}</p>
              </>
            ) : (
              <>
                {deckKey === 'rules' ? (
                  <>
                    <p className="text-base font-black text-emerald-700 dark:text-emerald-300">🎯 {labels.cheat_pick}</p>
                    <p className="whitespace-pre-line text-2xl font-black leading-snug text-emerald-700 dark:text-emerald-300"><Ticks text={card.back} /></p>
                    <p className="text-lg font-bold leading-snug text-slate-800 dark:text-slate-100">⚡ <Ticks text={card.ex} /></p>
                  </>
                ) : (
                  <>
                    <p className="text-2xl font-black text-slate-900 dark:text-white">{card.front}{card.say && <span className="ml-2 text-xl text-amber-600">➔ {card.say}</span>}</p>
                    <p className="text-2xl font-bold leading-snug text-emerald-700 dark:text-emerald-300">= {card.back}</p>
                    {card.ex && <p className="pr-14 text-base leading-snug text-slate-700 dark:text-slate-200">📌 {card.ex}</p>}
                  </>
                )}
              </>
            )}
            {card.speak && canSpeak && (
              <button type="button" aria-label={labels.flash_speak} onClick={(e) => { e.stopPropagation(); speak(card.front) }}
                className={`absolute bottom-3 right-3 size-14 rounded-full text-2xl shadow-md active:scale-95 ${flip ? 'bg-sky-600 text-white' : 'bg-white/90 text-[#13284b]'}`}>🔊</button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => go(-1)} className="min-h-12 rounded-xl bg-white font-semibold dark:bg-slate-800">◀</button>
            <button type="button" onClick={toggleKnown} className={`min-h-12 rounded-xl font-semibold ${known.has(card.id) ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-800'}`}>{labels.flash_known}</button>
            <button type="button" onClick={() => go(1)} className="min-h-12 rounded-xl bg-[#13284b] font-semibold text-white">▶</button>
          </div>
          {card.trick && <button type="button" onClick={() => onTrain(card.trick)} className="min-h-12 w-full rounded-xl bg-orange-500 font-semibold text-white">🔥 {labels.cheat_train}</button>}
        </>
      )}
    </div>
  )
}
