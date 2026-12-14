// 🔥 Cày Liên Tục Không Ngừng Nghỉ: băng chuyền vô hạn (endlessDrillStream) chạy trong phòng thi CBT chế độ practice.
// Khoanh xong ➔ X-Ray + lời giải 3 dòng ➔ tự trượt sau vài giây (hoặc bấm Next). Câu sai quay lại dưới dạng biến thể mới.
// request: { parts?: [1..7], codes?: ['P5-01', ...], silent?: true, title?: '...' }
import { useMemo, useRef, useState } from 'react'
import CbtRoom from './cbt/CbtRoom.jsx'
import { fill } from './common.jsx'
import { loadAttempts } from '../core/progressStore.js'

export default function EndlessDrill({ config, engine, drillPool, labels, glossary, request = {}, onExit }) {
  const es = engine.endless_drill_stream
  const counter = useRef(0)
  const stream = useMemo(() => (es ? es.createStream(es.settings, {
    drillPool, engine, attempts: loadAttempts(), filter: { parts: request.parts, codes: request.codes },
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

  if (!stream || !blocks.length) {
    return (
      <div className="mx-auto max-w-3xl space-y-3 pt-[calc(1rem+env(safe-area-inset-top))]">
        <p className="rounded-xl bg-amber-50 p-3 text-sm dark:bg-amber-900/30">{labels.endless_empty}</p>
        <button type="button" onClick={onExit} className="min-h-12 px-2 text-blue-600">⬅ {labels.home}</button>
      </div>
    )
  }

  const sec = (k, d) => Math.round((config.modes.endless_drill?.[k] ?? d) * 1000)
  return (
    <CbtRoom mode="practice" endless blocks={blocks} config={config} engine={engine} labels={labels} glossary={glossary}
      title={`${labels.endless_title}${request.title ? ' · ' + request.title : ''}`}
      initialSilent={request.silent}
      autoAdvanceMs={sec('auto_advance_seconds', 2.5)} autoAdvanceWrongMs={sec('auto_advance_wrong_seconds', 6)}
      headerExtra={fill(labels.endless_stats, stat)}
      onNeedMore={() => setBlocks((b) => [...b, ...stamp(stream.take(batch))])}
      onAnswer={(q, res) => {
        stream.feedback(q, res.correct)
        setStat((s) => (res.correct ? { ...s, ok: s.ok + 1, streak: s.streak + 1 } : { ...s, bad: s.bad + 1, streak: 0 }))
      }}
      onExit={onExit} />
  )
}
