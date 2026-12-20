// Trình phát âm thanh của phòng thi: ưu tiên file audio_url, không có ➔ giọng máy đa vùng (neuralVoiceEngine).
// V7.0 Chữa Điếc: 3 nút tốc độ 0.65x / 0.75x / 1.0x (config.audio.speed_options, bấm là phát luôn ở tốc độ đó)
//       + 🔁 Nghe lặp lại câu này (đọc lại đúng câu vừa nghe, chưa nghe thì đọc cả màn).
import { useEffect, useMemo, useRef, useState } from 'react'
import { mediaUrl } from '../../core/media.js'

export function voiceReady(engine) {
  return !!engine.neural_voice_engine?.available?.()
}

/** Câu / nhóm có nghe được không (file âm thanh hoặc giọng máy). */
export const canListen = (engine, questions, group) =>
  !!(group?.audio_url || questions.some((q) => q.audio_url) || voiceReady(engine))

export default function AudioBar({ questions, group, engine, labels, rate, accent, autoPlay, playKey, speeds = [0.65, 0.75, 1], speedLabels = {}, onRate }) {
  const ve = engine.neural_voice_engine
  const url = group?.audio_url ?? questions.find((q) => q.audio_url)?.audio_url ?? null
  const audioRef = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [line, setLine] = useState(-1)
  const lastLine = useRef(-1)
  const finishedRef = useRef(false)
  const script = useMemo(() => (ve ? ve.buildScript(questions, group) : []), [ve, questions, group])
  const opts = useMemo(() => ({
    rate, accent, seed: questions[0]?.id, accents: ve?.settings?.accents, narrator: ve?.settings?.narrator_gender,
  }), [rate, accent, questions, ve])
  const people = useMemo(() => (ve ? ve.describe(script, opts) : []), [ve, script, opts])

  // speed: tốc độ riêng cho lần phát này, gọi đồng bộ trong sự kiện bấm nút để iOS Safari không chặn tiếng.
  const play = (speed) => {
    const r = typeof speed === 'number' ? speed : rate
    if (url) {
      const a = audioRef.current
      if (a) { a.playbackRate = r; a.currentTime = 0; a.play?.().catch(() => {}) }
      return
    }
    if (!ve) return
    ve.stop()
    setPlaying(true)
    lastLine.current = -1
    finishedRef.current = false
    ve.speakScript(script, {
      ...opts,
      rate: r,
      onLine: (i) => { setLine(i); lastLine.current = i },
      onEnd: () => { setPlaying(false); setLine(-1); finishedRef.current = true },
    })
  }
  // 🔁 đọc lại đúng câu vừa nghe; riêng Part 1/2 khi đã đọc xong cả câu ➔ phát lại từ đầu thay vì chỉ đọc câu cuối (D/C).
  const repeatLine = () => {
    if (url) { play(); return }
    if (!ve) return
    const part = Number(questions[0]?.part)
    const i = lastLine.current
    if (i < 0 || !script[i] || ((part === 1 || part === 2) && finishedRef.current)) { play(); return }
    ve.stop()
    setPlaying(true)
    finishedRef.current = false
    const map = ve.assignAccents(opts.seed ?? script[0].text, script.map((l) => l.who), Object.keys(opts.accents ?? ve.ACCENTS_DEFAULT ?? { US: 1 }), opts.accent && opts.accent !== 'mix' ? opts.accent : null)
    ve.speakScript([script[i]], {
      ...opts,
      accent: map[script[i].who] ?? opts.accent,
      onLine: () => setLine(i),
      onEnd: () => { setPlaying(false); setLine(-1) },
    })
  }
  const pickSpeed = (s) => { onRate?.(s); play(s) }
  const speedLabel = (s) => speedLabels[String(s)] ?? `${s}x`
  const speedRow = (
    <div className="flex flex-wrap items-center gap-1.5">
      {speeds.map((s) => (
        <button key={s} type="button" onClick={() => pickSpeed(s)} aria-pressed={s === rate}
          className={`min-h-12 flex-1 rounded-lg px-2 text-sm font-bold active:scale-95 ${s === rate ? 'bg-amber-400 text-slate-900' : 'bg-white text-slate-700 ring-1 ring-slate-300 dark:bg-slate-700 dark:text-slate-100 dark:ring-slate-600'}`}>
          {speedLabel(s)}
        </button>
      ))}
      <button type="button" onClick={repeatLine} className="min-h-12 basis-full rounded-lg bg-sky-600 px-3 text-sm font-bold text-white active:scale-95 sm:basis-auto">{labels.repeat_line}</button>
    </div>
  )
  const stop = () => {
    if (url) { audioRef.current?.pause?.(); return }
    ve?.stop()
    setPlaying(false)
    setLine(-1)
  }

  useEffect(() => { if (audioRef.current) audioRef.current.playbackRate = rate }, [rate, url])
  useEffect(() => {
    lastLine.current = -1
    finishedRef.current = false
    if (autoPlay) {
      const t = setTimeout(play, 350)
      return () => { clearTimeout(t); ve?.stop() }
    }
    return () => ve?.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playKey])

  if (url) {
    return (
      <div className="space-y-2">
        <audio ref={audioRef} controls src={mediaUrl(url)} autoPlay={autoPlay} className="w-full" />
        {speedRow}
      </div>
    )
  }
  if (!ve || !ve.available()) return <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">{labels.cbt_no_voice}</p>
  const acc = ve.settings?.accents ?? {}
  return (
    <div className="space-y-2 rounded-xl border border-slate-300 bg-slate-50 p-2 dark:border-slate-600 dark:bg-slate-800">
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => (playing ? stop() : play())}
        className={`min-h-12 rounded-lg px-4 font-semibold text-white active:scale-95 ${playing ? 'bg-rose-600' : 'bg-[#1d3b6e]'}`}>
        {playing ? labels.cbt_stop : labels.cbt_play}
      </button>
      <div className="flex min-w-0 flex-1 flex-wrap gap-1 text-xs">
        {people.map((p, i) => (
          <span key={i} className="rounded-full bg-white px-2 py-1 font-semibold text-slate-700 shadow-sm dark:bg-slate-700 dark:text-slate-100">
            {acc[p.accent]?.flag ?? ''} {p.accent} · {p.gender === 'woman' ? 'Nữ' : 'Nam'}
          </span>
        ))}
        <span className="rounded-full px-2 py-1 text-slate-500">{rate}x</span>
      </div>
      {playing && <span className="flex h-4 items-end gap-0.5" aria-hidden>{[0, 1, 2, 3].map((i) => <span key={i} className="eq-bar w-1 rounded bg-emerald-500" style={{ animationDelay: `${i * 0.12}s` }} />)}</span>}
    </div>
    {speedRow}
    </div>
  )
}
