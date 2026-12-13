// Thẻ 1 câu hỏi: đoạn văn chung (nếu có) + câu hỏi + đáp án + lời giải. Không tự chấm điểm.
import { useState } from 'react'
import { mediaUrl } from '../core/media.js'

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
    <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3 sm:p-4 text-[15px] sm:text-base whitespace-pre-line leading-relaxed">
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

/** Tranh Part 1 (hoặc tranh lẻ): khung 16:9, co theo bề ngang, không cao quá 40% màn hình để còn chỗ cho nút đáp án. */
export function Picture({ src, alt }) {
  if (!src) return null
  return (
    <figure className="mx-auto w-full max-w-[min(42rem,71dvh)]">
      <div className="aspect-video w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
        <img src={mediaUrl(src)} alt={alt ?? ''} decoding="async" className="h-full w-full" style={{ objectFit: 'contain' }} />
      </div>
    </figure>
  )
}

const inList = (list, part) => (list ?? []).includes(Number(part))

/** Part nằm trong config.audio.hide_option_text_parts ➔ giấu chữ đáp án tới khi chấm (chỉ khi nghe được). */
export function hideOptionText(question, config, plugins) {
  if (!inList(config.audio.hide_option_text_parts, question.part)) return false
  return !!question.audio_url || !!plugins.speech_reader?.available?.()
}

export function Listen({ question, group, config, plugins, labels }) {
  const [rate, setRate] = useState(config.audio.default_speed)
  const sr = plugins.speech_reader
  if (!inList(config.audio.tts_parts, question.part)) return null
  if (question.audio_url) return <audio controls src={mediaUrl(question.audio_url)} className="w-full" />
  if (!sr) return null
  const text = question.transcript || group?.passage?.replace(/^[MW]:\s*/gm, '') || question.question_text
  const voice = { rate, gender: question.speaker_gender ?? 'narrator' }
  const perOption = inList(config.audio.per_option_play_parts, question.part) && question.options
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => sr.speak(text, voice)}
          className="min-h-10 rounded-lg bg-indigo-600 px-3 py-1.5 text-white active:scale-95">{labels.listen}</button>
        <span className="text-slate-500">{labels.speed}:</span>
        {config.audio.speed_options.map((s) => (
          <button key={s} type="button" onClick={() => setRate(s)}
            className={`min-h-10 rounded-lg border px-2 py-1 ${rate === s ? 'border-indigo-600 font-semibold text-indigo-600' : 'border-slate-300'}`}>{s}x</button>
        ))}
      </div>
      {perOption && (
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-slate-500">{labels.play_options ?? '🔊'}</span>
          {Object.entries(question.options).map(([k, v]) => (
            <button key={k} type="button" onClick={() => sr.speak(`${k}. ${v}`, voice)}
              className="min-h-10 flex-1 rounded-lg border border-indigo-300 font-semibold text-indigo-700 active:scale-95 dark:border-indigo-500 dark:text-indigo-300">🔊 {k}</button>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * optionState: { A: 'correct'|'picked-wrong'|'dim'|'normal'|'picked' } (null = chưa chấm)
 */
export function QuestionCard({ question, number, xrayOn, engine, picked, optionState, dimOpacity = 0.3, onPick, disabled, hideText, hiddenLabel }) {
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
  const badge = (k) => {
    const st = optionState?.[k] ?? (picked === k ? 'picked' : 'normal')
    return {
      correct: 'bg-emerald-600 text-white',
      'picked-wrong': 'bg-rose-600 text-white',
      picked: 'bg-blue-600 text-white',
    }[st] ?? 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-100'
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
      {/* Thẻ đáp án lớn: cao ≥ 56px, bấm trúng dễ bằng 1 ngón cái. */}
      <div className="grid gap-2.5">
        {Object.entries(question.options).map(([k, v]) => (
          <button key={k} type="button" disabled={disabled} onClick={() => onPick?.(k)}
            style={optionState?.[k] === 'dim' ? { opacity: dimOpacity } : undefined}
            className={`flex min-h-14 w-full touch-manipulation select-none items-center gap-3 rounded-2xl border-2 px-3 py-3 text-left text-base leading-snug shadow-sm transition ${style(k)} ${disabled ? 'cursor-default' : 'active:scale-[0.98]'}`}>
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-full text-base font-bold ${badge(k)}`}>{k}</span>
            <span className="min-w-0 flex-1 break-words">{v && !hideText ? <Marked segments={oSegs?.[k]} fallback={v} /> : <span className="text-slate-400">{hiddenLabel ?? `(nghe đáp án ${k})`}</span>}</span>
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
