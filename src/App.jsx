import { useCallback, useEffect, useState } from 'react'
import { getConfig, getRules, getManifest, getTest, syncFromGitHub } from './core/dataLoader.js'
import { loadPlugins } from './plugins/registry.js'
import { loadEngine } from './engine/index.js'
import DrillMode from './ui/DrillMode.jsx'
import FullTestMode from './ui/FullTestMode.jsx'
import { InstallGuide } from './ui/Layout.jsx'

// Gom mọi đề trong manifest ➔ 1 kho câu hỏi. Lời giải dính từ cấm Zero-Grammar ➔ ẩn trường đó.
async function loadPool(config, manifest, plugins, opts) {
  const files = await Promise.all(manifest.tests.map(async (t) => {
    try { return { ...(await getTest(t.file, opts)), type: t.type } } catch { return null }
  }))
  const guard = plugins.zero_grammar_guard
  for (const f of files.filter(Boolean)) {
    for (const q of f.questions ?? []) {
      for (const v of guard?.guardQuestion(q, config) ?? []) {
        console.warn(`[Zero-Grammar] ${q.id}.${v.field} có "${v.word}" ➔ ẩn`)
        q[v.field] = null
      }
    }
  }
  return files.filter(Boolean)
}

export default function App() {
  const [state, setState] = useState(null)
  const [view, setView] = useState('home')
  const [msg, setMsg] = useState('')

  const boot = useCallback(async (loaded) => {
    const { config, rules, manifest } = loaded
    const plugins = loadPlugins(config)
    const engine = loadEngine(config)
    const files = await loadPool(config, manifest, plugins, loaded.opts)
    const pool = engine.full_test_assembler
      ? engine.full_test_assembler.buildPool(files, { preferFull: engine.full_test_assembler.settings.prefer_full_test_files })
      : { questions: files.flatMap((f) => f.questions ?? []), groups: new Map(files.flatMap((f) => (f.groups ?? []).map((g) => [g.group_id, g]))) }
    setState({ config, rules, manifest, plugins, engine, pool })
  }, [])

  useEffect(() => {
    Promise.all([getConfig(), getRules(), getManifest()])
      .then(([config, rules, manifest]) => boot({ config, rules, manifest }))
  }, [boot])

  const sync = async () => {
    setMsg('Đang đồng bộ...')
    try {
      const r = await syncFromGitHub()
      await boot({ ...r, opts: { force: false } })
      setMsg('Đã đồng bộ ' + new Date(r.syncedAt).toLocaleString('vi-VN'))
    } catch (e) {
      setMsg('Lỗi đồng bộ: ' + e.message)
    }
  }

  if (!state) return <p className="p-6 pt-[calc(1.5rem+env(safe-area-inset-top))]">Đang tải...</p>
  const { config, manifest, pool } = state
  const labels = config.labels ?? {}
  const common = { ...state, labels, onExit: () => setView('home') }

  return (
    <main className="mx-auto min-h-dvh max-w-3xl px-3 text-slate-900 sm:px-6 lg:max-w-6xl dark:bg-slate-900 dark:text-slate-100">
      {view === 'rule_drill' && <DrillMode {...common} />}
      {view === 'full_test' && <FullTestMode {...common} />}
      {view === 'home' && (
        <div className="mx-auto max-w-3xl space-y-6 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <header>
            <h1 className="text-2xl sm:text-3xl font-bold">{config.app.slogan}</h1>
            <p className="text-sm text-slate-500">{config.app.name} v{config.app.version}</p>
          </header>

          <section className="grid gap-3 sm:grid-cols-2">
            {Object.entries(config.modes).filter(([, m]) => m.enabled).map(([key, m]) => (
              <button key={key} type="button" onClick={() => setView(key)}
                className="min-h-20 rounded-2xl border-2 border-slate-200 p-4 text-left shadow-sm hover:border-blue-500 active:scale-[0.99] dark:border-slate-700">
                <h2 className="font-semibold">{m.label} ➔</h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">{m.description}</p>
              </button>
            ))}
          </section>

          <section>
            <button type="button" onClick={sync} className="min-h-12 w-full rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white active:scale-95 sm:w-auto">
              🔄 {config.ui.sync_button_label}
            </button>
            {msg && <p className="mt-2 text-sm">{msg}</p>}
          </section>

          <InstallGuide />

          <section className="text-sm text-slate-600 dark:text-slate-400">
            <p>Bộ đề: {manifest.tests.length} · Kho câu: {pool.questions.length} · Thuật toán đang bật: {Object.keys(state.engine).join(', ')}</p>
          </section>
        </div>
      )}
    </main>
  )
}
