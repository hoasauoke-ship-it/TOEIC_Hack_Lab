// Chế độ "Thi Full Đề 200 Câu": ghép đề theo ma trận ➔ làm Câu 1 ➔ 200 ➔ nộp ➔ điểm thang 990 + Top mã mẹo mất điểm.
import { useEffect, useMemo, useState } from 'react'
import { QuestionCard, Passage, Explain, Listen, Picture, hideOptionText } from './QuestionCard.jsx'
import { ScreenFrame, SplitView } from './Layout.jsx'

const fmt = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

export default function FullTestMode({ config, engine, plugins, rules, pool, labels, onExit }) {
  const fa = engine.full_test_assembler
  const mode = config.modes.full_test
  const assembled = useMemo(() => fa?.assembleFullTest(config, pool, fa.settings), [fa, config, pool])
  const [phase, setPhase] = useState('report') // report ➔ exam ➔ result
  const [answers, setAnswers] = useState({})
  const [page, setPage] = useState(0)
  const [left, setLeft] = useState((mode.time_limit_minutes?.total ?? 120) * 60)
  const [xray, setXray] = useState(false)

  const ruleName = useMemo(() => {
    const m = new Map()
    for (const r of rules.list) m.set(r.rule_code, r.name)
    return m
  }, [rules])

  useEffect(() => {
    if (phase !== 'exam') return
    const t = setInterval(() => setLeft((s) => {
      if (s <= 1) { clearInterval(t); setPhase('result'); return 0 }
      return s - 1
    }), 1000)
    return () => clearInterval(t)
  }, [phase])

  const result = useMemo(() => (phase === 'result' && fa ? fa.scoreTest(config, assembled, answers, fa.settings) : null),
    [phase, fa, config, assembled, answers])

  if (!fa) return <p>{labels.no_question}</p>
  const header = (
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-xl font-bold">{mode.label}</h2>
      <button type="button" onClick={onExit} className="text-sm text-blue-600">⬅ {labels.home}</button>
    </div>
  )

  if (phase === 'report') {
    return (
      <section className="space-y-4 py-4">
        {header}
        <p className="text-sm text-slate-600 dark:text-slate-400">{mode.description}</p>
        {!assembled.complete && (
          <div className="rounded-xl border-l-4 border-amber-500 bg-amber-50 p-3 text-sm dark:bg-amber-900/30">
            <p className="font-semibold">{labels.shortfall_title}: có {assembled.have}/{assembled.total} câu</p>
            <p>{labels.shortfall_note}</p>
          </div>
        )}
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
        <button type="button" disabled={!assembled.have} onClick={() => { setPhase('exam'); setPage(0) }}
          className="w-full rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white active:scale-95 disabled:opacity-50">
          {labels.start} ({assembled.have} câu · {mode.time_limit_minutes?.total ?? 120} phút)
        </button>
      </section>
    )
  }

  if (phase === 'exam') {
    const block = assembled.blocks[page]
    const done = Object.keys(answers).length
    const hasText = !!(block.group?.passage || block.group?.passages?.length || block.group?.image_url)
    const listen = <Listen question={block.questions[0]} group={block.group} config={config} plugins={plugins} labels={labels} />
    const top = hasText ? (
      <>
        <p className="text-xs font-semibold text-slate-500">Part {block.part} · Câu {block.questions[0].number}{block.questions.length > 1 ? `–${block.questions.at(-1).number}` : ''}</p>
        <Picture src={block.group?.image_url} />
        {listen}
        <Passage group={block.group} xrayOn={xray} keywords={block.questions.flatMap((q) => q.xray_keywords ?? [])} engine={engine} />
      </>
    ) : null
    const bottom = (
      <>
        {!hasText && (
          <>
            <p className="text-xs font-semibold text-slate-500">Part {block.part}</p>
            {/* Câu lẻ (Part 1): tranh nằm trên nút nghe. */}
            {block.questions.map((q) => <Picture key={q.id} src={q.image_url} alt={labels.picture_alt} />)}
            {listen}
          </>
        )}
        {block.questions.map((q) => (
          <div key={q.id} className="space-y-2">
            {hasText && <Picture src={q.image_url} />}
            {/* Trong giờ thi: Part 1 giấu chữ đáp án, chỉ mở ở phần Xem lại sau khi nộp / hết giờ. */}
            <QuestionCard question={q} number={q.number} xrayOn={xray} engine={engine} picked={answers[q.id]}
              hideText={hideOptionText(q, config, plugins)} hiddenLabel={labels.hidden_option}
              onPick={(k) => setAnswers((a) => ({ ...a, [q.id]: k }))} />
          </div>
        ))}
        <div className="flex gap-2">
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}
            className="min-h-12 flex-1 rounded-xl border border-slate-300 px-3 py-3 disabled:opacity-40 dark:border-slate-600">{labels.prev}</button>
          {page < assembled.blocks.length - 1
            ? <button type="button" onClick={() => setPage(page + 1)} className="min-h-12 flex-1 rounded-xl bg-slate-900 px-3 py-3 font-semibold text-white dark:bg-white dark:text-slate-900">{labels.next}</button>
            : <button type="button" onClick={() => setPhase('result')} className="min-h-12 flex-1 rounded-xl bg-rose-600 px-3 py-3 font-semibold text-white">{labels.submit}</button>}
        </div>
        <details className="rounded-xl border border-slate-200 p-2 dark:border-slate-700">
          <summary className="cursor-pointer text-sm font-semibold">🗂 Bảng câu ({done}/{assembled.have})</summary>
          <div className="mt-2 grid grid-cols-8 gap-1 sm:grid-cols-12">
            {assembled.blocks.map((b, i) => b.questions.map((q) => (
              <button key={q.id} type="button" onClick={() => setPage(i)}
                className={`h-9 rounded text-xs ${i === page ? 'ring-2 ring-blue-600' : ''} ${answers[q.id] ? 'bg-blue-600 text-white' : 'bg-slate-200 dark:bg-slate-700'}`}>
                {q.number}
              </button>
            )))}
          </div>
          <button type="button" onClick={() => setPhase('result')} className="mt-3 w-full rounded-xl border-2 border-rose-600 px-3 py-2 font-semibold text-rose-600">{labels.submit}</button>
        </details>
      </>
    )
    return (
      <ScreenFrame bar={
        <>
          <span className={`font-mono text-base font-bold ${left < 300 ? 'text-rose-600' : ''}`}>⏱ {fmt(left)}</span>
          <span className="flex-1 text-xs text-slate-500">{labels.answered} {done}/{assembled.have}</span>
          <button type="button" onClick={() => setXray((v) => !v)}
            className={`min-h-10 rounded-lg border px-3 text-xs font-semibold ${xray ? 'border-amber-500 bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200' : 'border-slate-300 dark:border-slate-600'}`}>
            {xray ? labels.xray_on : labels.xray_off}
          </button>
        </>
      }>
        <SplitView top={top} bottom={bottom} resetKey={page} />
      </ScreenFrame>
    )
  }

  return (
    <section className="space-y-4 py-4">
      {header}
      <h3 className="text-lg font-bold">{labels.result_title}</h3>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[[labels.score_listening, result.listening, result.sections.listening], [labels.score_reading, result.reading, result.sections.reading]].map(([name, v, s]) => (
          <div key={name} className="rounded-xl bg-slate-100 p-3 dark:bg-slate-800">
            <p className="text-xs text-slate-500">{name}</p>
            <p className="text-2xl font-bold">{v ?? '–'}</p>
            <p className="text-xs">{s.right}/{s.total} đúng</p>
          </div>
        ))}
        <div className="rounded-xl bg-blue-600 p-3 text-white">
          <p className="text-xs opacity-80">{labels.score_total}</p>
          <p className="text-2xl font-bold">{result.total}</p>
          <p className="text-xs">{result.right}/{result.count} đúng</p>
        </div>
      </div>
      <p className="text-xs text-slate-500">{labels.score_note}{!assembled.complete && ` (${assembled.have}/${assembled.total} câu)`}</p>

      <div>
        <h4 className="mb-2 font-semibold">{labels.top_weak}</h4>
        {result.topLost.length ? (
          <ol className="space-y-1 text-sm">
            {result.topLost.map((t, i) => (
              <li key={t.rule_code} className="flex justify-between rounded-lg bg-rose-50 px-3 py-2 dark:bg-rose-900/30">
                <span>{i + 1}. <b>{t.rule_code}</b> {ruleName.get(t.rule_code) ?? ''}</span>
                <span className="font-semibold text-rose-600">−{t.lost} câu</span>
              </li>
            ))}
          </ol>
        ) : <p className="text-sm text-emerald-600">✓ Không mất câu nào!</p>}
      </div>

      <details className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
        <summary className="cursor-pointer font-semibold">{labels.review}</summary>
        <div className="mt-3 space-y-4">
          {result.detail.map((q) => {
            const st = Object.fromEntries(Object.keys(q.options).map((k) =>
              [k, k === q.correct_answer ? 'correct' : k === q.picked ? 'picked-wrong' : 'dim']))
            return (
              <div key={q.id} className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                {Number(q.part) === 1 && <Picture src={q.image_url} alt={labels.picture_alt} />}
                <QuestionCard question={q} number={q.number} xrayOn engine={engine} picked={q.picked} optionState={st} disabled />
                <Explain question={q} showRule={config.modes.rule_drill.show_visual_rule} showTrap={!q.ok} labels={labels} />
              </div>
            )
          })}
        </div>
      </details>
    </section>
  )
}
