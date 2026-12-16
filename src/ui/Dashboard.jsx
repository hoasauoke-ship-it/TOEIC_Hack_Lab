// Executive Dashboard: dự báo điểm 990 (Bayesian), năng lực 7 Part, 4 kỹ năng MIRT, tử huyệt bẫy (DVP),
// nút thắt cổ chai, và các khu vực chính: Phòng Thi CBT · Luyện Phản Xạ X-Ray · Sổ Tay 100 Mưu Mẹo.
// Bản sửa iPhone: trang chủ chỉ còn 3 khu vực (Thẻ Lật Anh – Việt · Cày Liên Tục · Phòng Thi), thống kê thu vào mục "Xem tiến độ".
// V7.0: mục 🔊 100 Âm Thanh Sống Còn ngay dưới tiêu đề.
// Grandmaster: công tắc ⏱ Chế độ Phản Xạ (mặc định TẮT) + 🎯 Bắn Tỉa Tử Huyệt + 🃏 Thẻ Lật Phản Xạ.
// V4.0: nút lớn đầu trang 🔥 Cày Liên Tục + ⚡ Lộ Trình Nước Rút + 🖼 Luyện Nhìn Tranh (tắt âm).
import { useMemo } from 'react'
import { Bar, Card, fill } from './common.jsx'
import { useReflexMode } from '../core/reflexMode.js'
import SurvivalSounds from './SurvivalSounds.jsx'

const AREA_STYLE = ['from-violet-500 to-fuchsia-600', 'from-orange-500 via-rose-500 to-red-600', 'from-[#13284b] to-[#1d3b6e]']

