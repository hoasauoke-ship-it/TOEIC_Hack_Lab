// ⚡ Tab 2: Sổ Tay 7 Part – lọc 1 chạm P1 → P7, mỗi mẹo tối đa 3 dòng chữ to rõ, chạm vào mẹo nào là luyện ngay mẹo đó.
import { useMemo, useState } from 'react'

const PART_KEY = 'thl_rule_part'

export default function RuleBook({ rules, pool, drillPool, labels, onTrain, onOpenFlash }) {
  const [q, setQ] = useState('')
  const [part, setPartState] = useState(() => { try { return Number(localStorage.getItem(PART_KEY)) || 1 } catch { return 1 } })
  const setPart = (p) => { setPartState(p); try { localStorage.setItem(PART_KEY, String(p)) } catch { /* bỏ qua */ } }
  const count = useMemo(() => {
    const m = new Map()
    for (const x of (drillPool ?? pool).questions) m.set(x.rule_code, (m.get(x.rule_code) ?? 0) + 1)
    return m
  }, [pool, drillPool])
  const needle = q.trim().toLowerCase()
  const match = (r) => !needle || [r.rule_code, r.name, r.visual_rule, r.trap_warning].some((t) => String(t ?? '').toLowerCase().includes(needle))

  return (
    <div className="mx-auto max-w-4xl space-y-3">
      {/* Lọc 1 chạm P1 → P7 */}
      <div className="grid grid-cols-7 gap-1.5">
        {rules.parts.map((p) => (
          <button key={p.part} type="button" onClick={() => { setPart(p.part); setQ('') }} aria-pressed={!needle && part === p.part}
            className={`min-h-12 rounded-xl text-sm font-black active:scale-95 ${!needle && part === p.part ? 'bg-[#13284b] text-white shadow' : 'bg-white text-slate-700 ring-1 ring-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-600'}`}>
            P{p.part}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={labels.rulebook_search}
          className="min-h-12 min-w-0 flex-1 rounded-xl border-2 border-slate-300 bg-white px-3 text-base dark:border-slate-600 dark:bg-slate-800" />
        {onOpenFlash && (
          <button type="button" onClick={onOpenFlash}
            className="min-h-12 shrink-0 rounded-xl bg-amber-400 px-3 text-sm font-black text-slate-900 active:scale-95">
            🃏 Thẻ lật
          </button>
        )}
      </div>

      {rules.parts.map((p) => {
        if (!needle && p.part !== part) return null
        const list = p.rules.filter(match)
        if (!list.length) return null
        return (
          <section key={p.part} className="space-y-2.5">
            <h2 className="text-base font-black text-slate-700 dark:text-slate-200">{p.title} ({p.rules.length} mẹo)</h2>
            <ul className="grid gap-2.5 md:grid-cols-2">
              {list.map((r) => {
                const n = count.get(r.rule_code) ?? 0
                return (
                  <li key={r.rule_code}>
                    <button type="button" disabled={!n} onClick={() => onTrain(r.rule_code)}
                      className="flex w-full flex-col gap-2 rounded-2xl border-2 border-slate-200 bg-white p-3.5 text-left shadow-sm transition active:scale-[0.99] hover:border-amber-400 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800">
                      {/* Dòng 1: Mã + Tên mẹo */}
                      <p className="text-base font-black leading-snug text-slate-900 dark:text-white">
                        <span className="mr-1.5 rounded-md bg-[#13284b] px-1.5 py-0.5 text-xs font-black text-white">{r.rule_code}</span>
                        {r.name}
                      </p>
                      {/* Dòng 2: Khoanh ngay */}
                      <p className="text-base leading-snug text-emerald-800 dark:text-emerald-300">
                        <b>✅ {labels.feedback_tip}: </b>{r.visual_rule}
                      </p>
                      {/* Dòng 3: Gạch bẫy */}
                      {r.trap_warning && (
                        <p className="text-sm leading-snug text-rose-700 dark:text-rose-300">
                          <b>✂ {labels.feedback_trap}: </b>{r.trap_warning}
                        </p>
                      )}
                      <span className="mt-0.5 self-end rounded-lg bg-amber-400 px-3 py-1.5 text-sm font-black text-slate-900">
                        🔥 {labels.rulebook_train}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
