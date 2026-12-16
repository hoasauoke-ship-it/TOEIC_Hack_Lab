import { useCallback, useEffect, useState } from 'react'
import { getConfig, getRules, getManifest, getTest, getGlossary, getSynonyms, getPhonetics, getSuffixCards, getVietSound, getSounds100, getConfusablePairs, syncFromGitHub } from './core/dataLoader.js'
import { loadAttempts, clearAttempts } from './core/progressStore.js'
import { loadPlugins } from './plugins/registry.js'
import { loadEngine } from './engine/index.js'
import Dashboard from './ui/Dashboard.jsx'
import ExamFlow from './ui/ExamFlow.jsx'
import PracticeHub from './ui/PracticeHub.jsx'
import RuleBook from './ui/RuleBook.jsx'
import EndlessDrill from './ui/EndlessDrill.jsx'
import SniperDrill from './ui/SniperDrill.jsx'
import FlashCards from './ui/FlashCards.jsx'
import TriagePlan from './ui/TriagePlan.jsx'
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
  const [view, setView] = useState({ name: 'home' })
  const [msg, setMsg] = useState('')
  const [attempts, setAttempts] = useState(() => loadAttempts())

  const boot = useCallback(async (loaded) => {
    const { config, rules, manifest } = loaded
    const plugins = loadPlugins(config)
    const engine = loadEngine(config)
    const files = await loadPool(config, manifest, plugins, loaded.opts)
    const pool = engine.full_test_assembler
      ? engine.full_test_assembler.buildPool(files, { preferFull: engine.full_test_assembler.settings.prefer_full_test_files })
      : { questions: files.flatMap((f) => f.questions ?? []), groups: new Map(files.flatMap((f) => (f.groups ?? []).map((g) => [g.group_id, g]))) }
    // V4.0: kho luyện = câu gốc + biến thể (questionMutator) ➔ mỗi mã mẹo có ≥ 20 câu cày liên tục.
    const qm = engine.question_mutator
    const drillPool = qm ? qm.mergePools(pool, qm.expand(qm.settings, pool)) : pool
    const sg = engine.survival_glossary
    const glossary = sg ? sg.buildIndex((await getGlossary(loaded.opts).catch(() => null))?.words ?? []) : null
    const synonyms = engine.synonym_lens ? ((await getSynonyms(loaded.opts).catch(() => null))?.pairs ?? []) : null
    const phonetics = (await getPhonetics(loaded.opts).catch(() => null))?.words ?? []
    const suffixCards = (await getSuffixCards(loaded.opts).catch(() => null))?.cards ?? []
    // V7.0 Viet-Sound: bảng đọc bồi (100 Âm Thanh ➔ từ khoá bắt âm ➔ từ điển sống sót ➔ từ điển tự sinh).
    const sounds100 = (await getSounds100(loaded.opts).catch(() => null))?.words ?? []
    const vs = engine.viet_sound
    const vietSound = vs ? vs.buildIndex((await getVietSound(loaded.opts).catch(() => null))?.words ?? {},
      [sounds100, phonetics, glossary ? [...glossary.single.values(), ...glossary.phrases] : []]) : null
    if (vietSound) vietSound.sounds = sounds100
    const pairs = (await getConfusablePairs(loaded.opts).catch(() => null))?.pairs ?? []
    setState({ config, rules, manifest, plugins, engine, pool, drillPool, glossary, synonyms, phonetics, suffixCards, sounds100, vietSound, pairs })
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
  const { config, rules, engine, pool, drillPool, glossary, synonyms, phonetics, suffixCards, sounds100, vietSound, pairs } = state
  const labels = config.labels ?? {}
  const home = () => { setAttempts(loadAttempts()); setView({ name: 'home' }) }
  const open = (name, request = null) => setView({ name, request, key: Date.now() })
  const common = { config, engine, rules, pool, drillPool, glossary, synonyms, phonetics, vietSound, labels }

  return (
    <main className="mx-auto min-h-dvh px-3 text-slate-900 sm:px-6 dark:text-slate-100">
      {view.name === 'cbt_exam' && <ExamFlow {...common} onExit={home} />}
      {view.name === 'xray_practice' && <PracticeHub key={view.key} {...common} request={view.request} onExit={home} />}
      {view.name === 'rulebook' && <RuleBook {...common} attempts={attempts} onExit={home} onTrain={(code) => open('endless', { codes: [code], title: code })} />}
      {view.name === 'endless' && <EndlessDrill key={view.key} {...common} request={view.request ?? {}} onExit={home} />}
      {view.name === 'sniper' && <SniperDrill key={view.key} {...common} attempts={attempts} onExit={home} />}
      {view.name === 'flashcards' && <FlashCards key={view.key} {...common} suffixCards={suffixCards} request={view.request ?? {}} onExit={home} onTrain={(code) => open('endless', { codes: [code], title: code })} />}
      {view.name === 'triage' && <TriagePlan {...common} attempts={attempts} onExit={home} onDrill={(req) => open('endless', req)} />}
      {view.name === 'home' && (
        <Dashboard {...common} sounds100={sounds100} pairs={pairs} attempts={attempts}
          rulesTab={<RuleBook {...common} attempts={attempts} embedded onTrain={(code) => open('endless', { codes: [code], title: code })} />}
          examTab={<ExamFlow {...common} embedded onExit={home} />} onOpen={open} onSync={sync} syncMsg={msg}
          extra={(
            <div className="space-y-3">
              <InstallGuide />
              <button type="button" className="text-xs text-slate-500 underline"
                onClick={() => { clearAttempts(); setAttempts([]) }}>{labels.reset_progress}</button>
            </div>
          )} />
      )}
    </main>
  )
}