export default function Dashboard({ config, engine, rules, pool, labels, attempts, onOpen, onSync, syncMsg, extra, sounds100 }) {
  const bp = engine.bayesian_score_predictor
  const mi = engine.mirt_adaptive_engine
  const tp = engine.trap_profiler
  const fs = engine.fsrs_reflex_scheduler

  const pred = useMemo(() => (bp ? bp.predict(bp.settings, config, attempts, engine.full_test_assembler?.settings) : null), [bp, config, attempts, engine])
  const necks = useMemo(() => (bp && pred ? bp.bottlenecks(bp.settings, config, rules, attempts, pred, bp.settings.bottleneck_top ?? 3) : []), [bp, pred, config, rules, attempts])
  const est = useMemo(() => (mi ? mi.estimate(mi.settings, attempts) : null), [mi, attempts])
  const traps = useMemo(() => (tp ? tp.profile(tp.settings, attempts) : null), [tp, attempts])
  const fstats = useMemo(() => (fs ? fs.stats(fs.settings) : null), [fs, attempts]) // eslint-disable-line react-hooks/exhaustive-deps

  const modes = config.modes
  const [reflex, setReflex] = useReflexMode(config)
  const roi = engine.roi600_priority
  const goal = useMemo(() => (roi ? roi.target600(roi.settings, config,
    Object.fromEntries(Object.entries(pred?.parts ?? {}).filter(([, v]) => v?.n).map(([k, v]) => [k, v.mean]))) : null), [roi, config, pred])
  const go = (name, request) => onOpen(name, request ?? (name === 'endless' ? {} : null))

  return (
    <div className="mx-auto max-w-6xl space-y-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{config.app.slogan}</h1>
          <p className="text-sm text-slate-500">{config.app.name} · V{config.app.version} {config.app.edition ?? ''}</p>
        </div>
        <button type="button" onClick={onSync} className="min-h-12 rounded-xl bg-[#13284b] px-4 font-semibold text-white active:scale-95">🔄 {config.ui.sync_button_label}</button>
      </header>
      {syncMsg && <p className="text-sm">{syncMsg}</p>}

      {/* V7.0 🔊 100 Âm Thanh Sống Còn: bảng 3 cột, chạm dòng nào đọc chữ đó (config.home.survival_sounds) */}
      <SurvivalSounds config={config} engine={engine} labels={labels} sounds={sounds100} />

      {/* 🎯 Mục tiêu 600+: còn thiếu bao nhiêu câu đúng ở mỗi Part (roi600_priority) */}
      {goal && (
        <section className="rounded-2xl border-2 border-emerald-500 bg-white p-3 shadow-sm dark:bg-slate-800">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-lg font-black">🎯 {fill(labels.goal_title, { goal: goal.goal })}</h2>
            <span className="text-sm font-bold tabular-nums text-slate-500">{fill(labels.goal_now, { score: pred?.n ? pred.total.mean : '–' })}</span>
          </div>
          <div className="mt-2"><Bar value={pred?.n ? Math.min(100, (pred.total.mean / goal.goal) * 100) : 2} /></div>
          <p className="mt-2 text-sm">{goal.missingTotal ? fill(labels.goal_missing, { n: goal.missingTotal }) : labels.goal_done}</p>
          <div className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-7">
            {goal.parts.map((p) => (
              <div key={p.part} className={`rounded-lg p-1.5 text-center ${p.missing ? 'bg-rose-50 dark:bg-rose-900/30' : 'bg-emerald-50 dark:bg-emerald-900/30'}`}>
                <p className="text-xs font-bold">P{p.part}</p>
                <p className="text-sm font-black tabular-nums">{p.now}/{p.target}</p>
                <p className={`text-[11px] font-semibold ${p.missing ? 'text-rose-600' : 'text-emerald-600'}`}>{p.missing ? `−${p.missing}` : '✓'}</p>
              </div>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">{labels.goal_hint}</p>
        </section>
      )}

      {/* Trang chủ gọn: đúng 3 khu vực theo lộ trình người mất gốc (config.home.areas) */}
      <section className="space-y-3">
        {(config.home?.areas ?? []).map((ar, i) => (
          <div key={ar.key} className={`overflow-hidden rounded-3xl bg-gradient-to-r p-4 text-white shadow-lg ${AREA_STYLE[i % AREA_STYLE.length]}`}>
            <button type="button" onClick={() => go(ar.open, ar.request)} className="block w-full text-left active:scale-[0.99]">
              <p className="text-xl font-black leading-tight sm:text-2xl">{ar.icon} {i + 1}. {ar.label}</p>
              <p className="mt-1 text-sm opacity-90">{ar.description}</p>
            </button>
            {!!ar.links?.length && (
              <div className="mt-3 flex flex-wrap gap-2">
                {ar.links.map((l) => (
                  <button key={l.label} type="button" onClick={() => go(l.open, l.request)}
                    className="min-h-12 rounded-xl bg-white/20 px-3 text-sm font-semibold active:scale-95">{l.label}</button>
                ))}
              </div>
            )}
          </div>
        ))}
      </section>

      {/* Công tắc ⏱ Chế độ Phản Xạ (Ép giờ) – mặc định TẮT để học chậm rãi */}
      {modes.reflex_mode?.enabled !== false && (
        <button type="button" onClick={() => setReflex(!reflex)} aria-pressed={reflex}
          className={`flex min-h-16 w-full items-center gap-3 rounded-2xl border-2 p-3 text-left shadow-sm active:scale-[0.99] ${reflex ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/30' : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800'}`}>
          <span className="text-2xl">⏱</span>
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold">{labels.reflex_title}</span>
            <span className="block text-xs text-slate-500 dark:text-slate-300">{reflex ? labels.reflex_desc_on : labels.reflex_desc_off}</span>
          </span>
          <span className={`relative h-8 w-14 shrink-0 rounded-full transition ${reflex ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-600'}`}>
            <span className={`absolute top-1 size-6 rounded-full bg-white shadow transition-all ${reflex ? 'left-7' : 'left-1'}`} />
          </span>
          <span className={`w-12 shrink-0 text-center text-sm font-black ${reflex ? 'text-amber-600' : 'text-slate-500'}`}>{reflex ? labels.reflex_on : labels.reflex_off}</span>
        </button>
      )}

      <details className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
        <summary className="min-h-10 cursor-pointer font-bold">📊 {labels.dash_more}</summary>
        <div className="mt-3 space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Thẻ dự báo điểm */}
        {pred && (
          <Card title={labels.dash_score_title} className="lg:col-span-1">
            <div className="text-center">
              <p className="text-5xl font-black tabular-nums text-[#13284b] dark:text-blue-300">{pred.total.mean}</p>
              <p className="text-sm font-semibold text-slate-500">{pred.total.lo} – {pred.total.hi} / 990</p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-center">
              {[['Listening', pred.listening, 'bg-sky-50 dark:bg-sky-900/30'], ['Reading', pred.reading, 'bg-violet-50 dark:bg-violet-900/30']].map(([n, s, bg]) => (
                <div key={n} className={`rounded-xl p-2 ${bg}`}>
                  <p className="text-xs font-bold uppercase text-slate-500">{n}</p>
                  <p className="text-2xl font-extrabold tabular-nums">{s.mean}</p>
                  <p className="text-xs text-slate-500">{s.lo} – {s.hi}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {pred.n ? fill(labels.dash_score_hint, { n: pred.n }) + ` · ${labels[`confidence_${pred.confidence}`]}` : labels.dash_score_empty}
            </p>
          </Card>
        )}

        {/* Năng lực 7 Part */}
        {pred && (
          <Card title={labels.dash_parts_title} className="lg:col-span-1">
            <ul className="space-y-2">
              {config.parts.map((p) => {
                const post = pred.parts[p.part]
                const v = Math.round((post?.mean ?? 0) * 100)
                return (
                  <li key={p.part} className="grid grid-cols-[3.2rem_1fr_3rem] items-center gap-2 text-sm">
                    <span className="font-bold">P{p.part}</span>
                    <div><Bar value={v} /><p className="mt-0.5 truncate text-[11px] text-slate-500">{p.name} · {post?.n ?? 0} câu</p></div>
                    <span className="text-right font-bold tabular-nums">{v}%</span>
                  </li>
                )
              })}
            </ul>
          </Card>
        )}

        {/* Tử huyệt bẫy + MIRT */}
        <div className="space-y-4 lg:col-span-1">
          {traps && (
            <Card title={labels.dash_trap_title}>
              {traps.weakest ? (
                <>
                  <p className="text-xl font-extrabold text-rose-600">💥 {tp.settings.labels[traps.weakest.type]}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-300">Sập {traps.weakest.fell}/{traps.weakest.exposed} lần gặp · {tp.settings.tips?.[traps.weakest.type]}</p>
                </>
              ) : <p className="text-sm text-slate-500">{labels.dash_trap_empty}</p>}
              <ul className="mt-2 space-y-1">
                {[...traps.rows].sort((a, b) => b.rate - a.rate).map((r) => (
                  <li key={r.type} className="grid grid-cols-[1fr_5rem] items-center gap-2 text-xs">
                    <span className="truncate">{tp.settings.labels[r.type]} <span className="text-slate-400">({r.fell}/{r.exposed})</span></span>
                    <Bar value={Math.round(r.rate * 100)} color="bg-rose-500" />
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => onOpen('xray_practice', { kind: 'trap', type: traps.weakest?.type ?? [...traps.rows].sort((a, b) => b.rate - a.rate)[0].type })}
                className="mt-3 min-h-12 w-full rounded-xl bg-rose-600 font-bold text-white active:scale-95">{labels.dash_trap_button}</button>
            </Card>
          )}
          {est && (
            <Card title={labels.dash_skills_title}>
              <ul className="space-y-2">
                {Object.entries(est.dims).map(([k, d]) => (
                  <li key={k} className="text-sm">
                    <button type="button" onClick={() => onOpen('xray_practice', { kind: 'dim', dim: k })} className="w-full text-left">
                      <div className="flex justify-between"><span>{d.label}</span><b className="tabular-nums">{d.percent}%</b></div>
                      <Bar value={d.percent} color="bg-indigo-500" />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      {/* Nút thắt cổ chai */}
      {!!necks.length && (
        <Card title={labels.dash_bottleneck_title}>
          <ol className="grid gap-2 md:grid-cols-3">
            {necks.map((n, i) => (
              <li key={n.rule_code}>
                <button type="button" onClick={() => onOpen('xray_practice', { kind: 'rule', code: n.rule_code })}
                  className="min-h-16 w-full rounded-xl border-2 border-amber-400 bg-amber-50 p-3 text-left active:scale-[0.99] dark:bg-amber-900/20">
                  <p className="text-sm font-bold">{i + 1}. {n.rule_code} <span className="font-normal">{n.name}</span></p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">Đúng {n.acc}% · ~{n.perTest} câu/đề ➔ <b className="text-emerald-700 dark:text-emerald-300">+{n.gain} điểm</b></p>
                </button>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {fstats && (
        <Card title={labels.dash_reflex}>
          <div className="grid grid-cols-2 gap-2 text-center text-sm sm:grid-cols-4">
            <Stat n={fstats.due} label={labels.dash_due} cls="text-[#13284b] dark:text-blue-300" onClick={() => onOpen('xray_practice', { kind: 'auto' })} />
            <Stat n={fstats.lightning} label={labels.verdict_lightning} cls="text-emerald-600" />
            <Stat n={fstats.slow} label={labels.verdict_slow.split('➔')[0]} cls="text-amber-600" onClick={() => onOpen('xray_practice', { kind: 'speed' })} />
            <Stat n={fstats.trap} label={labels.verdict_trap} cls="text-rose-600" />
          </div>
        </Card>
      )}

      <p className="text-xs text-slate-500">Bộ đề: {config.test_sets?.length ?? 0} · Kho câu: {pool.questions.length} · Thuật toán: {Object.keys(engine).length}</p>
        </div>
      </details>

      {extra}
    </div>
  )
}

function Stat({ n, label, cls, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag type={onClick ? 'button' : undefined} onClick={onClick} className="min-h-16 rounded-xl bg-slate-50 p-2 dark:bg-slate-900">
      <p className={`text-2xl font-black tabular-nums ${cls}`}>{n}</p>
      <p className="text-[11px] text-slate-500">{label}</p>
    </Tag>
  )
}
