// 🛟 Phao Cứu Sinh (phần Nghe Part 1–4, chỉ khi luyện): hiện song song từng câu
//   tiếng Anh ➔ nghe ra âm Việt (Viet-Sound) ➔ nghĩa tiếng Việt, tô vàng đậm 1–2 từ khoá dễ nghe nhất,
//   mỗi câu có nút 🔊 nghe lại chậm (config.audio.lifebuoy.line_speed).
// Dữ liệu dịch: Part 1/2 ➔ options_vi + question_vi của câu; Part 3/4 ➔ lines_vi của nhóm ([{ en, vi }]).
import { useEffect, useMemo, useRef, useState } from 'react'

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const SPEAKER = { W: 'Nữ', M: 'Nam', W1: 'Nữ 1', W2: 'Nữ 2', M1: 'Nam 1', M2: 'Nam 2' }

/** Các dòng cần hiện: [{ tag, en, vi, speaker }] */
export function buoyLines(questions, group) {
  const q = questions[0]
  if (!q) return []
  const part = Number(q.part)
  if (part === 1 || part === 2) {
    const out = []
    if (part === 2 && q.question_text) out.push({ tag: '❓', en: q.question_text, vi: q.question_vi ?? null, speaker: q.speaker_gender === 'man' ? 'man' : 'woman' })
    for (const [k, v] of Object.entries(q.options ?? {})) {
      if (v) out.push({ tag: k, en: v, vi: q.options_vi?.[k] ?? null, speaker: part === 2 ? (q.speaker_gender === 'man' ? 'woman' : 'man') : (q.speaker_gender === 'woman' ? 'woman' : 'man') })
    }
    return out
  }
  const pairs = group?.lines_vi?.length
    ? group.lines_vi
    : String(group?.passages?.join('\n') ?? group?.passage ?? q.transcript ?? '').split(/\n+/).filter(Boolean).map((en) => ({ en, vi: null }))
  return pairs.map(({ en, vi }) => {
    const m = en.match(/^(M\d?|W\d?)\s*:\s*(.*)$/)
    const vm = vi?.match(/^(Nam \d|Nữ \d|Nam|Nữ)\s*:\s*(.*)$/)
    return {
      tag: m ? SPEAKER[m[1]] ?? m[1] : '🔊',
      en: m ? m[2] : en,
      vi: vm ? vm[2] : vi,
      speaker: m ? (m[1].startsWith('W') ? 'woman' : 'man') : (group?.speakers?.[0] === 'woman' ? 'woman' : 'man'),
    }
  })
}

/** 1–2 từ khoá dễ nghe nhất: ưu tiên xray_keywords có mặt trong lời + có cách đọc bồi; thiếu thì lấy chữ trong 100 Âm Thanh. */
export function easyKeywords(questions, lines, { vs, vietSound, sounds = [], max = 2 }) {
  const all = lines.map((l) => l.en).join(' \n ')
  const inText = (w) => new RegExp(`(^|[^A-Za-z])${esc(w)}(?![A-Za-z])`, 'i').test(all)
  const known = (w) => !vs || w.split(/\s+/).every((x) => vs.sayWord(vietSound, x))
  const cands = [...new Set(questions.flatMap((q) => q.xray_keywords ?? []))]
    .filter((w) => w && w.length >= 3 && !/^(who|what|when|where|why|how|yes|no)$/i.test(w) && inText(w))
    .sort((a, b) => a.split(' ').length - b.split(' ').length || Number(known(b)) - Number(known(a)))
  const out = cands.slice(0, max)
  if (out.length < max) {
    for (const e of [...sounds].sort((a, b) => b.w.length - a.w.length)) {
      if (out.length >= max) break
      if (inText(e.w) && !out.some((o) => o.toLowerCase().includes(e.w.toLowerCase()))) out.push(e.w)
    }
  }
  return out
}

function Marked({ text, words }) {
  if (!words.length) return text
  const re = new RegExp(`(${words.map(esc).join('|')})`, 'gi')
  return text.split(re).map((p, i) => (words.some((w) => w.toLowerCase() === p.toLowerCase())
    ? <mark key={i} className="buoy-hot">{p}</mark>
    : <span key={i}>{p}</span>))
}

