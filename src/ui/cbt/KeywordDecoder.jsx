// 🐢 Nghe Tách Từng Từ Khóa (Zero-Ear Decoder) – phần Nghe Part 1–4, khi luyện / xem lại:
// máy đọc chậm từng từ khoá quan trọng (config.audio.decoder.rate), nghỉ gap_ms (0.8 giây) giữa 2 từ,
// thẻ "TYPING ➔ THAI-PING = đang gõ phím" chữ siêu to nhấp nháy sáng đúng lúc từ đó vang lên.
import { useEffect, useMemo, useRef, useState } from 'react'
import { speakSequence } from '../../core/speakSeq.js'

const WH = /^(who|what|when|where|why|how|which|whose)$/i

/** Danh sách từ khoá của màn: xray_keywords các câu + từ bắt âm có trong đáp án đúng (không trùng). */
export function decoderWords(questions, { phonetics = [], max = 6 } = {}) {
  const seen = new Set()
  const out = []
  const push = (w) => {
    const k = String(w ?? '').trim()
    if (!k || seen.has(k.toLowerCase())) return
    seen.add(k.toLowerCase())
    out.push(k)
  }
  for (const q of questions) {
    for (const w of q.xray_keywords ?? []) if (!WH.test(w) || Number(q.part) === 2) push(w)
  }
  const hay = questions.map((q) => q.options?.[q.correct_answer] ?? '').join(' ').toLowerCase()
  for (const e of phonetics) if (out.length < max && e.w.length >= 4 && hay.includes(e.w.toLowerCase())) push(e.w)
  return out.slice(0, max)
}

export default function KeywordDecoder({ questions, engine, labels, vietSound, phonetics = [], glossary, settings = {}, accent, onOpen, revealed = false }) {
  const vs = engine.viet_sound
  const sg = engine.survival_glossary
  const ve = engine.neural_voice_engine
  const [cur, setCur] = useState(-1)
  const [running, setRunning] = useState(false)
  const [opened, setOpened] = useState(false)
  const [tick, setTick] = useState(0)
  const stopRef = useRef(null)
  useEffect(() => () => stopRef.current?.(), [])

  const cards = useMemo(() => {
    const byW = new Map(phonetics.map((e) => [e.w.toLowerCase(), e]))
    const sounds = new Map((vietSound?.sounds ?? []).map((e) => [e.w.toLowerCase(), e]))
    return decoderWords(questions, { phonetics, max: settings.max_words ?? 6 }).map((w) => {
      const k = w.toLowerCase()
      const hit = sounds.get(k) ?? byW.get(k)
      const say = hit?.say ?? (vs && vietSound ? w.split(/\s+/).map((x) => vs.sayWord(vietSound, x) ?? x).join(' ') : w)
      const vi = hit?.vi ?? (sg && glossary ? (sg.lookup(glossary, w)?.vi ?? sg.wordsIn(glossary, [w], 1)[0]?.vi) : null) ?? ''
      return { w, say, vi }
    })
  }, [questions, phonetics, vietSound, vs, sg, glossary, settings.max_words])
  if (!cards.length) return null

  const stop = () => { stopRef.current?.(); stopRef.current = null; setRunning(false); setCur(-1) }
  const start = () => {
    stopRef.current?.()
    ve?.stop?.()
    setOpened(true)
    setRunning(true)
    onOpen?.()
    stopRef.current = speakSequence(cards.map((c) => ({ text: c.w })), {
      rate: settings.rate ?? 0.65, gapMs: settings.gap_ms ?? 800, ve, accent: accent && accent !== 'mix' ? accent : 'US',
      onItem: (i) => { setCur(i); setTick((t) => t + 1) },
      onEnd: () => { setRunning(false); stopRef.current = null },
    })
  }
  const now = cards[Math.max(0, cur)]
  const showChips = revealed || opened || running || cur >= 0

  return (
    <div className="space-y-2 rounded-xl border-2 border-emerald-500 bg-emerald-50/60 p-2 dark:bg-emerald-900/20">
      <button type="button" onClick={running ? stop : start}
        className={`min-h-12 w-full rounded-lg px-3 text-base font-black active:scale-95 ${running ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'}`}>
        {running ? labels.decoder_stop : labels.decoder_button}
      </button>
      {(running || cur >= 0) && now && (
        <div key={tick} className="decoder-flash rounded-xl bg-white p-3 text-center shadow dark:bg-slate-900">
          <p className="break-words text-3xl font-black uppercase tracking-wide text-[#1d3b6e] sm:text-4xl dark:text-blue-300">{now.w}</p>
          <p className="break-words text-4xl font-black uppercase leading-tight text-amber-600 sm:text-5xl dark:text-amber-300">➔ {now.say}</p>
          {now.vi && <p className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-300">= {now.vi}</p>}
        </div>
      )}
      {showChips && (
        <>
          {!(running || cur >= 0) && <p className="text-xs text-slate-600 dark:text-slate-300">{labels.decoder_hint}</p>}
          <div className="flex flex-wrap gap-1.5">
            {cards.map((c, i) => (
              <span key={c.w} className={`rounded-full px-2 py-1 text-sm font-bold ${i === cur && running ? 'bg-amber-400 text-slate-900' : 'bg-white text-slate-700 ring-1 ring-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-600'}`}>
                {c.w} <span className="text-amber-700 dark:text-amber-300">{c.say}</span>
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
