// Luyện Phản Xạ X-Ray: chọn kiểu buổi luyện ➔ vào phòng thi CBT chế độ practice.
// Kiểu: auto (FSRS tới hạn + MIRT vừa sức) · part · dim (kỹ năng MIRT) · speed (làn tốc độ) · trap (kháng thể bẫy) · rule (1 mã mẹo).
import { useMemo, useState } from 'react'
import CbtRoom from './cbt/CbtRoom.jsx'
import { Card } from './common.jsx'
import { blocksFor, takeQuestions } from '../core/session.js'
import { loadAttempts } from '../core/progressStore.js'
import { useReflexMode } from '../core/reflexMode.js'

const shuffle = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1])

export function buildPractice(engine, config, pool, req, drillPool = pool) {
  const size = config.modes.xray_practice?.session_size ?? 12
  const fs = engine.fsrs_reflex_scheduler
  const mi = engine.mirt_adaptive_engine
  const tp = engine.trap_profiler
  const byId = new Map(pool.questions.map((q) => [q.id, q]))
  const est = mi ? mi.estimate(mi.settings, loadAttempts()) : null
  const boundary = (list, opts = {}) => (mi ? mi.rankByBoundary(mi.settings, est, list, opts).map((r) => r.q) : shuffle(list))
  let ordered = []
  switch (req?.kind) {
    case 'part': ordered = boundary(pool.questions.filter((q) => Number(q.part) === req.part)); break
    case 'dim': ordered = boundary(pool.questions, { dim: req.dim }); break
    case 'rule': {
      // V4.0: 1 mã chỉ có vài câu gốc ➔ lấy thêm biến thể (questionMutator) cho đủ buổi luyện.
      const qm = engine.question_mutator
      if (!qm) { ordered = shuffle(pool.questions.filter((q) => q.rule_code === req.code)); break }
      return blocksFor(drillPool, takeQuestions(drillPool, qm.ruleQueue(qm.settings, drillPool, req.code, { size }), size))
    }
    case 'speed': ordered = (fs ? fs.speedLaneIds(fs.settings) : []).map((id) => byId.get(id)).filter(Boolean); break
    case 'trap': ordered = tp ? tp.antibodyQuestions(tp.settings, pool, req.type) : []; break
    default: {
      const due = (fs ? fs.dueIds(fs.settings) : []).map((id) => byId.get(id)).filter(Boolean)
      const dueTake = due.slice(0, Math.ceil(size / 2))
      ordered = [...dueTake, ...boundary(pool.questions, { exclude: new Set(dueTake.map((q) => q.id)) })]
    }
  }
  return blocksFor(pool, takeQuestions(pool, ordered, size))
}

