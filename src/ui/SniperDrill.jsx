// 🎯 Bắn Tỉa Tử Huyệt (Sniper Mode): khoá vào mã mẹo sai nhiều nhất, bắn liên tục biến thể (questionMutator)
// tới khi đúng liền N câu (config.engine.sniper_mode.streak_goal) ➔ ăn mừng ➔ tự chuyển sang mã yếu kế tiếp.
import { useMemo, useRef, useState } from 'react'
import CbtRoom from './cbt/CbtRoom.jsx'
import { fill } from './common.jsx'
import { loadAttempts } from '../core/progressStore.js'

export default function SniperDrill({ config, engine, drillPool, rules, labels, glossary, synonyms, phonetics, vietSound, onExit }) {
  const sm = engine.sniper_mode
  const es = engine.endless_drill_stream
  const goal = sm?.settings?.streak_goal ?? 5
  const codes = useMemo(() => (rules?.parts ?? []).flatMap((p) => p.rules.map((r) => r.rule_code))
    .filter((c) => drillPool.questions.some((q) => q.rule_code === c)), [rules, drillPool])
  const nameOf = useMemo(() => new Map((rules?.parts ?? []).flatMap((p) => p.rules.map((r) => [r.rule_code, r.name]))), [rules])
  const cleared = useRef([])
  const pickTarget = () => (sm ? sm.rankTargets(sm.settings, { attempts: loadAttempts(), codes, skip: cleared.current })[0] : codes[0])
  const [target, setTarget] = useState(pickTarget)
  const [streak, setStreak] = useState(0)
  const [win, setWin] = useState(null)
  const counter = useRef(0)
  const makeStream = (code) => (es && code ? es.createStream(es.settings, { drillPool, engine, attempts: loadAttempts(), filter: { codes: [code] } }) : null)
  const stream = useRef(makeStream(target))
  const stamp = (blocks) => blocks.map((b) => ({
    ...b,
    questions: b.questions.map((q) => {
      counter.current++
      return { ...q, id: `${q.id}@${counter.current}`, base_id: q.base_id ?? q.id, number: counter.current }
    }),
  }))
  const [blocks, setBlocks] = useState(() => (stream.current ? stamp(stream.current.take(2)) : []))

  if (!sm || !stream.current || !blocks.length) {
    return (
      <div className="mx-auto max-w-3xl space-y-3 pt-[calc(1rem+env(safe-area-inset-top))]">
        <p className="rounded-xl bg-amber-50 p-3 text-sm dark:bg-amber-900/30">{labels.endless_empty}</p>
        <button type="button" onClick={onExit} className="min-h-12 px-2 text-blue-600">⬅ {labels.home}</button>
      </div>
    )
  }

  const onAnswer = (q, res, at) => {
    stream.current.feedback(q, res.correct)
    if (!res.correct) { setStreak(0); return }
    const n = streak + 1
    if (n < goal) { setStreak(n); return }
    // Hạ gục tử huyệt ➔ đổi mục tiêu, cắt bỏ các câu đệm sẵn của mã cũ để câu kế tiếp là mã yếu mới ngay lập tức.
    cleared.current = [...cleared.current, q.rule_code]
    const next = pickTarget()
    setWin({ code: q.rule_code, next })
    setStreak(0)
    if (next) {
      setTarget(next)
      const nextStream = makeStream(next)
      stream.current = nextStream
      setBlocks((b) => {
        const keep = b.slice(0, (at ?? b.length - 1) + 1)
        const add = nextStream ? stamp(nextStream.take(2)) : []
        let num = 0
        return [...keep, ...add].map((blk) => ({ ...blk, questions: blk.questions.map((x) => ({ ...x, number: ++num })) }))
      })
    }
  }

  const banner = (
    <div className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold ${win ? 'bg-emerald-500 text-white' : 'bg-rose-600 text-white'}`}>
      <span className="min-w-0 flex-1 truncate">
        {win ? fill(labels.sniper_win, { code: win.code, next: win.next ?? '–' }) : `🎯 ${target} · ${nameOf.get(target) ?? ''}`}
      </span>
      <span className="shrink-0 tabular-nums">{'●'.repeat(streak)}{'○'.repeat(Math.max(0, goal - streak))}</span>
      {win && <button type="button" onClick={() => setWin(null)} className="min-h-8 shrink-0 rounded bg-white/25 px-2">OK</button>}
    </div>
  )

  return (
    <CbtRoom mode="practice" endless blocks={blocks} config={config} engine={engine} labels={labels} glossary={glossary} synonyms={synonyms} phonetics={phonetics} vietSound={vietSound}
      title={labels.sniper_title} banner={banner} headerExtra={fill(labels.sniper_stats, { n: streak, goal })}
      onNeedMore={() => setBlocks((b) => [...b, ...stamp(stream.current.take(2))])}
      onAnswer={onAnswer} onExit={onExit} />
  )
}
