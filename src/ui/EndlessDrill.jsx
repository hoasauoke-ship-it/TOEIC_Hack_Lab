// 🔥 Tab 1: Luyện Mẹo 7 Part – chọn nhanh 1 chạm: Tổng hợp (Dễ → Khó) hoặc P1 | P2 | P3 | P4 | P5 | P6 | P7.
// Bấm chọn Part nào ➔ câu hỏi chuyển ngay tại chỗ, không cần thoát ra menu.
// Chống nản: sai 2 câu liền ➔ chen ngay 1 câu Part 5 siêu dễ có sẵn gợi ý nấc 1.
import { useEffect, useMemo, useRef, useState } from 'react'
import CbtRoom from './cbt/CbtRoom.jsx'
import { fill } from './common.jsx'
import { loadAttempts } from '../core/progressStore.js'

const PARTS = [1, 2, 3, 4, 5, 6, 7]

export default function EndlessDrill({ config, engine, drillPool, labels, glossary, synonyms, phonetics, vietSound,
  filter = { mode: 'all' }, onSelectFilter }) {
  const es = engine.endless_drill_stream
  // filter: { mode: 'all' } | { mode: 'part', part } | { mode: 'trick', id, title, part, codes }
  const byTrick = filter.mode === 'trick'
  const filterKey = byTrick ? `trick:${filter.id}` : filter.part ? `part:${filter.part}` : 'all'

  return (
    <div className="space-y-3">
      {/* Thanh chọn nhanh 1 chạm: Tổng hợp (Dễ → Khó) + P1 → P7 */}
      <div className="space-y-2 rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
        <button type="button" onClick={() => onSelectFilter({ mode: 'all' })} aria-pressed={filterKey === 'all'}
          className={`min-h-12 w-full rounded-xl px-3 text-base font-black active:scale-[0.99] ${filterKey === 'all' ? 'bg-gradient-to-r from-orange-500 to-rose-600 text-white shadow' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}>
          🔥 {labels.drill_all}
        </button>
        <div className="grid grid-cols-7 gap-1.5">
          {PARTS.map((p) => {
            const on = filter.part === p && !byTrick
            return (
              <button key={p} type="button" onClick={() => onSelectFilter({ mode: 'part', part: p })} aria-pressed={on}
                className={`min-h-12 rounded-xl text-sm font-black active:scale-95 ${on ? 'bg-[#13284b] text-white shadow' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}>
                P{p}
              </button>
            )
          })}
        </div>
        {byTrick && (
          <div className="flex items-center gap-2 rounded-xl bg-amber-100 py-1.5 pl-3 pr-1.5 text-base font-black text-slate-900 dark:bg-amber-900/40 dark:text-amber-100">
            <span className="min-w-0 flex-1 leading-snug">🎯 {labels.drill_rule_tag}: P{filter.part} · {filter.title}</span>
            <button type="button" aria-label={labels.drill_back_all} onClick={() => onSelectFilter({ mode: 'all' })}
              className="size-12 shrink-0 rounded-lg bg-white/80 text-lg font-black text-slate-900 dark:bg-slate-800 dark:text-white">✕</button>
          </div>
        )}
      </div>

      <DrillSession key={filterKey} es={es} config={config} engine={engine} drillPool={drillPool} labels={labels}
        glossary={glossary} synonyms={synonyms} phonetics={phonetics} vietSound={vietSound} filter={filter} />
    </div>
  )
}

function DrillSession({ es, config, engine, drillPool, labels, glossary, synonyms, phonetics, vietSound, filter }) {
  const counter = useRef(0)
  const stream = useMemo(() => {
    if (!es) return null
    const attempts = loadAttempts()
    const codes = filter.codes
    const parts = filter.part && !codes ? [filter.part] : undefined
    return es.createStream(es.settings, {
      drillPool, engine, attempts, filter: { parts, codes },
      stages: !parts?.length && !codes?.length && engine.roi600_priority
        ? engine.roi600_priority.stages(engine.roi600_priority.settings, attempts) : null,
    })
  }, [es, drillPool, engine, filter])

  const stamp = (blocks) => blocks.map((b) => ({
    ...b,
    questions: b.questions.map((q) => {
      counter.current++
      return { ...q, id: `${q.id}@${counter.current}`, base_id: q.base_id ?? q.id, number: counter.current }
    }),
  }))
  const batch = config.modes.endless_drill?.batch ?? 3
  const [blocks, setBlocks] = useState(() => (stream ? stamp(stream.take(batch)) : []))
  const [stat, setStat] = useState({ ok: 0, bad: 0 })
  const af = engine.anti_frustration
  const tracker = useRef(af ? af.createTracker(af.settings) : null)
  const recent = useRef([])
  const [cheer, setCheer] = useState(null)
  useEffect(() => {
    if (!cheer) return undefined
    const t = setTimeout(() => setCheer(null), (af?.settings?.toast_seconds ?? 7) * 1000)
    return () => clearTimeout(t)
  }, [cheer, af])

  if (!stream || !blocks.length) {
    return <p className="rounded-xl bg-amber-50 p-4 text-sm dark:bg-amber-900/30">{labels.endless_empty}</p>
  }

  return (
    <CbtRoom mode="practice" endless embedded blocks={blocks} config={config} engine={engine} labels={labels}
      glossary={glossary} synonyms={synonyms} phonetics={phonetics} vietSound={vietSound}
      headerExtra={fill(labels.endless_stats, stat)}
      onNeedMore={() => setBlocks((b) => [...b, ...stamp(stream.take(batch))])}
      banner={cheer && (
        <button type="button" onClick={() => setCheer(null)}
          className="flex w-full items-start gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-left text-sm font-semibold text-white shadow">
          <span className="shrink-0">{labels.cheer_title}:</span>
          <span className="min-w-0 flex-1">{cheer}</span>
          <span className="shrink-0">✕</span>
        </button>
      )}
      onAnswer={(q, res, at) => {
        stream.feedback(q, res.correct)
        setStat((s) => (res.correct ? { ...s, ok: s.ok + 1 } : { ...s, bad: s.bad + 1 }))
        recent.current = [...recent.current.slice(-30), q.base_id ?? q.id]
        const r = tracker.current?.record(res.correct)
        if (!r?.rescue || filter.codes || filter.part) return
        const easy = af.pickEasy(af.settings, drillPool, { avoid: new Set(recent.current.map((id) => String(id).split('~')[0].split('@')[0])), seed: Date.now() })
        if (!easy.length) return
        const add = stamp(easy.map((x) => ({ part: Number(x.part), group: null, questions: [x] })))
        setBlocks((b) => {
          const list = [...b.slice(0, (at ?? 0) + 1), ...add, ...b.slice((at ?? 0) + 1)]
          let n = 0
          return list.map((blk) => ({ ...blk, questions: blk.questions.map((x) => ({ ...x, number: ++n })) }))
        })
        setCheer(r.message || labels.rescue_auto)
      }} />
  )
}
