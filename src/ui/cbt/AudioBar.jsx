// Trình phát âm thanh của phòng thi: ưu tiên file audio_url, không có ➔ giọng máy đa vùng (neuralVoiceEngine).
import { useEffect, useMemo, useRef, useState } from 'react'
import { mediaUrl } from '../../core/media.js'
import { fill } from '../common.jsx'

export function voiceReady(engine) {
  return !!engine.neural_voice_engine?.available?.()
}

/** Câu / nhóm có nghe được không (file âm thanh hoặc giọng máy). */
export const canListen = (engine, questions, group) =>
  !!(group?.audio_url || questions.some((q) => q.audio_url) || voiceReady(engine))

export default function AudioBar({ questions, group, engine, labels, rate, accent, autoPlay, playKey, slowRate = 0.75 }) {
  const ve = engine.neural_voice_engine
  const url = group?.audio_url ?? questions.find((q) => q.audio_url)?.audio_url ?? null
  const audioRef = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [line, setLine] = useState(-1)
  const script = useMemo(() => (ve ? ve.buildScript(questions, group) : []), [ve, questions, group])
  const opts = useMemo(() => ({
    rate, accent, seed: questions[0]?.id, accents: ve?.settings?.accents, narrator: ve?.settings?.narrator_gender,
  }), [rate, accent, questions, ve])
  const people = useMemo(() => (ve ? ve.describe(script, opts) : []), [ve, script, opts])

  // speed: tốc độ riêng cho lần phát này (vd nút 🐢 nghe chậm 0.75x), không đổi tốc độ chung.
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
    ve.speakScript(script, { ...opts, rate: r, onLine: (i) => setLine(i), onEnd: () => { setPlaying(false); setLine(-1) } })
  }
  const stop = () => {
    if (url) { audioRef.current?.pause?.(); return }
    ve?.stop()
    setPlaying(false)
    setLine(-1)
  }

  useEffect(() => { if (audioRef.current) audioRef.current.playbackRate = rate }, [rate, url])
  useEffect(() => {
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
        <button type="button" onClick={() => play(slowRate)} className="min-h-12 w-full rounded-lg bg-amber-400 px-3 font-semibold text-slate-900 active:scale-95">🐢 {fill(labels.cbt_slow, { r: slowRate })}</button>
      </div>
    )
  }
  if (!ve || !ve.available()) return <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">{labels.cbt_no_voice}</p>
  const acc = ve.settings?.accents ?? {}
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 p-2 dark:border-slate-600 dark:bg-slate-800">
      <button type="button" onClick={() => (playing ? stop() : play())}
        className={`min-h-12 rounded-lg px-4 font-semibold text-white active:scale-95 ${playing ? 'bg-rose-600' : 'bg-[#1d3b6e]'}`}>
        {playing ? labels.cbt_stop : line === -1 && !playing ? labels.cbt_play : labels.cbt_replay}
      </button>
      {!playing && (
        <button type="button" onClick={() => play(slowRate)} className="min-h-12 rounded-lg bg-amber-400 px-3 font-semibold text-slate-900 active:scale-95">🐢 {fill(labels.cbt_slow, { r: slowRate })}</button>
      )}
      <div className="flex min-w-0 flex-1 flex-wrap gap-1 text-xs">
        {people.map((p, i) => (
          <span key={i} className="rounded-full bg-white px-2 py-1 font-semibold text-slate-700 shadow-sm dark:bg-slate-700 dark:text-slate-100">
            {acc[p.accent]?.flag ?? ''} {p.accent} · {p.gender === 'woman' ? 'Woman' : 'Man'}
          </span>
        ))}
        <span className="rounded-full px-2 py-1 text-slate-500">{rate}x</span>
      </div>
      {playing && <span className="flex h-4 items-end gap-0.5" aria-hidden>{[0, 1, 2, 3].map((i) => <span key={i} className="eq-bar w-1 rounded bg-emerald-500" style={{ animationDelay: `${i * 0.12}s` }} />)}</span>}
    </div>
  )
}