function SayLine({ text, vs, vietSound, words }) {
  const toks = vs ? vs.saySentence(vietSound, text) : []
  if (!toks.length) return null
  const hot = new Set(words.flatMap((w) => w.toLowerCase().split(/\s+/)).filter((w) => w.length >= 3))
  return (
    <p className="text-base leading-snug text-amber-800 dark:text-amber-200">
      {toks.map((t, i) => (
        <span key={i}>
          {i > 0 && ' '}
          {hot.has(t.en.toLowerCase())
            ? <mark className="buoy-hot">{t.say}</mark>
            : t.known ? t.say : <i className="text-slate-500">{t.en}</i>}
        </span>
      ))}
    </p>
  )
}

export default function LifeBuoy({ questions, group, engine, labels, vietSound, sounds, settings = {}, accent, onOpen }) {
  const [open, setOpen] = useState(false)
  const boxRef = useRef(null)
  useEffect(() => { if (open) boxRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }) }, [open])
  const vs = engine.viet_sound
  const ve = engine.neural_voice_engine
  const lines = useMemo(() => buoyLines(questions, group), [questions, group])
  const words = useMemo(() => easyKeywords(questions, lines, { vs, vietSound, sounds, max: settings.highlight_max ?? 2 }),
    [questions, lines, vs, vietSound, sounds, settings.highlight_max])
  if (!lines.length) return null

  const speak = (l) => {
    if (!ve?.available?.()) return
    ve.speakScript([{ speaker: l.speaker, who: l.speaker === 'woman' ? 'W' : 'M', text: l.en }], {
      rate: settings.line_speed ?? 0.75, accent: accent && accent !== 'mix' ? accent : 'US', accents: ve.settings?.accents, narrator: ve.settings?.narrator_gender,
    })
  }

  return (
    <div ref={boxRef} className="rounded-xl border-2 border-orange-400 bg-orange-50/60 dark:bg-orange-900/20">
      <button type="button" onClick={() => { setOpen(!open); if (open) ve?.stop?.(); else onOpen?.() }} aria-expanded={open}
        className={`min-h-12 w-full rounded-lg px-3 text-left text-base font-black active:scale-[0.99] ${open ? 'bg-orange-500 text-white' : 'text-orange-700 dark:text-orange-200'}`}>
        {open ? labels.lifebuoy_close : labels.lifebuoy_open}
      </button>
      {open && (
        <div className="space-y-3 p-2">
          <p className="text-xs font-bold uppercase text-slate-500">{labels.lifebuoy_title}</p>
          <p className="text-xs text-slate-600 dark:text-slate-300">{labels.lifebuoy_hint}</p>
          {!!words.length && (
            <p className="flex flex-wrap gap-1.5">
              {words.map((w) => (
                <span key={w} className="rounded-full bg-yellow-300 px-2 py-1 text-sm font-black text-slate-900">
                  {w}{vs ? ` = ${w.split(/\s+/).map((x) => vs.sayWord(vietSound, x) ?? x).join(' ')}` : ''}
                </span>
              ))}
            </p>
          )}
          <ol className="space-y-2">
            {lines.map((l, i) => (
              <li key={i} className="flex gap-2 rounded-lg bg-white p-2 shadow-sm dark:bg-slate-900">
                <button type="button" onClick={() => speak(l)} aria-label="🔊"
                  className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[#1d3b6e] text-lg text-white active:scale-95">🔊</button>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-base font-semibold leading-snug">
                    <span className="mr-1 rounded bg-slate-200 px-1.5 text-xs font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-100">{l.tag}</span>
                    <Marked text={l.en} words={words} />
                  </p>
                  <SayLine text={l.en} vs={vs} vietSound={vietSound} words={words} />
                  <p className="text-base leading-snug text-emerald-800 dark:text-emerald-300">🇻🇳 {l.vi ?? <i className="text-slate-500">{labels.lifebuoy_no_vi}</i>}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}
