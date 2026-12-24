// 👂 Tab Luyện Tai & Âm Thanh (Trang chủ):
//   1) 🔊 100 Âm Thanh Sống Còn – thẻ to dạng lưới 2 cột (chữ tiếng Anh · đọc bồi chữ to · nghĩa), chạm thẻ ➔ máy đọc.
//      Nút "🔊 Nghe Tự Động Lần Lượt": máy tự đọc từ trên xuống, khung "Đang đọc" hiện chữ + đọc bồi siêu to.
//   2) 🎧 30 Cặp Từ Dễ Nghe Nhầm – 2 chữ cạnh nhau, bấm từng chữ hoặc 🔁 nghe luân phiên.
// Dữ liệu: data/survival_sounds_100.json, data/confusable_pairs.json · cấu hình: config.home.survival_sounds, config.home.ear.
import { useEffect, useRef, useState } from 'react'
import { speakSequence, speakOne } from '../core/speakSeq.js'

export default function EarLab({ config, engine, labels, sounds = [], pairs = [] }) {
  const cfg = config.home?.survival_sounds ?? {}
  const ear = config.home?.ear ?? {}
  const ve = engine.neural_voice_engine
  const speeds = config.audio?.speed_options ?? [0.65, 0.75, 1]
  const [rate, setRate] = useState(ear.auto_rate ?? cfg.speak_rate ?? 0.75)
  const [cur, setCur] = useState(null) // { kind: 'w' | 'pa' | 'pb', i }
  const [auto, setAuto] = useState(false)
  const [pairRun, setPairRun] = useState(null)
  const stopRef = useRef(null)
  const cardRefs = useRef({})
  useEffect(() => () => stopRef.current?.(), [])

  const stopAll = () => { stopRef.current?.(); stopRef.current = null; setAuto(false); setPairRun(null); setCur(null) }
  const one = (text, mark) => {
    stopAll()
    setCur(mark)
    stopRef.current = speakOne(text, { rate, ve, onEnd: () => setCur((c) => (c === mark ? null : c)) })
  }
  const runAuto = () => {
    stopAll()
    setAuto(true)
    stopRef.current = speakSequence(sounds.map((e) => ({ text: e.w })), {
      rate, gapMs: ear.auto_gap_ms ?? 900, ve,
      onItem: (i) => {
        setCur({ kind: 'w', i })
        cardRefs.current[i]?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
      },
      onEnd: () => { setAuto(false); setCur(null); stopRef.current = null },
    })
  }
  const runPair = (pi) => {
    stopAll()
    const p = pairs[pi]
    const seq = []
    for (let r = 0; r < (ear.pair_rounds ?? 2); r++) seq.push({ text: p.a.w, side: 'pa' }, { text: p.b.w, side: 'pb' })
    setPairRun(pi)
    stopRef.current = speakSequence(seq, {
      rate: ear.pair_rate ?? rate, gapMs: ear.pair_gap_ms ?? 700, ve,
      onItem: (i, it) => setCur({ kind: it.side, i: pi }),
      onEnd: () => { setPairRun(null); setCur(null); stopRef.current = null },
    })
  }
  const nowWord = auto && cur?.kind === 'w' ? sounds[cur.i] : null
  const isCur = (kind, i) => cur?.kind === kind && cur?.i === i

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {/* Tốc độ đọc */}
      <div className="flex gap-1.5">
        {speeds.map((s) => (
          <button key={s} type="button" onClick={() => setRate(s)} aria-pressed={s === rate}
            className={`min-h-12 flex-1 rounded-xl text-base font-bold active:scale-95 ${s === rate ? 'bg-amber-400 text-slate-900' : 'bg-white text-slate-700 ring-1 ring-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-600'}`}>
            {config.audio?.speed_labels?.[String(s)] ?? `${s}x`}
          </button>
        ))}
      </div>

      {cfg.enabled !== false && !!sounds.length && (
        <section className="space-y-3">
          <div>
            <h2 className="text-xl font-black leading-tight">{cfg.title}</h2>
            {cfg.hint && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{cfg.hint}</p>}
          </div>
          <button type="button" onClick={auto ? stopAll : runAuto}
            className={`min-h-14 w-full rounded-2xl text-lg font-black text-white shadow active:scale-[0.99] ${auto ? 'bg-rose-600' : 'bg-sky-600'}`}>
            {auto ? labels.auto_stop : labels.auto_play}
          </button>
          {nowWord && (
            <div key={cur.i} className="decoder-flash sticky top-2 z-[5] rounded-2xl border-2 border-amber-400 bg-white p-3 text-center shadow-lg dark:bg-slate-900">
              <p className="text-xs font-bold uppercase text-slate-500">{labels.now_playing} {cur.i + 1}/{sounds.length}</p>
              <p className="break-words text-3xl font-black text-[#1d3b6e] dark:text-blue-300">{nowWord.w}</p>
              <p className="break-words text-4xl font-black uppercase leading-tight text-amber-600 dark:text-amber-300">{nowWord.say}</p>
              <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300">= {nowWord.vi}</p>
            </div>
          )}
          <ul className="grid grid-cols-2 gap-2">
            {sounds.map((e, i) => (
              <li key={e.w} ref={(el) => { cardRefs.current[i] = el }}>
                <button type="button" onClick={() => one(e.w, { kind: 'w', i })}
                  className={`flex min-h-24 w-full flex-col items-start justify-center rounded-2xl border-2 bg-white p-2.5 text-left shadow-sm active:scale-[0.98] dark:bg-slate-800 ${isCur('w', i) ? 'ear-now border-amber-400' : 'border-slate-200 dark:border-slate-700'}`}>
                  <span className="text-lg font-black leading-tight text-[#1d3b6e] dark:text-blue-300">{isCur('w', i) ? '🔊 ' : ''}{e.w}</span>
                  <span className="text-xl font-black leading-tight text-amber-700 dark:text-amber-300">{e.say}</span>
                  <span className="text-sm leading-snug text-slate-600 dark:text-slate-300">{e.vi}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!!pairs.length && (
        <section className="space-y-3">
          <div>
            <h2 className="text-xl font-black leading-tight">🎧 {pairs.length} {labels.pairs_title ?? 'Cặp Từ Dễ Nghe Nhầm'}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{labels.pairs_hint}</p>
          </div>
          <ul className="grid gap-2 lg:grid-cols-2">
            {pairs.map((p, pi) => (
              <li key={p.a.w + p.b.w} className={`space-y-2 rounded-2xl border-2 bg-white p-2.5 shadow-sm dark:bg-slate-800 ${pairRun === pi ? 'border-amber-400' : 'border-slate-200 dark:border-slate-700'}`}>
                <div className="grid grid-cols-2 gap-2">
                  {[['pa', p.a], ['pb', p.b]].map(([side, e]) => (
                    <button key={side} type="button" onClick={() => one(e.w, { kind: side, i: pi })}
                      className={`flex min-h-20 flex-col items-center justify-center rounded-xl p-2 text-center active:scale-95 ${isCur(side, pi) ? 'ear-now bg-amber-100 dark:bg-amber-900/40' : 'bg-slate-50 dark:bg-slate-900'}`}>
                      <span className="text-xl font-black text-[#1d3b6e] dark:text-blue-300">{e.w}</span>
                      <span className="text-lg font-black text-amber-700 dark:text-amber-300">[{e.say}]</span>
                      <span className="text-sm text-slate-600 dark:text-slate-300">{e.vi}</span>
                    </button>
                  ))}
                </div>
                {p.tip && <p className="text-sm leading-snug">👂 {p.tip}</p>}
                <button type="button" onClick={() => (pairRun === pi ? stopAll() : runPair(pi))}
                  className={`min-h-12 w-full rounded-xl text-base font-bold text-white active:scale-95 ${pairRun === pi ? 'bg-rose-600' : 'bg-[#1d3b6e]'}`}>
                  {pairRun === pi ? labels.auto_stop : labels.pair_alternate}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
