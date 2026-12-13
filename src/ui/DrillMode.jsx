// Chế độ "Cày Cụm Mẹo": Weakness Radar ➔ chọn mã mẹo ➔ luyện từng câu có đồng hồ Speed-Gate.
import { useEffect, useMemo, useRef, useState } from 'react'
import { QuestionCard, Passage, Explain, Listen, Picture, hideOptionText } from './QuestionCard.jsx'
import { ScreenFrame, SplitView } from './Layout.jsx'

function MasteryBar({ value }) {
  const color = value >= 80 ? 'bg-emerald-500' : value >= 50 ? 'bg-amber-500' : 'bg-rose-500'
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
      <div className={`h-full ${color} transition-all`} style={{ width: `${value}%` }} />
    </div>
  )
}

export default function DrillMode({ config, engine, plugins, rules, pool, labels, onExit }) {
  const sched = engine.adaptive_scheduler
  const mode = config.modes.rule_drill
  const [history, setHistory] = useState(() => sched?.loadHistory(sched.settings) ?? {})
  const [session, setSession] = useState(null) // { ruleCode, queue, idx }

  const ruleList = useMemo(() => rules.list.map((r) => ({
    ...r, count: pool.questions.filter((q) => q.rule_code === r.rule_code).length,
  })), [rules, pool])

  const radar = useMemo(() => {
    const byCode = new Map(ruleList.map((r) => [r.rule_code, r]))
    const rows = sched ? sched.weaknessRadar(sched.settings, history, ruleList.map((r) => r.rule_code))
      : ruleList.map((r) => ({ rule_code: r.rule_code, mastery: 0, attempts: 0 }))
    return rows.map((row) => ({ ...byCode.get(row.rule_code), ...row }))
  }, [ruleList, history, sched])

  const buildQueue = (ruleCode) => {
    const qs = pool.questions.filter((q) => !ruleCode || q.rule_code === ruleCode)
    const due = plugins.spaced_repetition?.dueIds?.() ?? []
    return sched ? sched.orderQueue(sched.settings, history, qs, { dueIds: due, shuffle: mode.shuffle })
      : qs
  }

  const start = (ruleCode) => setSession({ ruleCode, queue: buildQueue(ruleCode), idx: 0 })

  if (!session) {
    return (
      <section className="space-y-4 py-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{mode.label}</h2>
          <button type="button" onClick={onExit} className="text-sm text-blue-600">⬅ {labels.home}</button>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400">{mode.description}</p>
        <button type="button" onClick={() => start(null)} disabled={!pool.questions.length}
          className="w-full rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white active:scale-95 disabled:opacity-50">
          ⚡ {labels.auto_pick}
        </button>
        <ul className="grid gap-2 sm:grid-cols-2">
          {radar.map((r) => (
            <li key={r.rule_code}>
              <button type="button" disabled={!r.count} onClick={() => start(r.rule_code)}
                className="w-full space-y-1.5 rounded-xl border border-slate-200 p-3 text-left hover:border-blue-400 disabled:opacity-40 dark:border-slate-700">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{r.rule_code} <span className="font-normal">{r.name}</span></span>
                  <span className="shrink-0 text-sm font-bold">{r.mastery}%</span>
                </div>
                <MasteryBar value={r.mastery} />
                {r.visual_rule && <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-300">💡 {r.visual_rule}</p>}
                <p className="text-xs text-slate-500">
                  {r.count} câu · đã làm {r.attempts} lần{r.avgSeconds != null ? ` · TB ${r.avgSeconds.toFixed(1)}s/câu` : ''}
                </p>
              </button>
            </li>
          ))}
        </ul>
        {sched && (
          <button type="button" className="text-xs text-slate-500 underline"
            onClick={() => { sched.resetHistory(sched.settings); setHistory({}) }}>{labels.reset_progress}</button>
        )}
      </section>
    )
  }

  const q = session.queue[session.idx]
  const backBtn = <button type="button" onClick={() => setSession(null)} className="min-h-10 shrink-0 pr-1 text-blue-600">⬅</button>
  const counter = <span className="shrink-0 text-xs text-slate-500">{session.ruleCode ?? '⚡'} · {Math.min(session.idx + 1, session.queue.length)}/{session.queue.length}</span>
  return (
    <>
      {!q ? (
        <ScreenFrame bar={<>{backBtn}<span className="flex-1" />{counter}</>}>
          <div className="space-y-3 py-6 text-center">
            <p>{session.queue.length ? labels.drill_done : labels.no_question}</p>
            {!!session.queue.length && (
              <button type="button" onClick={() => start(session.ruleCode)} className="rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white">{labels.start}</button>
            )}
          </div>
        </ScreenFrame>
      ) : (
        <DrillQuestion key={`${q.id}-${session.idx}`} q={q} config={config} engine={engine} plugins={plugins}
          pool={pool} labels={labels} backBtn={backBtn} counter={counter}
          onDone={(result) => {
            if (sched) setHistory(sched.recordAttempt(sched.settings, q.rule_code, result))
            if (mode.repeat_wrong_questions) plugins.spaced_repetition?.record(q.id, result.correct, plugins.spaced_repetition.settings?.intervals_days)
          }}
          onNext={() => setSession((s) => {
            // Xếp lại phần còn lại theo điểm thành thạo mới nhất.
            const rest = s.queue.slice(s.idx + 1)
            const fresh = sched ? sched.orderQueue(sched.settings, sched.loadHistory(sched.settings), rest, { shuffle: false }) : rest
            return { ...s, queue: [...s.queue.slice(0, s.idx + 1), ...fresh], idx: s.idx + 1 }
          })} />
      )}
    </>
  )
}

function DrillQuestion({ q, config, engine, plugins, pool, labels, onDone, onNext, backBtn, counter }) {
  const rt = engine.reflex_timer
  const xh = engine.xray_highlighter
  const timed = rt?.isActive(rt.settings, 'rule_drill')
  const seconds = timed ? rt.secondsForPart(rt.settings, q.part) : 0
  const [tick, setTick] = useState({ ratio: 1, leftMs: seconds * 1000, warn: false })
  const [picked, setPicked] = useState(null)
  const [result, setResult] = useState(null)
  const [xray, setXray] = useState(xh?.settings.default_on ?? false)
  const timerRef = useRef(null)
  const startRef = useRef(Date.now())

  const finish = (key, reason) => {
    if (result) return
    const ms = timerRef.current ? timerRef.current.stop() : Date.now() - startRef.current
    const state = rt ? rt.trapEliminator(q, key, reason, rt.settings)
      : { verdict: key === q.correct_answer ? 'right' : 'wrong', options: {}, showRule: true, showTrap: true }
    setPicked(key)
    setResult(state)
    onDone({ correct: state.verdict === 'right', ms, limitMs: seconds * 1000 })
  }

  useEffect(() => {
    if (!timed) return
    const t = rt.createReflexTimer({
      seconds, tickMs: rt.settings.tick_ms, warnAt: rt.settings.warn_at_seconds,
      onTick: setTick, onTimeout: () => finish(null, 'timeout'),
    })
    timerRef.current = t
    t.start()
    return () => t.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const group = q.group_id ? pool.groups.get(q.group_id) : null
  const xrayOn = xray || (!!result && xh?.settings.auto_after_answer)
  const verdictText = result && { right: labels.right, wrong: labels.wrong, timeout: labels.timeout }[result.verdict]

  const hasText = !!(group?.passage || group?.passages?.length || group?.image_url)
  // Tranh đứng trên cùng ➔ nút nghe ➔ đáp án. Câu Part 1 chưa có tranh mới dùng chữ mô tả thay tranh.
  // Chữ đáp án Part 1 giấu tới khi chấm (chọn xong hoặc hết giờ), giống phòng thi thật.
  const hideText = !result && hideOptionText(q, config, plugins)
  const media = (
    <>
      <Picture src={q.image_url} alt={labels.picture_alt} />
      <Picture src={group?.image_url} />
      <Listen question={q} group={group} config={config} plugins={plugins} labels={labels} />
      {q.scene_desc && Number(q.part) === 1 && (!q.image_url || result) && (
        <p className="rounded-lg bg-slate-100 p-2 text-sm italic dark:bg-slate-800">🖼 {q.scene_desc}</p>
      )}
    </>
  )
  const top = hasText ? (
    <>
      <p className="text-xs font-semibold text-slate-500">Part {q.part}</p>
      {media}
      <Passage group={group} xrayOn={xrayOn} keywords={q.xray_keywords ?? []} engine={engine} />
    </>
  ) : null
  const bottom = (
    <>
      {!hasText && media}
      <QuestionCard question={q} xrayOn={xrayOn} engine={engine} picked={picked}
        optionState={result?.options} dimOpacity={result?.dimOpacity}
        hideText={hideText} hiddenLabel={labels.hidden_option}
        disabled={!!result} onPick={(k) => finish(k, 'answered')} />
      {result && (
        <>
          <p className={`text-lg font-bold ${result.verdict === 'right' ? 'text-emerald-600' : 'text-rose-600'}`}>{verdictText}</p>
          <Explain question={q} showRule={result.showRule} showTrap={result.showTrap} labels={labels} />
          <button type="button" onClick={onNext} className="min-h-12 w-full rounded-xl bg-slate-900 px-4 py-3 font-semibold text-white active:scale-95 dark:bg-white dark:text-slate-900">
            {labels.next}
          </button>
        </>
      )}
    </>
  )

  return (
    <ScreenFrame bar={
      <>
        {backBtn}
        <div className="min-w-0 flex-1">
          {timed ? (
            <>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div className={`h-full ${tick.warn ? 'bg-rose-500' : 'bg-blue-600'}`}
                  style={{ width: `${(result ? 0 : tick.ratio) * 100}%`, transition: 'width 100ms linear' }} />
              </div>
              <p className={`mt-0.5 flex justify-between text-xs ${tick.warn ? 'font-bold text-rose-600' : 'text-slate-500'}`}>
                <span>⏱ {(tick.leftMs / 1000).toFixed(1)}s / {seconds}s</span>{counter}
              </p>
            </>
          ) : counter}
        </div>
        {xh && (
          <button type="button" onClick={() => setXray((v) => !v)}
            className={`min-h-10 shrink-0 rounded-lg border px-2.5 text-xs font-semibold ${xray ? 'border-amber-500 bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200' : 'border-slate-300 dark:border-slate-600'}`}>
            {xray ? labels.xray_on : labels.xray_off}
          </button>
        )}
      </>
    }>
      <SplitView top={top} bottom={bottom} resetKey={q.id} />
    </ScreenFrame>
  )
}