export default function PracticeHub({ config, engine, pool, drillPool, glossary, synonyms, phonetics, vietSound, labels, request, onExit }) {
  const [req, setReq] = useState(request ?? null)
  const [summary, setSummary] = useState(null)
  const [round, setRound] = useState(0)
  const [reflex] = useReflexMode(config)
  const blocks = useMemo(() => (req ? buildPractice(engine, config, pool, req, drillPool) : null), [req, round, engine, config, pool, drillPool]) // eslint-disable-line react-hooks/exhaustive-deps
  const tp = engine.trap_profiler
  const mi = engine.mirt_adaptive_engine

  if (req && blocks?.length && !summary) {
    const name = { trap: tp?.settings?.labels?.[req.type], rule: req.code, part: `Part ${req.part}` }[req.kind] ?? labels.practice_title
    return (
      <CbtRoom key={`${round}-${JSON.stringify(req)}`} mode="practice" blocks={blocks} config={config} engine={engine} labels={labels} glossary={glossary} synonyms={synonyms} phonetics={phonetics} vietSound={vietSound}
        title={`${labels.practice_title} · ${name}`} onExit={() => (request && req === request ? onExit() : setReq(null))}
        onFinish={(results) => setSummary(Object.values(results))} />
    )
  }

  const count = (v) => summary?.filter((r) => r.verdict === v).length ?? 0
  const okCount = summary?.filter((r) => r.correct).length ?? 0
  const badCount = summary?.filter((r) => !r.correct).length ?? 0
  return (
    <div className="mx-auto max-w-3xl space-y-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-extrabold">⚡ {labels.practice_title}</h2>
        <button type="button" onClick={onExit} className="min-h-12 px-2 text-blue-600">⬅ {labels.home}</button>
      </div>

      {summary && (
        <Card title={labels.practice_done}>
          {reflex ? (
            <div className="grid grid-cols-3 gap-2 text-center">
              <div><p className="text-3xl font-black text-emerald-600">{count('lightning')}</p><p className="text-xs">{labels.verdict_lightning}</p></div>
              <div><p className="text-3xl font-black text-amber-600">{count('slow')}</p><p className="text-xs">{labels.verdict_slow.split('➔')[0]}</p></div>
              <div><p className="text-3xl font-black text-rose-600">{count('trap')}</p><p className="text-xs">{labels.verdict_trap}</p></div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 text-center">
              <div><p className="text-3xl font-black text-emerald-600">{okCount}</p><p className="text-xs">{labels.right}</p></div>
              <div><p className="text-3xl font-black text-rose-600">{badCount}</p><p className="text-xs">{labels.verdict_trap}</p></div>
            </div>
          )}
          <button type="button" onClick={() => { setSummary(null); setRound((r) => r + 1) }} className="mt-3 min-h-12 w-full rounded-xl bg-[#13284b] font-semibold text-white">↻ {labels.start}</button>
        </Card>
      )}

      {req && !blocks?.length && <p className="rounded-xl bg-amber-50 p-3 text-sm dark:bg-amber-900/30">{labels.practice_empty}</p>}

      <button type="button" onClick={() => { setSummary(null); setReq({ kind: 'auto' }); setRound((r) => r + 1) }}
        className="min-h-14 w-full rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 text-left font-bold text-slate-900 shadow-md active:scale-[0.99]">{labels.practice_auto}</button>

      <Card title={labels.practice_by_part}>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {config.parts.map((p) => (
            <button key={p.part} type="button" disabled={!pool.questions.some((q) => Number(q.part) === p.part)}
              onClick={() => { setSummary(null); setReq({ kind: 'part', part: p.part }); setRound((r) => r + 1) }}
              className="min-h-14 rounded-xl border-2 border-slate-300 font-bold active:scale-95 disabled:opacity-40 dark:border-slate-600">P{p.part}</button>
          ))}
        </div>
      </Card>

      {mi && (
        <Card title={labels.practice_by_skill}>
          <div className="grid gap-2 sm:grid-cols-2">
            {(mi.settings.dimensions ?? []).map((d) => (
              <button key={d.key} type="button" onClick={() => { setSummary(null); setReq({ kind: 'dim', dim: d.key }); setRound((r) => r + 1) }}
                className="min-h-12 rounded-xl border-2 border-indigo-300 px-3 text-left text-sm font-semibold active:scale-95 dark:border-indigo-600">{d.label}</button>
            ))}
          </div>
        </Card>
      )}

      {tp && (
        <Card title={labels.dash_trap_button}>
          <div className="grid gap-2 sm:grid-cols-2">
            {tp.TRAP_TYPES.map((t) => (
              <button key={t} type="button" onClick={() => { setSummary(null); setReq({ kind: 'trap', type: t }); setRound((r) => r + 1) }}
                className="min-h-12 rounded-xl border-2 border-rose-300 px-3 text-left text-sm font-semibold active:scale-95 dark:border-rose-700">💉 {tp.settings.labels[t]}</button>
            ))}
          </div>
        </Card>
      )}

      <button type="button" onClick={() => { setSummary(null); setReq({ kind: 'speed' }); setRound((r) => r + 1) }}
        className="min-h-12 w-full rounded-xl border-2 border-amber-400 px-3 text-left text-sm font-semibold">{labels.practice_speed_lane}</button>
    </div>
  )
}
