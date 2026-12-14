// ⚡ Lộ Trình Nước Rút Trước Ngày Thi (emergencyTriage): nhập ngày thi ➔ nhiệm vụ từng ngày + 4 nhóm dễ ăn điểm.
// Mọi nút đều mở thẳng Cày Liên Tục (EndlessDrill) với đúng các mã mẹo của nhiệm vụ đó.
import { useMemo, useState } from 'react'
import { Bar, Card, fill } from './common.jsx'

export default function TriagePlan({ engine, rules, labels, attempts, onDrill, onExit }) {
  const et = engine.emergency_triage
  const [examDate, setExamDate] = useState(() => et?.loadExamDate(et.settings) ?? '')
  const p = useMemo(() => (et ? et.plan(et.settings, rules, attempts, { examDate }) : null), [et, rules, attempts, examDate])
  if (!p) return null
  const todayTask = et.today(p)
  const nameOf = new Map(rules.list.map((r) => [r.rule_code, r.name]))
  const go = (codes, title) => onDrill({ codes, title })

  return (
    <div className="mx-auto max-w-4xl space-y-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-extrabold">⚡ {labels.triage_title}</h2>
        <button type="button" onClick={onExit} className="min-h-12 px-2 text-blue-600">⬅ {labels.home}</button>
      </div>

      <Card>
        <label className="flex flex-wrap items-center gap-3">
          <span className="font-semibold">📅 {labels.triage_exam_date}</span>
          <input type="date" value={examDate} onChange={(e) => { setExamDate(e.target.value); et.saveExamDate(et.settings, e.target.value) }}
            className="min-h-12 rounded-xl border-2 border-slate-300 bg-white px-3 text-base dark:border-slate-600 dark:bg-slate-800" />
          <span className="rounded-full bg-rose-600 px-3 py-1 text-sm font-bold text-white">{fill(labels.triage_days_left, { n: p.days })}</span>
        </label>
      </Card>

      {todayTask && (
        <Card title={labels.triage_today}>
          <p className="mb-2 text-sm font-semibold">{todayTask.title} · {fill(labels.triage_minutes, { m: todayTask.minutes })}</p>
          <ul className="mb-3 space-y-1 text-sm">
            {todayTask.codes.slice(0, 12).map((c) => <li key={c}><b>{c}</b> {nameOf.get(c)}</li>)}
          </ul>
          <button type="button" onClick={() => go(todayTask.codes, todayTask.title)}
            className="min-h-14 w-full rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 px-4 text-lg font-extrabold text-white shadow-md active:scale-[0.99]">{labels.triage_go_today}</button>
        </Card>
      )}

      <Card title={labels.triage_groups}>
        <div className="grid gap-3 md:grid-cols-2">
          {p.groups.map((g) => (
            <div key={g.key} className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <p className="font-bold">{g.icon} {g.label}</p>
              <ul className="space-y-1">
                {g.codes.slice(0, 5).map((c) => (
                  <li key={c.code} className="grid grid-cols-[3.4rem_1fr_3.2rem] items-center gap-2 text-xs">
                    <span className="font-bold">{c.code}</span>
                    <Bar value={c.acc ?? 0} />
                    <span className="text-right tabular-nums">{c.acc == null ? labels.triage_new : `${c.acc}%`}</span>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => go(g.codes.map((c) => c.code), g.label)}
                className="min-h-12 w-full rounded-xl bg-amber-400 font-semibold text-slate-900 active:scale-95">{labels.triage_go_group}</button>
            </div>
          ))}
        </div>
      </Card>

      <Card title={labels.triage_plan}>
        <ol className="space-y-2">
          {p.plan.map((d) => (
            <li key={d.day}>
              <button type="button" onClick={() => go(d.codes, d.title)}
                className={`min-h-12 w-full rounded-xl border-2 p-3 text-left text-sm active:scale-[0.99] ${d.review ? 'border-rose-400' : 'border-slate-300 dark:border-slate-600'}`}>
                <b>{d.title}</b> · {d.codes.length} mã · {fill(labels.triage_minutes, { m: d.minutes })}
                <span className="block truncate text-xs text-slate-500">{d.codes.join(' · ')}</span>
              </button>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  )
}
