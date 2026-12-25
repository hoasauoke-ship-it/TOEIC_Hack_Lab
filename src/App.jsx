import { useCallback, useEffect, useState } from 'react'
import { getConfig, getRules, getManifest, getTest, getGlossary, getSynonyms, getPhonetics, getSuffixCards, getVietSound, getSounds100, getConfusablePairs, getCheatsheet, syncFromGitHub } from './core/dataLoader.js'
import { loadPlugins } from './plugins/registry.js'
import { loadEngine } from './engine/index.js'
import Dashboard from './ui/Dashboard.jsx'
import EndlessDrill from './ui/EndlessDrill.jsx'
import RuleBook from './ui/RuleBook.jsx'
import ExamFlow from './ui/ExamFlow.jsx'
import FlashCards from './ui/FlashCards.jsx'

const TAB_KEY = 'thl_home_tab_v8'
const VALID_TABS = new Set(['drill', 'rules', 'ear', 'exam'])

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
  const [tab, setTabState] = useState(() => {
    try { const t = localStorage.getItem(TAB_KEY); return VALID_TABS.has(t) ? t : 'drill' } catch { return 'drill' }
  })
  const [drillFilter, setDrillFilter] = useState({ mode: 'all' })
  const [showFlash, setShowFlash] = useState(false)
  const [msg, setMsg] = useState('')
  const [fatal, setFatal] = useState(null)

  const setTab = (k) => {
    setShowFlash(false)
    setTabState(k)
    try { localStorage.setItem(TAB_KEY, k) } catch { /* bỏ qua */ }
    window.scrollTo?.(0, 0)
  }

  const boot = useCallback(async (loaded) => {
    const { config, rules, manifest } = loaded
    const plugins = loadPlugins(config)
    const engine = loadEngine(config)
    const files = await loadPool(config, manifest, plugins, loaded.opts)
    const pool = engine.full_test_assembler
      ? engine.full_test_assembler.buildPool(files, { preferFull: engine.full_test_assembler.settings.prefer_full_test_files })
      : { questions: files.flatMap((f) => f.questions ?? []), groups: new Map(files.flatMap((f) => (f.groups ?? []).map((g) => [g.group_id, g]))) }
    const qm = engine.question_mutator
    const drillPool = qm ? qm.mergePools(pool, qm.expand(qm.settings, pool)) : pool
    const sg = engine.survival_glossary
    const glossary = sg ? sg.buildIndex((await getGlossary(loaded.opts).catch(() => null))?.words ?? []) : null
    const synonyms = engine.synonym_lens ? ((await getSynonyms(loaded.opts).catch(() => null))?.pairs ?? []) : null
    const phonetics = (await getPhonetics(loaded.opts).catch(() => null))?.words ?? []
    const suffixCards = (await getSuffixCards(loaded.opts).catch(() => null))?.cards ?? []
    const sounds100 = (await getSounds100(loaded.opts).catch(() => null))?.words ?? []
    const vs = engine.viet_sound
    const vietSound = vs ? vs.buildIndex((await getVietSound(loaded.opts).catch(() => null))?.words ?? {},
      [sounds100, phonetics, glossary ? [...glossary.single.values(), ...glossary.phrases] : []]) : null
    if (vietSound) vietSound.sounds = sounds100
    const pairs = (await getConfusablePairs(loaded.opts).catch(() => null))?.pairs ?? []
    const tricks = (await getCheatsheet(loaded.opts).catch(() => null))?.tricks ?? []
    setState({ config, rules, manifest, plugins, engine, pool, drillPool, glossary, synonyms, phonetics, suffixCards, sounds100, vietSound, pairs, tricks })
  }, [])

  useEffect(() => {
    Promise.all([getConfig(), getRules(), getManifest()])
      .then(([config, rules, manifest]) => boot({ config, rules, manifest }))
      .catch(setFatal)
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

  if (fatal) throw fatal // CrashScreen (main.jsx) hiện màn báo lỗi
  if (!state) return <p className="p-6 pt-[calc(1.5rem+env(safe-area-inset-top))]">Đang tải...</p>
  const { config, rules, engine, pool, drillPool, glossary, synonyms, phonetics, suffixCards, sounds100, vietSound, pairs, tricks } = state
  const labels = config.labels ?? {}
  const common = { config, engine, rules, pool, drillPool, glossary, synonyms, phonetics, vietSound, labels, tricks }

  // Chọn 1 chiêu từ Sổ Tay hoặc Thẻ Lật ➔ sang Tab 🔥 Luyện Mẹo, lọc theo mọi rule_codes của chiêu đó.
  const trainTrick = (trick) => {
    setShowFlash(false)
    setDrillFilter({ mode: 'trick', id: trick.id, title: trick.title, part: trick.part, codes: trick.rule_codes })
    setTab('drill')
  }

  return (
    <main className="mx-auto min-h-dvh px-3 text-slate-900 sm:px-6 dark:text-slate-100">
      {showFlash ? (
        <FlashCards {...common} suffixCards={suffixCards} onExit={() => setShowFlash(false)} onTrain={trainTrick} />
      ) : (
        <Dashboard {...common} tab={tab} onTab={setTab} onSync={sync} syncMsg={msg} sounds100={sounds100} pairs={pairs}
          drillTab={<EndlessDrill {...common} filter={drillFilter} onSelectFilter={setDrillFilter} />}
          rulesTab={<RuleBook {...common} onTrain={trainTrick} onOpenFlash={() => setShowFlash(true)} />}
          examTab={<ExamFlow {...common} />} />
      )}
    </main>
  )
}
