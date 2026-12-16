// 🔊 100 Âm Thanh Sống Còn (Cho Người Điếc Tiếng Anh) – mục trên Trang chủ.
// Bảng 3 cột [Từ tiếng Anh | Nghe ra âm tiếng Việt | Nghĩa ngắn]. Chạm vào dòng nào ➔ máy đọc chữ đó ngay.
// Dữ liệu: data/survival_sounds_100.json · cấu hình: config.home.survival_sounds.
import { useState } from 'react'

export default function SurvivalSounds({ config, engine, labels, sounds = [] }) {
  const cfg = config.home?.survival_sounds ?? {}
  const ve = engine.neural_voice_engine
  const speeds = config.audio?.speed_options ?? [0.65, 0.75, 1]
  const [all, setAll] = useState(false)
  const [rate, setRate] = useState(cfg.speak_rate ?? 0.75)
  const [on, setOn] = useState(null)
  if (cfg.enabled === false || !sounds.length) return null
  const list = all ? sounds : sounds.slice(0, cfg.show_first ?? 12)
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

  const speak = (e) => {
    setOn(e.w)
    if (!canSpeak) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(e.w)
    const pick = ve?.pickVoice ? ve.pickVoice('US', 'woman', ve.settings?.accents) : null
    u.lang = pick?.lang ?? 'en-US'
    if (pick?.voice) u.voice = pick.voice
    u.rate = rate
    u.onend = () => setOn((w) => (w === e.w ? null : w))
    window.speechSynthesis.speak(u)
  }

  return (
    <section className="rounded-2xl border-2 border-sky-500 bg-white p-3 shadow-sm dark:bg-slate-800">
      <h2 className="text-lg font-black leading-tight">{cfg.title}</h2>
      {cfg.hint && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{cfg.hint}</p>}
      <div className="mt-2 flex gap-1.5">
        {speeds.map((s) => (
          <button key={s} type="button" onClick={() => setRate(s)} aria-pressed={s === rate}
            className={`min-h-12 flex-1 rounded-lg text-sm font-bold active:scale-95 ${s === rate ? 'bg-amber-400 text-slate-900' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-100'}`}>
            {config.audio?.speed_labels?.[String(s)] ?? `${s}x`}
          </button>
        ))}
      </div>
      <table className="mt-2 w-full table-fixed border-collapse text-left">
        <thead>
          <tr className="text-xs uppercase text-slate-500">
            <th className="w-[34%] py-1 pl-1">{labels.sounds_col_en}</th>
            <th className="w-[36%] py-1">{labels.sounds_col_say}</th>
            <th className="py-1">{labels.sounds_col_vi}</th>
          </tr>
        </thead>
        <tbody>
          {list.map((e) => (
            <tr key={e.w} role="button" tabIndex={0} onClick={() => speak(e)} onKeyDown={(ev) => { if (ev.key === 'Enter') speak(e) }}
              className={`cursor-pointer border-t border-slate-100 align-top active:bg-sky-100 dark:border-slate-700 dark:active:bg-sky-900/40 ${on === e.w ? 'bg-sky-50 dark:bg-sky-900/40' : ''}`}>
              <td className="break-words py-2.5 pl-1 text-base font-bold text-[#1d3b6e] dark:text-blue-300">{on === e.w ? '🔊 ' : ''}{e.w}</td>
              <td className="break-words py-2.5 text-base font-semibold text-amber-700 dark:text-amber-300">{e.say}</td>
              <td className="break-words py-2.5 text-sm">{e.vi}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {sounds.length > (cfg.show_first ?? 12) && (
        <button type="button" onClick={() => setAll(!all)} className="mt-2 min-h-12 w-full rounded-lg bg-sky-600 font-bold text-white active:scale-95">
          {all ? labels.sounds_less : `${labels.sounds_more} (${sounds.length})`}
        </button>
      )}
    </section>
  )
}
