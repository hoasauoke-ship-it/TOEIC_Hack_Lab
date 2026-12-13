// Thẻ 1 câu hỏi: đoạn văn chung (nếu có) + câu hỏi + đáp án + lời giải. Không tự chấm điểm.
import { useState } from 'react'

const KIND_CLASS = { hit: 'xray', near: 'xray-near', blank: 'xray-blank', ending: 'xray-ending' }

export function Marked({ segments, fallback }) {
  if (!segments) return <>{fallback}</>
  return segments.map((s, i) => (s.kind ? <mark key={i} className={KIND_CLASS[s.kind]}>{s.text}</mark> : <span key={i}>{s.text}</span>))
}

export function Passage({ group, xrayOn, keywords, engine }) {
  // Part 7 đa văn bản dùng passages[] (2–3 bài); các Part khác dùng passage.
  const texts = group?.passages?.length ? group.passages : group?.passage ? [group.passage] : []
  if (!texts.length) return null
  const x = engine.xray_highlighter
  const mark = (t) => (xrayOn && x ? x.highlight(t, keywords, x.optionsFromConfig(x.settings)) : null)
  return (
    <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3 sm:p-4 text-sm sm:text-base whitespace-pre-line leading-relaxed">
      {group.title && <p className="mb-2 text-xs font-semibold text-slate-500">{group.title}</p>}
      {texts.map((t, i) => (
        <div key={i} className={i ? 'mt-3 border-t border-slate-200 dark:border-slate-700 pt-3 overflow-x-auto' : 'overflow-x-auto'}>
          {texts.length > 1 && <p className="mb-1 text-xs font-semibold text-indigo-600">{`Bài ${i + 1}/${texts.length}`}</p>}
          <Marked segments={mark(t)} fallback={t} />
        </div>
      ))}
    </div>
  )
}

export function Listen({ question, group, config, plugins, labels }) {
  const [rate, setRate] = useState(config.audio.default_speed)
  const sr = plugins.speech_reader
  if (!(config.audio.tts_parts ?? []).includes(Number(question.part))) return null
  if (question.audio_url) return <audio controls src={question.audio_url} className="w-full" />
  if (!sr) return null
  const text = question.transcript || group?.passage?.replace(/^[MW]:\s*/gm, '') || question.question_text
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <button type="button" onClick={() => sr.speak(text, { rate, gender: question.speaker_gender ?? 'narrator' })}
        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-white active:scale-95">{labels.listen}</button>
      <span className="text-slate-500">{labels.speed}:</span>
      {config.audio.speed_options.map((s) => (
        <button key={s} type="button" onClick={() => setRate(s)}
          className={`rounded-lg border px-2 py-1 ${rate === s ? 'border-indigo-600 font-semibold text-indigo-600' : 'border-slate-300'}`}>{s}x</button>
      ))}
    </div>
  )
}

/**
 * optionState: { A: 'correct'|'picked-wrong'|'dim'|'normal'|'picked' } (null = chưa chấm)
 */
export function QuestionCard({ question, number, xrayOn, engine, picked, optionState, dimOpacity = 0.3, onPick, disabled }) {
  const x = engine.xray_highlighter
  const xo = x ? x.optionsFromConfig(x.settings) : null
  const kw = question.xray_keywords ?? []
  const qSegs = xrayOn && x ? x.highlight(question.question_text, kw, xo) : null
  const oSegs = xrayOn && x ? x.highlightOptions(question.options, kw, xo) : null

  const style = (k) => {
    const st = optionState?.[k] ?? (picked === k ? 'picked' : 'normal')
    return {
      correct: 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/40 font-semibold',
      'picked-wrong': 'border-rose-500 bg-rose-50 dark:bg-rose-900/40 line-through',
      picked: 'border-blue-600 bg-blue-50 dark:bg-blue-900/40',
      dim: 'border-slate-200 dark:border-slate-700',
      normal: 'border-slate-300 dark:border-slate-600 hover:border-blue-400',
    }[st]
  }

  return (
    <div className="space-y-3">
      <p className="font-medium">
        {number != null && <span className="mr-2 rounded bg-slate-900 px-2 py-0.5 text-xs text-white dark:bg-white dark:text-slate-900">Câu {number}</span>}
        <span className="text-xs text-slate-500">Part {question.part} · {question.rule_code}</span>
      </p>
      {question.question_text && (
        <p className="text-base sm:text-lg leading-relaxed"><Marked segments={qSegs} fallback={question.question_text} /></p>
      )}
      <div className="grid gap-2">
        {Object.entries(question.options).map(([k, v]) => (
          <button key={k} type="button" disabled={disabled} onClick={() => onPick?.(k)}
            style={optionState?.[k] === 'dim' ? { opacity: dimOpacity } : undefined}
            className={`flex min-h-12 items-start gap-3 rounded-xl border-2 px-3 py-2 text-left transition ${style(k)} ${disabled ? 'cursor-default' : 'active:scale-[0.99]'}`}>
            <span className="font-bold">{k}.</span>
            <span><Marked segments={oSegs?.[k]} fallback={v} /></span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function Explain({ question, showRule, showTrap, labels }) {
  if (!showRule && !showTrap) return null
  return (
    <div className="space-y-2 text-sm sm:text-base">
      {showRule && question.visual_rule && (
        <div className="rounded-xl border-l-4 border-emerald-500 bg-emerald-50 p-3 dark:bg-emerald-900/30">
          <p className="text-xs font-semibold uppercase text-emerald-700 dark:text-emerald-300">{labels.visual_rule}</p>
          <p>{question.visual_rule}</p>
        </div>
      )}
      {showTrap && question.trap_warning && (
        <div className="rounded-xl border-l-4 border-amber-500 bg-amber-50 p-3 dark:bg-amber-900/30">
          <p className="text-xs font-semibold uppercase text-amber-700 dark:text-amber-300">{labels.trap_warning}</p>
          <p>{question.trap_warning}</p>
        </div>
      )}
    </div>
  )
}
