// Đọc lần lượt một dãy chữ bằng giọng máy, nghỉ gapMs giữa 2 chữ, báo onItem(i) đúng lúc chữ thứ i bắt đầu vang lên.
// Dùng cho: 🔊 Nghe Tự Động Lần Lượt (Tab Luyện Tai), 🔁 Nghe luân phiên cặp chữ, 🐢 Nghe Tách Từng Từ Khóa.
// Máy không có giọng đọc ➔ vẫn chạy thẻ chữ theo nhịp (ước lượng thời gian) để người học nhìn được.
// items: [{ text, gender? ('man' | 'woman') }] · opts: { rate, gapMs, ve (neural_voice_engine), accent, onItem, onEnd }
export function speakSequence(items = [], opts = {}) {
  const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
  const rate = opts.rate ?? 0.75
  const gap = opts.gapMs ?? 800
  let stopped = false
  let timer = null
  let guard = null
  let i = 0
  const clear = () => { clearTimeout(timer); clearTimeout(guard) }
  const advance = () => {
    clear()
    if (stopped) return
    i++
    timer = setTimeout(step, gap)
  }
  function step() {
    if (stopped) return
    if (i >= items.length) { opts.onEnd?.(); return }
    const it = items[i]
    opts.onItem?.(i, it)
    const estimate = Math.max(900, (String(it.text).length * 110) / rate)
    if (!synth) { guard = setTimeout(advance, estimate); return }
    const u = new SpeechSynthesisUtterance(it.text)
    const pick = opts.ve?.pickVoice ? opts.ve.pickVoice(opts.accent ?? 'US', it.gender ?? 'woman', opts.ve.settings?.accents) : null
    u.lang = pick?.lang ?? 'en-US'
    if (pick?.voice) u.voice = pick.voice
    if (pick?.pitch) u.pitch = pick.pitch
    u.rate = rate
    let done = false
    const finish = () => { if (!done) { done = true; advance() } }
    u.onend = finish
    u.onerror = finish
    // Một số trình duyệt quên báo onend ➔ tự sang chữ kế tiếp sau thời gian ước lượng ×2.
    guard = setTimeout(finish, estimate * 2 + 1500)
    synth.speak(u)
  }
  synth?.cancel()
  step()
  return () => { stopped = true; clear(); synth?.cancel() }
}

/** Đọc ngay 1 chữ (huỷ chữ đang đọc). */
export function speakOne(text, opts = {}) {
  return speakSequence([{ text, gender: opts.gender }], { ...opts, gapMs: 0 })
}
