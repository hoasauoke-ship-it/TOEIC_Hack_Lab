// Giọng đọc của máy (Web Speech API).
// iPhone Safari chỉ cho phát tiếng khi speak() chạy NGAY trong onClick ➔ không await, không setTimeout trước speak().
const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
export const hasVoice = !!synth

const FEMALE = /female|samantha|zira|aria|jenny|karen|moira|tessa|serena|victoria|susan|hazel|libby|sonia|natasha|catherine|ava|allison|kate/i
const MALE = /\bmale\b|daniel|david|mark|alex|guy|ryan|oliver|george|james|liam|arthur|aaron|gordon|rishi/i
// Giọng đùa có sẵn trên iPhone / Mac: nghe méo, không dùng để luyện.
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|fred|good news|jester|junior|kathy|organ|ralph|superstar|trinoids|whisper|wobble|zarvox|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley/i

let voices = []
const loadVoices = () => { voices = synth.getVoices().filter((v) => /^en/i.test(v.lang) && !NOVELTY.test(v.name)) }
if (synth) {
  loadVoices()
  synth.addEventListener?.('voiceschanged', loadVoices)
}

function pickVoice(speaker) {
  const want = speaker === 'woman' ? FEMALE : MALE
  const us = voices.filter((v) => /^en[-_]us/i.test(v.lang))
  const hit = us.find((v) => want.test(v.name)) ?? voices.find((v) => want.test(v.name))
  // Máy không có giọng đúng người nói ➔ chỉnh cao độ để tai vẫn phân biệt 2 người.
  return { voice: hit ?? us[0] ?? voices[0] ?? null, pitch: hit ? 1 : speaker === 'woman' ? 1.2 : 0.85 }
}

/** "W: ... / M: ..." ➔ [{ speaker, text }]. Không có nhãn ➔ 1 người nói. */
export function parseTalk(passage) {
  return passage.split('\n').filter((l) => l.trim()).map((line) => {
    const m = line.match(/^([MW])\d?:\s*(.*)$/)
    return m ? { speaker: m[1] === 'W' ? 'woman' : 'man', text: m[2] } : { speaker: 'man', text: line }
  })
}
export const sentences = (text) => text.match(/(?:\b(?:Ms|Mr|Mrs|Dr)\.|[AP]\.M\.|\d\.\d|[^.!?])+[.!?]*["”]?\s*/g)?.map((s) => s.trim()).filter(Boolean) ?? [text]

/** Dãy câu cần đọc cho 1 màn luyện. */
export function scriptOf(unit) {
  const q = unit.questions[0]
  const a = q.speaker_gender ?? 'man'
  const b = a === 'man' ? 'woman' : 'man'
  const options = Object.entries(q.options).map(([k, v]) => ({ speaker: unit.part === 2 ? b : a, text: `(${k}) ${v}` }))
  if (unit.part === 1) return options
  if (unit.part === 2) return [{ speaker: a, text: q.question_text }, ...options]
  return parseTalk(unit.group.passage)
}

let run = 0
let keep = [] // giữ tham chiếu: Safari / Chrome dọn mất câu đang đọc thì onend không bao giờ chạy
export function stop() {
  run++
  keep = []
  if (synth && (synth.speaking || synth.pending)) synth.cancel()
}

/** Đọc ngay. lines: [{ speaker, text }]. */
export function speak(lines, rate, onEnd) {
  if (!synth) return
  stop()
  const mine = run
  const parts = lines.flatMap((l) => sentences(l.text).map((text) => ({ ...l, text })))
  keep = parts.map((l) => {
    const u = new SpeechSynthesisUtterance(l.text)
    const { voice, pitch } = pickVoice(l.speaker)
    u.lang = voice?.lang ?? 'en-US'
    if (voice) u.voice = voice
    u.rate = rate
    u.pitch = pitch
    return u
  })
  const done = () => { if (run === mine) onEnd?.() }
  keep.at(-1).onend = done
  keep.forEach((u) => { u.onerror = done })
  synth.resume()
  keep.forEach((u) => synth.speak(u))
}
