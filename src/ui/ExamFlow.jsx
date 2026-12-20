// Phòng Thi Chuẩn Máy Tính IIG/ETS: ghép đề 200 câu ➔ thi CBT (khoá gợi ý) ➔ Nộp bài ➔ bảng điểm Bayesian 990 + phân tích ➔ Xem lại X-Ray.
import { useMemo, useState } from 'react'
import CbtRoom from './cbt/CbtRoom.jsx'
import { Bar, Card } from './common.jsx'
import { recordExam } from '../core/session.js'

export default function ExamFlow({ config, engine, rules, pool, glossary, synonyms, phonetics, vietSound, labels, onExit, embedded = false }) {
  const fa = engine.full_test_assembler
  const mode = config.modes.cbt_exam
  const assembled = useMemo(() => fa?.assembleFullTest(config, pool, fa.settings), [fa, config, pool])
  const [phase, setPhase] = useState('intro')
  const [answers, setAnswers] = useState({})
  const [rows, setRows] = useState([])
  const [round, setRound] = useState(0)
  const blocks = assembled?.blocks ?? []
  const minutes = mode?.time_limit_minutes?.total ?? 120
  // Nằm trong Tab 📝 trang chủ: thoát phòng thi / bảng điểm ➔ quay về màn giới thiệu của Tab (không rời trang chủ).
  const exit = embedded ? () => { setPhase('intro'); onExit?.() } : onExit

  if (!fa) return <p className="p-6">{labels.no_question}</p>

  if (phase === 'exam' || phase === 'review') {
    return (
      <CbtRoom key={`${phase}-${round}`} mode={phase} blocks={blocks} config={config} engine={engine} labels={labels} glossary={glossary} synonyms={synonyms} phonetics={phonetics} vietSound={vietSound}
        title={mode.label} timeLimitSec={phase === 'exam' ? minutes * 60 : null} initialAnswers={phase === 'review' ? answers : {}}
        onExit={() => (phase === 'review' ? setPhase('result') : exit())}
        onSubmit={(ans, msById, timed) => { setAnswers(ans); setRows(recordExam(engine, blocks, ans, msById, timed)); setPhase('result') }} />
    )
  }

  if (phase === 'result') return <ExamResult {...{ config, engine, rules, labels, assembled, answers, rows }} onReview={() => setPhase('review')} onAgain={() => { setAnswers({}); setRound((r) => r + 1); setPhase('intro') }} onExit={exit} />

  return (
    <div className={`mx-auto max-w-3xl space-y-4 ${embedded ? '' : 'pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]'}`}>
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-extrabold">{mode.icon} {mode.label}</h2>
        {!embedded && <button type="button" onClick={onExit} className="min-h-12 px-2 text-blue-600">⬅ {labels.home}</button>}
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-300">{mode.description}</p>
      {embedded && labels.exam_tab_hint && <p className="rounded-xl bg-sky-50 p-3 text-sm dark:bg-sky-900/30">{labels.exam_tab_hint}</p>}
      {!assembled.complete && (
        <div className="rounded-xl border-l-4 border-amber-500 bg-amber-50 p-3 text-sm dark:bg-amber-900/30">
          <p className="font-semibold">{labels.shortfall_title}: {assembled.have}/{assembled.total}</p>
          <p>{labels.shortfall_note}</p>
        </div>
      )}
      <Card>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-slate-500"><th className="py-1">Part</th><th>Cần</th><th>Có</th><th>Thiếu</th></tr></thead>
          <tbody>
            {assembled.report.map((r) => (
              <tr key={r.part} className="border-t border-slate-200 dark:border-slate-700">
                <td className="py-1.5">P{r.part} · {r.name}</td><td>{r.need}</td><td>{r.have}</td>
                <td className={r.missing ? 'font-semibold text-rose-600' : 'text-emerald-600'}>{r.missing ? `−${r.missing}` : '✓'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <button type="button" disabled={!assembled.have} onClick={() => setPhase('exam')}
        className="min-h-14 w-full rounded-2xl bg-[#13284b] px-4 text-lg font-bold text-white shadow-md active:scale-[0.99] disabled:opacity-50">
        🖥 {labels.start} · {assembled.have} câu · {minutes} phút
      </button>
    </div>
  )
}

function ExamResult({ config, engine, rules, labels, assembled, answers, rows, onReview, onAgain, onExit }) {
  const fa = engine.full_test_assembler
  const bp = engine.bayesian_score_predictor
  const tp = engine.trap_profiler
  const raw = useMemo(() => fa.scoreTest(config, assembled, answers, fa.settings), [fa, config, assembled, answers])
  const pred = useMemo(() => (bp ? bp.predict(bp.settings, config, rows, fa.settings) : null), [bp, config, rows, fa])
  const necks = useMemo(() => (bp && pred ? bp.bottlenecks(bp.settings, config, rules, rows, pred, 3) : []), [bp, pred, config, rules, rows])
  const ruleName = new Map(rules.list.map((r) => [r.rule_code, r.name]))
  const fell = useMemo(() => {
    const m = new Map()
    for (const r of rows) if (r.trap) m.set(r.trap, (m.get(r.trap) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [rows])
  const byPart = config.parts.map((p) => {
    const list = rows.filter((r) => r.part === p.part)
    return { part: p.part, name: p.name, n: list.length, ok: list.filter((r) => r.correct).length }
  }).filter((x) => x.n)

  return (
    <div className="mx-auto max-w-4xl space-y-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-extrabold">{labels.result_title}</h2>
        <button type="button" onClick={onExit} className="min-h-12 px-2 text-blue-600">⬅ {labels.home}</button>
      </div>

      {pred && (
        <Card title={labels.result_bayes}>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[[labels.score_listening ?? 'Nghe', pred.listening], [labels.score_reading ?? 'Đọc', pred.reading]].map(([n, s]) => (
              <div key={n} className="rounded-xl bg-slate-100 p-2 dark:bg-slate-900">
                <p className="text-xs font-bold uppercase text-slate-500">{n}</p>
                <p className="text-2xl font-black tabular-nums">{s.mean}</p>
                <p className="text-xs text-slate-500">{s.lo}–{s.hi}</p>
              </div>
            ))}
            <div className="rounded-xl bg-[#13284b] p-2 text-white">
              <p className="text-xs font-bold uppercase opacity-80">Tổng</p>
              <p className="text-3xl font-black tabular-nums">{pred.total.mean}</p>
              <p className="text-xs opacity-80">{pred.total.lo}–{pred.total.hi}</p>
            </div>
          </div>
        </Card>
      )}

      <Card title={labels.result_raw}>
        <p className="text-sm">{labels.score_listening} <b>{raw.listening ?? '–'}</b> · {labels.score_reading} <b>{raw.reading ?? '–'}</b> · {labels.score_total} <b>{raw.total}</b> · {raw.right}/{raw.count} đúng</p>
        <p className="mt-1 text-xs text-slate-500">{labels.score_note}</p>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title={labels.result_parts}>
          <ul className="space-y-2">
            {byPart.map((p) => (
              <li key={p.part} className="grid grid-cols-[3rem_1fr_4rem] items-center gap-2 text-sm">
                <b>P{p.part}</b><Bar value={Math.round((p.ok / p.n) * 100)} /><span className="text-right tabular-nums">{p.ok}/{p.n}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title={labels.result_traps}>
          {fell.length ? (
            <ul className="space-y-1 text-sm">
              {fell.map(([t, n]) => <li key={t} className="flex justify-between rounded-lg bg-rose-50 px-3 py-2 dark:bg-rose-900/30"><span>💥 {tp?.settings.labels[t] ?? t}</span><b>{n}</b></li>)}
            </ul>
          ) : <p className="text-sm text-emerald-600">✓</p>}
        </Card>
      </div>

      <Card title={labels.top_weak}>
        {raw.topLost.length ? (
          <ol className="space-y-1 text-sm">
            {raw.topLost.map((t, i) => (
              <li key={t.rule_code} className="flex justify-between rounded-lg bg-amber-50 px-3 py-2 dark:bg-amber-900/30">
                <span>{i + 1}. <b>{t.rule_code}</b> {ruleName.get(t.rule_code) ?? ''}</span><span className="font-semibold text-rose-600">−{t.lost}</span>
              </li>
            ))}
          </ol>
        ) : <p className="text-sm text-emerald-600">✓</p>}
        {!!necks.length && <p className="mt-2 text-xs text-slate-500">{labels.dash_bottleneck_title}: {necks.map((n) => `${n.rule_code} (+${n.gain})`).join(' · ')}</p>}
      </Card>

      <div className="grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={onReview} className="min-h-14 rounded-2xl bg-amber-400 font-bold text-slate-900 active:scale-95">{labels.result_review}</button>
        <button type="button" onClick={onAgain} className="min-h-14 rounded-2xl border-2 border-[#13284b] font-bold text-[#13284b] active:scale-95 dark:border-blue-300 dark:text-blue-300">↻ {labels.result_again}</button>
      </div>
    </div>
  )
}
