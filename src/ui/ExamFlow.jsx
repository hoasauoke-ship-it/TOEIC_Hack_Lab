// 📝 Tab 4: Phòng Thi Thử 200 Câu chuẩn CBT.
// Chấm điểm thật từ số câu đúng (chưa thi bài nào ➔ hiển thị 0 điểm / Chưa có dữ liệu, tuyệt đối không bịa điểm ~510).
import { useMemo, useState } from 'react'
import CbtRoom from './cbt/CbtRoom.jsx'
import { Bar, Card } from './common.jsx'
import { loadLastExam, recordExam, saveLastExam } from '../core/session.js'

export default function ExamFlow({ config, engine, rules, pool, glossary, synonyms, phonetics, vietSound, labels, onExit }) {
  const fa = engine.full_test_assembler
  const mode = config.modes.cbt_exam
  const assembled = useMemo(() => fa?.assembleFullTest(config, pool, fa.settings), [fa, config, pool])
  const [phase, setPhase] = useState('intro')
  const [answers, setAnswers] = useState({})
  const [rows, setRows] = useState([])
  const [round, setRound] = useState(0)
  const [lastExam, setLastExam] = useState(() => loadLastExam())
  const blocks = assembled?.blocks ?? []
  const minutes = mode?.time_limit_minutes?.total ?? 120
  const exitToTab = () => { setPhase('intro'); onExit?.() }

  if (!fa) return <p className="p-6">{labels.no_question}</p>

  if (phase === 'exam' || phase === 'review') {
    return (
      <CbtRoom key={`${phase}-${round}`} mode={phase} blocks={blocks} config={config} engine={engine} labels={labels}
        glossary={glossary} synonyms={synonyms} phonetics={phonetics} vietSound={vietSound}
        title={mode.label} timeLimitSec={phase === 'exam' ? minutes * 60 : null} initialAnswers={phase === 'review' ? answers : {}}
        onExit={() => (phase === 'review' ? setPhase('result') : exitToTab())}
        onSubmit={(ans, msById) => {
          setAnswers(ans)
          const r = recordExam(engine, blocks, ans, msById)
          setRows(r)
          const answeredCount = Object.values(ans).filter((v) => v != null).length
          const scored = fa.scoreTest(config, assembled, ans, fa.settings)
          const real = answeredCount === 0
            ? { listening: 0, reading: 0, total: 0, right: 0, count: scored.count, answered: 0 }
            : { listening: scored.listening ?? 0, reading: scored.reading ?? 0, total: scored.total ?? 0, right: scored.right, count: scored.count, answered: answeredCount }
          saveLastExam(real)
          setLastExam(real)
          setPhase('result')
        }} />
    )
  }

  if (phase === 'result') {
    return (
      <ExamResult {...{ config, engine, rules, labels, assembled, answers, rows }}
        onReview={() => setPhase('review')}
        onAgain={() => { setAnswers({}); setRound((r) => r + 1); setPhase('intro') }}
        onExit={exitToTab} />
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {/* Thẻ điểm thật: chưa thi ➔ 0 điểm / Chưa có dữ liệu */}
      <Card title={lastExam ? labels.exam_last_score : labels.exam_no_data}>
        {lastExam ? (
          <>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-sky-50 p-2.5 dark:bg-sky-900/30">
                <p className="text-xs font-bold uppercase text-slate-500">{labels.score_listening}</p>
                <p className="text-2xl font-black tabular-nums">{lastExam.listening}</p>
              </div>
              <div className="rounded-xl bg-violet-50 p-2.5 dark:bg-violet-900/30">
                <p className="text-xs font-bold uppercase text-slate-500">{labels.score_reading}</p>
                <p className="text-2xl font-black tabular-nums">{lastExam.reading}</p>
              </div>
              <div className="rounded-xl bg-[#13284b] p-2.5 text-white">
                <p className="text-xs font-bold uppercase opacity-80">{labels.score_total}</p>
                <p className="text-3xl font-black tabular-nums">{lastExam.total}</p>
              </div>
            </div>
            <p className="mt-2 text-center text-sm font-semibold text-slate-600 dark:text-slate-300">
              Đúng {lastExam.right}/{lastExam.count} câu (đã khoanh {lastExam.answered ?? lastExam.count} câu)
            </p>
          </>
        ) : (
          <div className="space-y-1 text-center">
            <p className="text-4xl font-black tabular-nums text-slate-400">0 / 990</p>
            <p className="text-sm text-slate-600 dark:text-slate-300">{labels.exam_no_data_hint}</p>
          </div>
        )}
      </Card>

      <button type="button" disabled={!assembled.have} onClick={() => setPhase('exam')}
        className="min-h-16 w-full rounded-2xl bg-[#13284b] px-4 text-lg font-black text-white shadow-md active:scale-[0.99] disabled:opacity-50">
        📝 {labels.start} · {assembled.have} câu · {minutes} phút
      </button>

      {labels.exam_tab_hint && <p className="rounded-xl bg-sky-50 p-3 text-sm dark:bg-sky-900/30">{labels.exam_tab_hint}</p>}

      {!assembled.complete && (
        <div className="rounded-xl border-l-4 border-amber-500 bg-amber-50 p-3 text-sm dark:bg-amber-900/30">
          <p className="font-semibold">{labels.shortfall_title}: {assembled.have}/{assembled.total}</p>
          <p>{labels.shortfall_note}</p>
        </div>
      )}

      <Card>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-slate-500"><th className="py-1">Phần</th><th>Cần</th><th>Có</th><th>Trạng thái</th></tr></thead>
          <tbody>
            {assembled.report.map((r) => (
              <tr key={r.part} className="border-t border-slate-200 dark:border-slate-700">
                <td className="py-1.5 font-medium">P{r.part} · {r.name}</td><td>{r.need}</td><td>{r.have}</td>
                <td className={r.missing ? 'font-semibold text-rose-600' : 'font-bold text-emerald-600'}>{r.missing ? `−${r.missing}` : '✓ Đủ'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  )
}

function ExamResult({ config, engine, rules, labels, assembled, answers, rows, onReview, onAgain, onExit }) {
  const fa = engine.full_test_assembler
  const tp = engine.trap_profiler
  const answeredCount = Object.values(answers).filter((v) => v != null).length
  const raw = useMemo(() => fa.scoreTest(config, assembled, answers, fa.settings), [fa, config, assembled, answers])
  const showListening = answeredCount === 0 ? 0 : (raw.listening ?? 0)
  const showReading = answeredCount === 0 ? 0 : (raw.reading ?? 0)
  const showTotal = answeredCount === 0 ? 0 : (raw.total ?? 0)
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
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black">{labels.result_title}</h2>
        <button type="button" onClick={onExit} className="min-h-12 px-2 font-bold text-blue-600">⬅ {labels.home}</button>
      </div>

      <Card title={labels.result_raw}>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-sky-50 p-2.5 dark:bg-sky-900/30">
            <p className="text-xs font-bold uppercase text-slate-500">{labels.score_listening}</p>
            <p className="text-2xl font-black tabular-nums">{showListening}</p>
          </div>
          <div className="rounded-xl bg-violet-50 p-2.5 dark:bg-violet-900/30">
            <p className="text-xs font-bold uppercase text-slate-500">{labels.score_reading}</p>
            <p className="text-2xl font-black tabular-nums">{showReading}</p>
          </div>
          <div className="rounded-xl bg-[#13284b] p-2.5 text-white">
            <p className="text-xs font-bold uppercase opacity-80">{labels.score_total}</p>
            <p className="text-3xl font-black tabular-nums">{showTotal}</p>
          </div>
        </div>
        <p className="mt-2 text-center text-sm font-bold">
          {answeredCount === 0 ? labels.exam_no_data : `Đúng ${raw.right}/${raw.count} câu (đã khoanh ${answeredCount} câu)`}
        </p>
        <p className="mt-1 text-center text-xs text-slate-500">{labels.score_note}</p>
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
          ) : <p className="text-sm text-emerald-600">✓ Chưa sập bẫy nào</p>}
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
      </Card>

      <div className="grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={onReview} className="min-h-14 rounded-2xl bg-amber-400 font-black text-slate-900 active:scale-95">{labels.result_review}</button>
        <button type="button" onClick={onAgain} className="min-h-14 rounded-2xl border-2 border-[#13284b] font-black text-[#13284b] active:scale-95 dark:border-blue-300 dark:text-blue-300">↻ {labels.result_again}</button>
      </div>
    </div>
  )
}
