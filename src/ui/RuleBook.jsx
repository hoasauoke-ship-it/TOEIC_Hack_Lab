// Sổ Tay Tra Cứu 100 Mưu Mẹo: tìm nhanh, xem công thức mặt chữ + bẫy, mức thành thạo, bấm 1 chạm để luyện.
import { useMemo, useState } from 'react'
import { Bar, fill } from './common.jsx'

export default function RuleBook({ rules, pool, drillPool, labels, attempts, onTrain, onExit }) {
  const [q, setQ] = useState('')
  const stat = useMemo(() => {
    const m = new Map()
    for (const a of attempts) {
      if (!a.rule_code) continue
      const r = m.get(a.rule_code) ?? { n: 0, ok: 0, fast: 0 }
      r.n++
      if (a.correct) r.ok++
      if (a.verdict === 'lightning') r.fast++
      m.set(a.rule_code, r)
    }
    return m
  }, [attempts])
  const count = useMemo(() => {
    const m = new Map()
    for (const x of (drillPool ?? pool).questions) m.set(x.rule_code, (m.get(x.rule_code) ?? 0) + 1)
    return m
  }, [pool, drillPool])
  const needle = q.trim().toLowerCase()
  const match = (r) => !needle || [r.rule_code, r.name, r.visual_rule, r.trap_warning].some((t) => String(t ?? '').toLowerCase().includes(needle))

  return (
    <div className="mx-auto max-w-4xl space-y-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-extrabold">📒 {labels.rulebook_title}</h2>
        <button type="button" onClick={onExit} className="min-h-12 px-2 text-blue-600">⬅ {labels.home}</button>
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={labels.rulebook_search}
        className="min-h-12 w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-base dark:border-slate-600 dark:bg-slate-800" />
      {rules.parts.map((p) => {
        const list = p.rules.filter(match)
        if (!list.length) return null
        return (
          <details key={p.part} open={!!needle || p.part === 1} className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
            <summary className="min-h-10 cursor-pointer font-bold">{p.title}</summary>
            <ul className="mt-2 grid gap-2 md:grid-cols-2">
              {list.map((r) => {
                const s = stat.get(r.rule_code)
                const acc = s?.n ? Math.round((s.ok / s.n) * 100) : 0
                const n = count.get(r.rule_code) ?? 0
                return (
                  <li key={r.rule_code} className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                    <p className="font-semibold"><span className="mr-1 rounded bg-[#13284b] px-1.5 text-xs text-white">{r.rule_code}</span>{r.name}</p>
                    <p className="rounded-lg bg-emerald-50 p-2 text-sm dark:bg-emerald-900/30">💡 {r.visual_rule}</p>
                    {r.trap_warning && <p className="rounded-lg bg-amber-50 p-2 text-sm dark:bg-amber-900/30">⚠ {r.trap_warning}</p>}
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <div className="flex-1"><Bar value={acc} /></div>
                      <span>{s?.n ? `${acc}% · ${s.n} lần · ⚡${s.fast}` : '—'}</span>
                    </div>
                    <button type="button" disabled={!n} onClick={() => onTrain(r.rule_code)}
                      className="min-h-12 w-full rounded-xl bg-amber-400 font-semibold text-slate-900 active:scale-95 disabled:opacity-40">
                      🔥 {labels.rulebook_train} · {fill(labels.rulebook_count, { n })}
                    </button>
                  </li>
                )
              })}
            </ul>
          </details>
        )
      })}
    </div>
  )
}
