// Đọc Part 1–4 bằng giọng máy của trình duyệt khi câu chưa có audio_url.
// Tốc độ lấy từ config.audio.speed_options (0.75 / 0.95). Giọng nam/nữ theo speaker_gender.
export function speak(text, { rate = 0.95, gender = 'narrator' } = {}) {
  if (!('speechSynthesis' in window) || !text) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'en-US'
  u.rate = rate
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'))
  const female = /female|woman|samantha|zira|aria|jenny/i
  const pick = gender === 'woman' ? voices.find((v) => female.test(v.name)) : voices.find((v) => !female.test(v.name))
  if (pick) u.voice = pick
  window.speechSynthesis.speak(u)
}

export const stop = () => window.speechSynthesis?.cancel()

// Trình duyệt có đọc được không (không đọc được ➔ không ẩn chữ đáp án, tránh câu hỏi "câm").
export const available = () => typeof window !== 'undefined' && 'speechSynthesis' in window
