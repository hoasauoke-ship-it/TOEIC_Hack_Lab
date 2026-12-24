// Phòng làm bài & thi thử dùng chung (V8.0 Tối Giản Cực Độ):
//   practice + embedded: nhúng thẳng vào Tab 🔥 Luyện Mẹo (bố cục thoáng, không cuộn lồng nhau trên iPhone).
//   exam / review      : toàn màn hình chuẩn CBT 200 câu (120 phút, khoá gợi ý & Phao Cứu Sinh tới khi nộp bài).
// Mặc định TẮT đồng hồ đếm giây khi luyện và TẮT tự động nhảy câu ở mọi chế độ.
import { useEffect, useRef, useState } from 'react'
import AudioBar, { canListen } from './AudioBar.jsx'
import LifeBuoy from './LifeBuoy.jsx'
import KeywordDecoder from './KeywordDecoder.jsx'
import { Picture, XrayText, XrayLegend, SynText, Ending, fill } from '../common.jsx'
import { recordPractice } from '../../core/session.js'
import { useReflexMode } from '../../core/reflexMode.js'
import { listenKeys } from '../../core/listenKeys.js'

const LISTENING = [1, 2, 3, 4]
const fmt = (sec) => `${Math.floor(sec / 60)}:${String(Math.max(0, sec % 60)).padStart(2, '0')}`
const passageOf = (g) => (g?.passages?.length ? g.passages : g?.passage ? [g.passage] : [])

const SILENT_KEY = 'thl_p1_silent'
const readSilent = () => { try { return localStorage.getItem(SILENT_KEY) === '1' } catch { return false } }

