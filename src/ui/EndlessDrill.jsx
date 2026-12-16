// 🔥 Cày Liên Tục Không Ngừng Nghỉ: băng chuyền vô hạn (endlessDrillStream) chạy trong phòng thi CBT chế độ practice.
// Khoanh xong ➔ X-Ray + lời giải 3 dòng, màn hình đứng yên tới khi bấm Next ▶ (không tự nhảy). Câu sai quay lại dưới dạng biến thể mới.
// V7.0 Chống Nản (antiFrustrationEngine): sai 2 câu liền ➔ chen ngay 1 câu Part 5 siêu cơ bản (nhìn đuôi chữ),
//       hiện lời động viên ngắn, câu đó tự bật sẵn gợi ý 🆘 nấc 1 (khoanh từ mỏ neo).
// request: { parts?: [1..7], codes?: ['P5-01', ...], silent?: true, title?: '...' }
import { useEffect, useMemo, useRef, useState } from 'react'
import CbtRoom from './cbt/CbtRoom.jsx'
import { fill } from './common.jsx'
import { loadAttempts } from '../core/progressStore.js'

export default function EndlessDrill({ config, engine, drillPool, labels, glossary, synonyms, phonetics, vietSound, request = {}, onExit }) {
  const es = engine.endless_drill_stream
  const counter = useRef(0)
  const stream = useMemo(() => (es ? es.createStream(es.settings, {
    drillPool, engine, attempts: loadAttempts(), filter: { parts: request.parts, codes: request.codes },
    // Không lọc Part / mã ➔ đi theo thứ tự ROI 600+: P5 ➔ P1 ➔ P2 ➔ P6 ➔ P3/4 ➔ P7.
    stages: !request.parts?.length && !request.codes?.length && engine.roi600_priority
      ? engine.roi600_priority.stages(engine.roi600_priority.settings, loadAttempts()) : null,
  }) : null), [es, drillPool, engine, request])

  // Mỗi lần hiện câu = 1 bản riêng (id kèm số thứ tự) ➔ câu lặp lại vẫn khoanh lại được; base_id giữ câu gốc cho FSRS.
  const stamp = (blocks) => blocks.map((b) => ({
    ...b,
    questions: b.questions.map((q) => {
      counter.current++
      return { ...q, id: `${q.id}@${counter.current}`, base_id: q.base_id ?? q.id, number: counter.current }
    }),
  }))
  const batch = config.modes.endless_drill?.batch ?? 3
  const [blocks, setBlocks] = useState(() => (stream ? stamp(stream.take(batch)) : []))
  const [stat, setStat] = useState({ ok: 0, bad: 0, streak: 0 })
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
    return (
      <div className="mx-auto max-w-3xl space-y-3 pt-[calc(1rem+env(safe-area-inset-top))]">
        <p className="rounded-xl bg-amber-50 p-3 text-sm dark:bg-amber-900/30">{labels.endless_empty}</p>
        <button type="button" onClick={onExit} className="min-h-12 px-2 text-blue-600">⬅ {labels.home}</button>
      </div>
    )
  }

  return (
    <CbtRoom mode="practice" endless blocks={blocks} config={config} engine={engine} labels={labels} glossary={glossary} synonyms={synonyms} phonetics={phonetics} vietSound={vietSound}
      title={`${labels.endless_title}${request.title ? ' · ' + request.title : ''}`}
      initialSilent={request.silent}
      headerExtra={fill(labels.endless_stats, stat)}
      onNeedMore={() => setBlocks((b) => [...b, ...stamp(stream.take(batch))])}
      banner={cheer && (
        <button type="button" onClick={() => setCheer(null)}
          className="flex w-full items-start gap-2 bg-emerald-500 px-3 py-2 text-left text-sm font-semibold text-white">
          <span className="shrink-0">{labels.cheer_title}</span>
          <span className="min-w-0 flex-1">{cheer}</span>
          <span className="shrink-0">✕</span>
        </button>
      )}
      onAnswer={(q, res, at) => {
        stream.feedback(q, res.correct)
        setStat((s) => (res.correct ? { ...s, ok: s.ok + 1, streak: s.streak + 1 } : { ...s, bad: s.bad + 1, streak: 0 }))
        recent.current = [...recent.current.slice(-30), q.base_id ?? q.id]
        const r = tracker.current?.record(res.correct)
        if (!r?.rescue) return
        // Cứu nguy: chen câu siêu dễ ngay sau màn hiện tại.
        const easy = af.pickEasy(af.settings, drillPool, { avoid: new Set(recent.current.map((id) => String(id).split('~')[0].split('@')[0])), seed: Date.now() })
        if (!easy.length) return
        const add = stamp(easy.map((x) => ({ part: Number(x.part), group: null, questions: [x] })))
        setBlocks((b) => {
          const list = [...b.slice(0, (at ?? 0) + 1), ...add, ...b.slice((at ?? 0) + 1)]
          let n = 0 // đánh số lại cho liền mạch (chỉ để hiển thị)
          return list.map((blk) => ({ ...blk, questions: blk.questions.map((x) => ({ ...x, number: ++n })) }))
        })
        setCheer(r.message || labels.rescue_auto)
      }}
      onExit={onExit} />
  )
}