export default function CbtRoom({ mode, blocks, config, engine, labels, title, timeLimitSec, initialAnswers, onExit, onSubmit, onFinish,
  endless = false, embedded = false, onNeedMore, onAnswer, initialSilent, glossary, synonyms, phonetics, vietSound, headerExtra, banner }) {
  const total = blocks.reduce((s, b) => s + b.questions.length, 0)
  const [idx, setIdx] = useState(0)
  const [answers, setAnswers] = useState(() => initialAnswers ?? {})
  const [results, setResults] = useState({})
  const [flags, setFlags] = useState(() => new Set())
  const [palette, setPalette] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const speeds = config.audio.speed_options ?? [0.65, 0.75, 1]
  const [rate, setRate] = useState(config.audio.default_speed ?? 0.75)
  const ve = engine.neural_voice_engine
  const accentKeys = ['mix', ...Object.keys(ve?.settings?.accents ?? {})]
  const [accent, setAccent] = useState(ve?.settings?.default_accent ?? 'mix')
  const [now, setNow] = useState(Date.now())
  const [size, setSize] = useState(1)
  const [silent, setSilentState] = useState(() => initialSilent ?? readSilent())
  const setSilent = (v) => { setSilentState(v); try { localStorage.setItem(SILENT_KEY, v ? '1' : '0') } catch { /* bỏ qua */ } }
  const [reflex, setReflex] = useReflexMode(config)
  const [synOn, setSynOn] = useState(false)
  const [glossPick, setGlossPick] = useState(null)
  const [hints, setHints] = useState({})
  const startRef = useRef(Date.now())
  const blockStart = useRef(Date.now())
  const lastPick = useRef(Date.now())
  const topRef = useRef(null)
  const bottomRef = useRef(null)

  const block = blocks[idx]
  const part = block?.part
  const silentNow = part === 1 && silent && mode !== 'exam'
  const isListening = LISTENING.includes(part) && !silentNow

  useEffect(() => {
    if (endless && idx >= blocks.length - 2) onNeedMore?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endless, idx, blocks.length])

  // Từ điển chạm dịch: tự ẩn sau vài giây.
  const sg = engine.survival_glossary
  useEffect(() => {
    if (!glossPick) return undefined
    const t = setTimeout(() => setGlossPick(null), (sg?.settings?.popup_seconds ?? 4) * 1000)
    return () => clearTimeout(t)
  }, [glossPick, sg])
  const gloss = sg && glossary && (sg.settings.modes ?? ['practice', 'review']).includes(mode)
    ? { tokenize: (t) => sg.tokenize(glossary, t), onWord: (e) => setGlossPick(e), words: (texts) => sg.wordsIn(glossary, texts, sg.settings.after_answer_max_words ?? 8) }
    : null

  // Đồng hồ: tắt hẳn setInterval khi đang tắt Ép giờ hoặc đang xem lại (iPhone không nóng/giật).
  const curReveal = block ? (mode === 'review' || (mode === 'practice' && block.questions.every((q) => answers[q.id] != null))) : false
  useEffect(() => {
    if (mode === 'review' || (mode === 'practice' && (!reflex || curReveal))) return undefined
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), mode === 'exam' ? 1000 : 250)
    return () => clearInterval(t)
  }, [mode, reflex, curReveal])

  // Vào màn mới: đặt lại giờ, tắt Soi Từ Đồng Nghĩa, cuộn về đầu.
  useEffect(() => {
    blockStart.current = Date.now()
    lastPick.current = Date.now()
    setNow(Date.now())
    topRef.current?.scrollTo(0, 0)
    bottomRef.current?.scrollTo(0, 0)
    if (embedded) window.scrollTo?.({ top: 0, behavior: 'smooth' })
    setConfirm(false)
    setSynOn(false)
  }, [idx, embedded])

  const leftSec = timeLimitSec ? Math.max(0, Math.round(timeLimitSec - (now - startRef.current) / 1000)) : null
  const submit = () => {
    onSubmit?.(answers, {})
  }
  useEffect(() => {
    if (mode === 'exam' && leftSec === 0) submit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leftSec, mode])

  if (!block) return null

  const revealQ = (q) => mode === 'review' || (mode === 'practice' && answers[q.id] != null)
  const revealBlock = curReveal
  const listenOk = canListen(engine, block.questions, block.group)
  const hideCfg = config.audio.hide_text_in_exam ?? { 1: 'options', 2: 'all', 3: 'transcript', 4: 'transcript' }
  const hideRule = listenOk && !silentNow ? hideCfg[String(part)] : null

  // Tô màu dấu hiệu mặt chữ sau khi khoanh
  const xt = engine.xray_tokenizer
  const xo = xt ? xt.defaults(xt.settings) : null
  const lex = xt ? xt.lexicon(block.questions) : null
  const mark = (text, on) => (on && xt ? xt.tokenize(text, lex, xo) : null)

  // 🆘 Gợi ý 3 nấc (chỉ khi luyện, trước khi khoanh)
  const rh = engine.rescue_hint
  const rhMode = config.modes?.rescue_hint
  const hintOn = !!(rh && rhMode?.enabled !== false && (rhMode?.modes ?? ['practice']).includes(mode))
  const levelOf = (q) => (hintOn && answers[q.id] == null ? Math.max(hints[q.id] ?? 0, q.auto_hint ?? 0) : 0)
  const anchorFor = (q) => rh?.anchorOf(q, block.group, { hiddenOptions: !!hideRule && (hideRule === 'options' || hideRule === 'all') })
  const passageAnchors = hintOn ? block.questions.filter((q) => levelOf(q) >= 1).map(anchorFor).filter((a) => a?.where === 'passage') : []

  const pick = (q, k) => {
    if (mode === 'review') return
    if (mode === 'practice') {
      if (answers[q.id] != null) return
      const ms = Date.now() - lastPick.current
      lastPick.current = Date.now()
      const res = recordPractice(engine, q, block.group, k, ms)
      setResults((r) => ({ ...r, [q.id]: res }))
      onAnswer?.(q, res, idx)
    }
    setAnswers((a) => ({ ...a, [q.id]: k }))
  }

  const toggleFlag = () => setFlags((f) => {
    const n = new Set(f)
    const ids = block.questions.map((q) => q.id)
    const all = ids.every((id) => n.has(id))
    ids.forEach((id) => (all ? n.delete(id) : n.add(id)))
    return n
  })
  const flagged = block.questions.every((q) => flags.has(q.id))
  const last = !endless && idx === blocks.length - 1
  const go = (i) => { setIdx(Math.max(0, Math.min(blocks.length - 1, i))); setPalette(false) }

  const firstNo = block.questions[0].number
  const lastNo = block.questions.at(-1).number
  const qLabel = `${labels.cbt_question ?? 'Câu'} ${firstNo}${lastNo !== firstNo ? `–${lastNo}` : ''}${endless ? '' : ` / ${mode === 'practice' ? total : 200}`}`

  const elapsedBlock = (now - blockStart.current) / 1000
  const clock = mode === 'exam'
    ? <span className={`font-mono text-base font-bold tabular-nums ${leftSec < 300 ? 'text-rose-300' : ''}`}>⏱ {fmt(leftSec)}</span>
    : mode === 'practice' && reflex
      ? <span className="font-mono text-sm font-bold tabular-nums">⏱ {revealBlock ? '✓' : `${elapsedBlock.toFixed(1)}s`}</span>
      : null

  // ----- Khung đề (tranh / âm thanh / phao cứu sinh / bài đọc) -----
  const texts = passageOf(block.group)
  const transcriptHidden = (hideRule === 'transcript') && !revealBlock
  const sl = engine.synonym_lens
  const synAllowed = !!(sl && synonyms && revealBlock && (sl.settings.parts ?? [6, 7]).includes(part))
  const synPairs = synAllowed ? sl.findPairs(sl.settings, synonyms, block.questions.flatMap((q) => [q.question_text, ...Object.values(q.options ?? {})]), texts.join('\n')) : []
  const synActive = synOn && synPairs.length > 0
  const synSeen = synActive ? synPairs.map((p) => ({ word: p.seen, color: p.color })) : null
  const synAsk = synActive ? (t) => sl.paint(t, synPairs.map((p) => ({ word: p.ask, color: p.color }))) : null

  const stimulus = (() => {
    const items = []
    if (part === 1) items.push(<Picture key="pic" src={block.questions[0].image_url} photo={block.questions[0].photo_url} alt={labels.picture_alt} desc={block.questions[0].scene_desc} filter={config.ui?.part1_picture_filter} />)
    if (block.group?.image_url) items.push(<Picture key="gpic" src={block.group.image_url} />)
    if (isListening) items.push(<AudioBar key={`audio-${idx}`} questions={block.questions} group={block.group} engine={engine} labels={labels}
      rate={rate} accent={accent} playKey={idx} autoPlay={mode === 'exam' && config.audio.autoplay_in_exam}
      speeds={speeds} speedLabels={config.audio.speed_labels} onRate={setRate} />)
    const dec = config.audio.decoder
    if (isListening && dec?.enabled !== false && (dec?.modes ?? ['practice', 'review']).includes(mode)) {
      items.push(<KeywordDecoder key={`dec-${idx}`} questions={block.questions} engine={engine} labels={labels} vietSound={vietSound}
        phonetics={phonetics} glossary={glossary} settings={dec ?? {}} accent={accent} revealed={revealBlock} onOpen={() => setSize(2)} />)
    }
    const buoy = config.audio.lifebuoy
    if (LISTENING.includes(part) && buoy?.enabled !== false && (buoy?.modes ?? ['practice', 'review']).includes(mode)) {
      items.push(<LifeBuoy key={`buoy-${idx}`} questions={block.questions} group={block.group} engine={engine} labels={labels}
        vietSound={vietSound} sounds={vietSound?.sounds ?? []} settings={buoy} accent={accent} onOpen={() => setSize(2)} />)
    }
    if (part === 1 && revealBlock && block.questions[0].scene_desc) {
      items.push(<p key="scene" className="rounded-lg bg-slate-100 p-2 text-sm italic dark:bg-slate-800">🖼 {block.questions[0].scene_desc}</p>)
    }
    if (texts.length) {
      if (LISTENING.includes(part) && transcriptHidden) {
        items.push(<p key="hid" className="rounded-lg border border-dashed border-slate-300 p-3 text-center text-sm text-slate-500 dark:border-slate-600">🔒 {labels.cbt_hidden_transcript}</p>)
      } else {
        const showMarks = revealBlock || (mode === 'practice' && !LISTENING.includes(part) && block.questions.some((q) => answers[q.id]))
        items.push(
          <div key="txt" className="space-y-3">
            {LISTENING.includes(part) && <p className="text-xs font-bold uppercase text-slate-500">{labels.cbt_transcript}</p>}
            {block.group?.title && <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">{block.group.title}</p>}
            {texts.map((t, i) => (
              <div key={i} className="overflow-x-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-3.5 font-serif text-[16px] leading-relaxed text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
                {texts.length > 1 && <p className="mb-1 font-sans text-xs font-bold text-indigo-600">{`Đoạn ${i + 1} / ${texts.length}`}</p>}
                {synSeen ? <SynText parts={sl.paint(t, synSeen)} /> : passageAnchors.length && !showMarks ? <Anchored text={t} spots={passageAnchors} offset={texts.slice(0, i).reduce((n, x) => n + x.length + 1, 0)} gloss={gloss} /> : <XrayText segments={mark(t, showMarks)} text={t} gloss={gloss} />}
              </div>
            ))}
            {showMarks && xt && !synActive && <XrayLegend labels={labels} />}
            {synAllowed && (
              <div className="space-y-2 rounded-xl border-2 border-violet-300 p-2 dark:border-violet-700">
                <button type="button" onClick={() => setSynOn(!synOn)} disabled={!synPairs.length}
                  className={`min-h-12 w-full rounded-lg px-3 text-sm font-bold disabled:opacity-50 ${synOn ? 'bg-violet-600 text-white' : 'bg-violet-100 text-violet-900 dark:bg-violet-900/40 dark:text-violet-100'}`}>
                  🔄 {labels.synonym_button} {synPairs.length ? `(${synPairs.length})` : `– ${labels.synonym_none}`}
                </button>
                {synActive && (
                  <ul className="space-y-1 text-sm">
                    {synPairs.map((p) => (
                      <li key={p.ask + p.seen} className="flex flex-wrap items-center gap-1.5">
                        <mark className="rounded px-1 font-bold text-slate-900" style={{ background: p.color }}>{p.ask}</mark>
                        <span>=</span>
                        <mark className="rounded px-1 font-bold text-slate-900" style={{ background: p.color }}>{p.seen}</mark>
                        <span className="text-slate-500">({p.vi})</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>,
        )
      }
    }
    return items
  })()
  const split = part !== 2 && part !== 5 && stimulus.length > 0

  // ----- Khung câu hỏi -----
  const questionsPane = (
    <div className="space-y-5">
      {!split && stimulus}
      {block.questions.map((q) => (
        <QuestionItem key={q.id} q={q} part={part} mode={mode} labels={labels} engine={engine}
          picked={answers[q.id]} result={results[q.id]} reveal={revealQ(q)} hideRule={hideRule}
          flagged={flags.has(q.id)} mark={mark} onPick={(k) => pick(q, k)} sourceText={texts.join('\n')} gloss={gloss} syn={synAsk} phonetics={phonetics}
          hint={hintOn && answers[q.id] == null ? { level: levelOf(q), anchor: levelOf(q) >= 1 ? anchorFor(q) : null, next: () => setHints((h) => ({ ...h, [q.id]: Math.min(3, levelOf(q) + 1) })), group: block.group } : null}
          vietSound={vietSound} glossary={glossary} />
      ))}
      {mode === 'exam' && <p className="text-center text-xs text-slate-400">{labels.cbt_exam_locked}</p>}
      {mode === 'practice' && revealBlock && !last && (
        <button type="button" onClick={() => go(idx + 1)}
          className="min-h-14 w-full rounded-2xl bg-[#13284b] px-4 text-lg font-black text-white shadow-md active:scale-[0.99]">
          {labels.next ?? 'Câu tiếp ▶'}
        </button>
      )}
    </div>
  )

  // ===== CHẾ ĐỘ NHÚNG TRONG TAB 1 (🔥 Luyện Mẹo): thoáng, không cuộn lồng nhau trên iPhone =====
  if (embedded) {
    const pill = 'min-h-10 shrink-0 rounded-lg px-2.5 text-xs font-bold active:scale-95 disabled:opacity-40'
    return (
      <div className="space-y-3">
        {/* Thanh trạng thái gọn ngay trên câu hỏi */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-white p-2 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
          <span className="rounded-lg bg-[#13284b] px-2.5 py-1 text-xs font-black text-white">P{part}</span>
          <span className="text-sm font-bold">{qLabel}</span>
          {headerExtra && <span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold tabular-nums dark:bg-slate-800">{headerExtra}</span>}
          {clock}
          <div className="ml-auto flex items-center gap-1">
            {part === 1 && (
              <button type="button" onClick={() => setSilent(!silent)}
                className={`${pill} ${silent ? 'bg-amber-400 text-slate-900' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}>
                {silent ? labels.silent_on : labels.silent_off}
              </button>
            )}
            {isListening && ve && (
              <button type="button" onClick={() => setAccent(accentKeys[(accentKeys.indexOf(accent) + 1) % accentKeys.length])}
                className={`${pill} bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200`}>
                {accent === 'mix' ? '🌐' : `${ve.settings.accents[accent]?.flag ?? ''} ${accent}`}
              </button>
            )}
            <button type="button" onClick={() => setReflex(!reflex)} aria-pressed={reflex}
              className={`${pill} ${reflex ? 'bg-amber-400 text-slate-900' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
              ⏱ {reflex ? labels.reflex_on : labels.reflex_off}
            </button>
            <button type="button" onClick={() => go(idx - 1)} disabled={idx === 0} aria-label={labels.cbt_back}
              className={`${pill} bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200`}>◀</button>
            <button type="button" onClick={() => go(idx + 1)} aria-label={labels.cbt_next}
              className={`${pill} bg-[#13284b] text-white`}>{labels.cbt_next} ▶</button>
          </div>
        </div>

        {banner}

        {split ? (
          <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-700 dark:bg-slate-900">{stimulus}</div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-700 dark:bg-slate-900">{questionsPane}</div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            {questionsPane}
          </div>
        )}

        {glossPick && (
          <button type="button" onClick={() => setGlossPick(null)}
            className="fixed inset-x-3 bottom-[calc(5.2rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md rounded-2xl bg-[#13284b] p-3 text-left text-white shadow-2xl">
            <p className="text-lg font-bold">📖 {glossPick.w}</p>
            <p className="text-base">{glossPick.vi}</p>
          </button>
        )}
      </div>
    )
  }

  // ===== CHẾ ĐỘ TOÀN MÀN HÌNH (Phòng Thi 200 câu & Xem lại bài thi) =====
  const btn = 'min-h-12 shrink-0 rounded-lg px-3 text-sm font-semibold active:scale-95 disabled:opacity-40'
  const toolbar = (
    <div className="flex items-center gap-1.5 px-2 pb-2 lg:pb-0">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto [scrollbar-width:none]">
        <button type="button" onClick={toggleFlag} disabled={mode === 'review'} aria-label={labels.cbt_flag}
          className={`${btn} ${flagged ? 'bg-amber-400 text-slate-900' : 'bg-white/10 text-white'}`}>🚩<span className="hidden sm:inline"> {flagged ? labels.cbt_flagged : labels.cbt_flag}</span></button>
        <button type="button" onClick={() => setPalette(true)} aria-label={labels.cbt_palette} className={`${btn} bg-white/10 text-white`}>▦<span className="hidden sm:inline"> {labels.cbt_palette}</span></button>
        {isListening && ve && (
          <button type="button" onClick={() => setAccent(accentKeys[(accentKeys.indexOf(accent) + 1) % accentKeys.length])}
            className={`${btn} bg-white/10 text-white`}>{accent === 'mix' ? <>🌐<span className="hidden sm:inline"> {labels.accent_mix}</span></> : `${ve.settings.accents[accent]?.flag ?? ''} ${accent}`}</button>
        )}
      </div>
      <button type="button" onClick={() => go(idx - 1)} disabled={idx === 0} className={`${btn} bg-white/10 text-white`} aria-label={labels.cbt_back}>◀<span className="hidden sm:inline"> {labels.cbt_back}</span></button>
      {!last && <button type="button" onClick={() => go(idx + 1)} className={`${btn} bg-white text-[#13284b]`}>{labels.cbt_next} ▶</button>}
      {last && mode === 'exam' && (
        <button type="button" onClick={() => (confirm ? submit() : setConfirm(true))} className={`${btn} bg-rose-500 text-white`}>
          {confirm ? labels.cbt_submit_confirm : labels.cbt_submit}
        </button>
      )}
      {last && mode !== 'exam' && (
        <button type="button" onClick={() => (mode === 'practice' ? onFinish?.(results) : onExit())} className={`${btn} bg-emerald-500 text-white`}>{labels.cbt_done}</button>
      )}
    </div>
  )

  const basis = ['34%', '48%', '64%'][size]
  return (
    <div className="fixed inset-0 z-10 flex flex-col bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="flex-none bg-[#13284b] pt-[env(safe-area-inset-top)] text-white shadow-md">
        <div className="flex items-center gap-2 px-2 py-1.5 lg:gap-4">
          <button type="button" onClick={onExit} className="min-h-10 shrink-0 rounded-lg px-2 text-lg" aria-label={labels.cbt_exit}>✕</button>
          <span className="shrink-0 rounded bg-white/15 px-2 py-0.5 text-xs font-bold">P{part}</span>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{qLabel}</span>
          <span className="hidden truncate text-xs text-white/60 lg:inline">{title}</span>
          {clock}
          <div className="hidden lg:block">{toolbar}</div>
        </div>
        <div className="lg:hidden">{toolbar}</div>
      </header>
      {banner}

      {split ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2 p-2 lg:grid lg:grid-cols-2 lg:gap-3 lg:p-3" style={{ '--b': basis }}>
          <div className="flex min-h-0 flex-none basis-(--b) flex-col overflow-hidden rounded-xl border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900 lg:basis-auto">
            <div ref={topRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3">{stimulus}</div>
            <button type="button" onClick={() => setSize((s) => (s + 1) % 3)}
              className="min-h-9 flex-none border-t border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-700 lg:hidden">{labels.cbt_resize}</button>
          </div>
          <div ref={bottomRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-xl border border-slate-300 bg-white p-3 pb-[calc(1rem+env(safe-area-inset-bottom))] dark:border-slate-700 dark:bg-slate-900">
            {questionsPane}
          </div>
        </div>
      ) : (
        <div ref={bottomRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 lg:p-3">
          <div className="mx-auto max-w-3xl rounded-xl border border-slate-300 bg-white p-3 pb-[calc(1rem+env(safe-area-inset-bottom))] dark:border-slate-700 dark:bg-slate-900 sm:p-5">
            {questionsPane}
          </div>
        </div>
      )}

      {glossPick && (
        <button type="button" onClick={() => setGlossPick(null)}
          className="fixed inset-x-3 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md rounded-2xl bg-[#13284b] p-3 text-left text-white shadow-2xl">
          <p className="text-lg font-bold">📖 {glossPick.w}</p>
          <p className="text-base">{glossPick.vi}</p>
        </button>
      )}

      {palette && (
        <Palette blocks={blocks} idx={idx} answers={answers} flags={flags} mode={mode} labels={labels}
          onGo={go} onClose={() => setPalette(false)} onSubmit={mode === 'exam' ? submit : null} />
      )}
    </div>
  )
}

function QuestionItem({ q, part, mode, labels, engine, picked, result, reveal, hideRule, flagged, mark, onPick, sourceText, gloss, syn, phonetics, hint, vietSound, glossary }) {
  const hideOptions = !reveal && (hideRule === 'options' || hideRule === 'all')
  const hideStem = !reveal && hideRule === 'all'
  const xt = engine.xray_tokenizer
  const optSegs = reveal && xt ? xt.tokenizeOptions(q, `${q.question_text ?? ''}\n${sourceText}`) : null
  const tp = engine.trap_profiler
  const dmap = reveal && tp ? (result?.dmap ?? tp.distractorMap(q, null, tp.settings)) : {}
  const shortLabel = (t) => tp?.settings?.short_labels?.[t] ?? tp?.settings?.labels?.[t] ?? t
  const sfx = xt ? xt.defaults(xt.settings).suffixes : []
  const correct = q.correct_answer
  const locked = mode === 'review' || (mode === 'practice' && picked != null)

  const state = (k) => {
    if (reveal) return k === correct ? 'correct' : k === picked ? 'wrong' : 'dim'
    return picked === k ? 'picked' : 'normal'
  }
  const cls = {
    correct: 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/40',
    wrong: 'border-rose-500 bg-rose-50 dark:bg-rose-900/40',
    picked: 'border-[#1d3b6e] bg-blue-50 dark:border-blue-400 dark:bg-blue-900/40',
    dim: 'border-slate-200 opacity-70 dark:border-slate-700',
    normal: 'border-slate-300 hover:border-blue-400 dark:border-slate-600',
  }
  const dot = {
    correct: 'bg-emerald-600 text-white border-emerald-600',
    wrong: 'bg-rose-600 text-white border-rose-600',
    picked: 'bg-[#1d3b6e] text-white border-[#1d3b6e] dark:bg-blue-500 dark:border-blue-500',
    dim: 'border-slate-300 text-slate-500',
    normal: 'border-slate-400 text-slate-700 dark:text-slate-200',
  }
  const keys = Object.keys(q.options ?? {})

  // 🆘 Gợi ý 3 nấc
  const rh = engine.rescue_hint
  const lv = hint?.level ?? 0
  const anchorWord = lv >= 1 && hint?.anchor ? hint.anchor.word : null
  const out = lv >= 2 && rh ? new Set(rh.eliminate(q, rh.settings)) : new Set()
  const vs = engine.viet_sound
  const sayOf = (w) => (vs && vietSound ? w.split(/\s+/).map((x) => vs.sayWord(vietSound, x) ?? x).join(' ') : null)
  const meanings = lv >= 3 && rh ? rh.keywordMeanings(q, hint.group, {
    sg: engine.survival_glossary, glossary, phonetics, say: (w) => (vs && vietSound ? vs.sayWord(vietSound, w) : null),
    max: rh.settings.max_words ?? 6, hiddenOptions: hideOptions,
  }) : []
  const anchorIn = (where) => (anchorWord && hint.anchor.where === where ? [hint.anchor] : [])

  return (
    <article className="space-y-3">
      <p className="flex items-center gap-2 text-sm">
        <span className="rounded bg-[#13284b] px-2 py-0.5 text-xs font-bold text-white">{q.number}</span>
        {flagged && <span title={labels.cbt_flagged}>🚩</span>}
        {reveal && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{q.rule_code}</span>}
        {q.rescue && !reveal && <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">{labels.rescue_auto}</span>}
      </p>

      {part === 2 && hideStem && <p className="text-base font-medium text-slate-600 dark:text-slate-300">{labels.cbt_mark_answer}</p>}
      {part !== 1 && !hideStem && q.question_text && (
        <p className="text-lg font-semibold leading-relaxed">{syn ? <SynText parts={syn(q.question_text)} /> : anchorIn('question').length ? <Anchored text={q.question_text} spots={anchorIn('question')} gloss={gloss} /> : <XrayText segments={mark(q.question_text, reveal)} text={q.question_text} gloss={gloss} />}</p>
      )}

      {hideOptions ? (
        <div className="space-y-2">
          <div className="flex justify-center gap-3 sm:justify-start">
            {keys.map((k) => (
              <button key={k} type="button" disabled={locked || out.has(k)} onClick={() => onPick(k)}
                className={`flex size-14 touch-manipulation items-center justify-center rounded-full border-2 text-lg font-bold shadow-sm transition active:scale-95 ${out.has(k) ? 'border-slate-200 text-slate-300 line-through dark:border-slate-700 dark:text-slate-600' : dot[state(k)]}`}>{out.has(k) ? '✕' : k}</button>
            ))}
          </div>
          {!picked && <p className="text-center text-xs text-slate-500 sm:text-left">{labels.cbt_pick_after_audio}</p>}
        </div>
      ) : (
        <div className="grid gap-2">
          {keys.map((k) => (
            <button key={k} type="button" disabled={locked || out.has(k)} onClick={() => onPick(k)}
              className={`flex min-h-14 w-full touch-manipulation items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-left text-base leading-snug transition ${out.has(k) ? 'border-slate-200 opacity-40 line-through decoration-rose-600 decoration-2 dark:border-slate-700' : cls[state(k)]} ${locked ? 'cursor-default' : 'active:scale-[0.99]'}`}>
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${dot[state(k)]}`}>{k}</span>
              <span className="min-w-0 flex-1 break-words">
                {!q.options[k] ? <span className="text-slate-400">({k})</span>
                  : syn ? <SynText parts={syn(q.options[k])} />
                    : reveal && k === correct ? <Ending text={q.options[k]} suffixes={sfx} />
                      : anchorIn('options').length && !out.has(k) ? <Anchored text={q.options[k]} spots={anchorIn('options').map((a) => ({ word: a.word }))} />
                        : <span className={reveal ? 'line-through decoration-rose-600 decoration-2' : ''}><XrayText segments={optSegs?.[k]} text={q.options[k]} gloss={locked ? gloss : null} /></span>}
                {reveal && k !== correct && <span className="ml-2 inline-block rounded bg-rose-600 px-1.5 text-[11px] font-bold text-white">✗ {dmap[k] ? shortLabel(dmap[k]) : labels.trap_short_default}</span>}
              </span>
            </button>
          ))}
        </div>
      )}

      {hint && (
        <div className="space-y-2 rounded-xl border-2 border-rose-300 bg-rose-50/70 p-2.5 dark:border-rose-800 dark:bg-rose-950/40">
          <button type="button" onClick={hint.next} disabled={lv >= 3}
            className="min-h-12 w-full rounded-lg bg-rose-600 px-3 text-base font-black text-white active:scale-95 disabled:bg-rose-300 dark:disabled:bg-rose-900">
            {lv === 0 ? labels.rescue_button : lv >= 3 ? labels.rescue_done : fill(labels.rescue_next, { n: lv + 1 })}
          </button>
          {lv >= 1 && hint.anchor && (
            <p className="text-base leading-snug">
              <b>{hint.anchor.where === 'audio' ? labels.rescue_step1_audio : labels.rescue_step1}</b>{' '}
              <mark className="anchor-ring">{hint.anchor.word}</mark>
              {sayOf(hint.anchor.word) && <span className="ml-1 text-amber-700 dark:text-amber-300">({sayOf(hint.anchor.word)})</span>}
            </p>
          )}
          {lv >= 2 && <p className="text-base font-semibold text-rose-700 dark:text-rose-300">{labels.rescue_step2}</p>}
          {lv >= 3 && !!meanings.length && (
            <div>
              <p className="text-sm font-bold">{labels.rescue_step3}</p>
              <ul className="space-y-0.5 text-base leading-snug">
                {meanings.map((m) => (
                  <li key={m.w}><b className="text-[#1d3b6e] dark:text-blue-300">{m.w}</b>{m.say && <span className="text-amber-700 dark:text-amber-300"> ({m.say})</span>} = {m.vi}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {reveal && <Feedback q={q} picked={picked} labels={labels} phonetics={phonetics} />}
    </article>
  )
}

// Lời giải 3 dòng thực chiến (Zero-Grammar): [Mắt nhìn / Tai nghe] ➔ [Khoanh ngay] ➔ [Gạch bẫy] + Dịch nghĩa trọn câu.
function Feedback({ q, picked, labels, phonetics }) {
  const ok = picked === q.correct_answer
  const keys = LISTENING.includes(Number(q.part)) ? listenKeys(phonetics ?? [], q) : []
  const signal = q.signal_hint || (q.xray_keywords?.length ? q.xray_keywords.join(', ') : null)
  return (
    <div className="space-y-2.5 border-t-2 border-slate-200 pt-3 dark:border-slate-700">
      <p className={`text-lg font-black ${ok ? 'text-emerald-600' : 'text-rose-600'}`}>
        {ok ? labels.right : picked ? `✗ ${picked} ➔ ${q.correct_answer}` : `${labels.cbt_unanswered} ➔ ${q.correct_answer}`}
      </p>

      {q.translation_vi && (
        <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/70">
          <p className="text-xs font-bold uppercase text-slate-500">🇻🇳 {labels.translation_title}</p>
          <p className="text-base font-medium leading-snug">{q.translation_vi}</p>
        </div>
      )}

      {!!keys.length && (
        <div>
          <p className="text-xs font-bold uppercase text-slate-500">🔊 {labels.listen_keys_title}</p>
          <ul className="space-y-0.5 text-base leading-snug">
            {keys.map((k) => (
              <li key={k.w}><b className="text-[#1d3b6e] dark:text-blue-300">{k.w}</b> <span className="text-amber-700 dark:text-amber-300">({k.say})</span> = {k.vi}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-1.5 text-base leading-snug">
        {signal && <p><b className="text-sky-700 dark:text-sky-300">👁 {labels.feedback_signal}: </b>{signal}</p>}
        {q.visual_rule && <p><b className="text-emerald-700 dark:text-emerald-300">✅ {labels.feedback_tip}: </b>{q.visual_rule}</p>}
        {q.trap_warning && <p className="text-slate-700 dark:text-slate-300"><b className="text-rose-600">✂ {labels.feedback_trap}: </b>{q.trap_warning}</p>}
      </div>
    </div>
  )
}

function Palette({ blocks, idx, answers, flags, mode, labels, onGo, onClose, onSubmit }) {
  const all = blocks.flatMap((b, i) => b.questions.map((q) => ({ q, i })))
  const done = all.filter(({ q }) => answers[q.id] != null).length
  const color = (q) => {
    if (mode !== 'exam' && answers[q.id] != null) {
      return answers[q.id] === q.correct_answer ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
    }
    return answers[q.id] != null ? 'bg-[#1d3b6e] text-white' : 'bg-white text-slate-700 dark:bg-slate-700 dark:text-slate-100'
  }
  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <div className="max-h-[80dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-slate-100 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:rounded-2xl dark:bg-slate-900" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-bold">▦ {labels.cbt_palette} · {done}/{all.length}</h3>
          <button type="button" onClick={onClose} className="min-h-10 px-3 text-lg">✕</button>
        </div>
        <p className="mb-3 text-xs text-slate-500">{labels.cbt_legend}</p>
        {[1, 2, 3, 4, 5, 6, 7].map((p) => {
          const list = all.filter(({ q }) => Number(q.part) === p)
          if (!list.length) return null
          return (
            <div key={p} className="mb-3">
              <p className="mb-1 text-xs font-bold text-slate-500">P{p}</p>
              <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10">
                {list.map(({ q, i }) => (
                  <button key={q.id} type="button" onClick={() => onGo(i)}
                    className={`relative h-11 rounded-lg border text-sm font-semibold ${color(q)} ${i === idx ? 'ring-2 ring-amber-400 ring-offset-1' : 'border-slate-300 dark:border-slate-600'}`}>
                    {q.number}
                    {flags.has(q.id) && <span className="absolute -right-1 -top-1 text-xs">🚩</span>}
                  </button>
                ))}
              </div>
            </div>
          )
        })}
        {onSubmit && <button type="button" onClick={onSubmit} className="mt-2 min-h-12 w-full rounded-xl bg-rose-600 font-semibold text-white">{labels.cbt_submit}</button>}
      </div>
    </div>
  )
}

function Anchored({ text = '', spots = [], offset = 0, gloss }) {
  const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const cuts = []
  for (const sp of spots) {
    let at = sp.index != null ? sp.index - offset : -1
    if (at < 0 || at >= text.length || text.slice(at, at + sp.word.length).toLowerCase() !== sp.word.toLowerCase()) {
      const m = new RegExp(`(^|[^A-Za-z])(${esc(sp.word)})(?![A-Za-z])`, 'i').exec(text)
      at = m ? m.index + m[1].length : -1
    }
    if (at >= 0 && !cuts.some((c) => at < c.end && at + sp.word.length > c.at)) cuts.push({ at, end: at + sp.word.length })
  }
  if (!cuts.length) return <XrayText segments={null} text={text} gloss={gloss} />
  cuts.sort((a, b) => a.at - b.at)
  const out = []
  let last = 0
  cuts.forEach((c, i) => {
    if (c.at > last) out.push(<XrayText key={`t${i}`} segments={null} text={text.slice(last, c.at)} gloss={gloss} />)
    out.push(<mark key={`m${i}`} className="anchor-ring">{text.slice(c.at, c.end)}</mark>)
    last = c.end
  })
  if (last < text.length) out.push(<XrayText key="tail" segments={null} text={text.slice(last)} gloss={gloss} />)
  return out
}
