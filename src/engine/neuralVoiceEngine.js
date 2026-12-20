// Multi-Accent Prosody Simulator
// Điều phối giọng đọc bản ngữ theo chuẩn ETS: Mỹ (US), Anh (UK), Úc (AU), Canada (CA);
// tách giọng Nam (Man) / Nữ (Woman); 3 tốc độ 0.85x · 1.0x · 1.15x (config.audio.speed_options).
// Dùng giọng có sẵn trong máy (Web Speech API). Máy thiếu giọng của 1 vùng ➔ lấy giọng tiếng Anh gần nhất,
// chỉnh cao độ (pitch) để vẫn phân biệt được Nam / Nữ.
// Hội thoại "M: ... / W: ..." được đọc lần lượt từng lượt lời, mỗi người 1 giọng + 1 vùng khác nhau.

const FEMALE = /female|woman|samantha|zira|aria|jenny|karen|moira|tessa|serena|victoria|susan|hazel|libby|sonia|natasha|clara|catherine|olivia|emma|ava|allison|fiona|kate|linda|heather|nicole/i
const MALE = /\bmale\b|\bman\b|daniel|david|mark|alex|fred|guy|ryan|thomas|oliver|george|william|james|liam|brian|arthur|aaron|tom|lee|rishi|gordon/i

export const ACCENTS_DEFAULT = {
  US: { lang: 'en-US', flag: '🇺🇸' },
  UK: { lang: 'en-GB', flag: '🇬🇧' },
  AU: { lang: 'en-AU', flag: '🇦🇺' },
  CA: { lang: 'en-CA', flag: '🇨🇦' },
}

export const available = () => typeof window !== 'undefined' && 'speechSynthesis' in window

let voiceCache = []
export function voices() {
  if (!available()) return []
  const v = window.speechSynthesis.getVoices()
  if (v.length) voiceCache = v
  return voiceCache
}
if (available()) window.speechSynthesis.onvoiceschanged = () => { voices() }

const norm = (lang = '') => lang.replace('_', '-').toLowerCase()

/** Chọn giọng cho (vùng, giới). Trả { voice, lang, pitch, exact }. */
export function pickVoice(accent = 'US', gender = 'narrator', accents = ACCENTS_DEFAULT) {
  const lang = (accents[accent] ?? ACCENTS_DEFAULT.US).lang
  const all = voices().filter((v) => norm(v.lang).startsWith('en'))
  const sameLang = all.filter((v) => norm(v.lang) === lang.toLowerCase())
  const wantF = gender === 'woman'
  const byGender = (list) => list.find((v) => (wantF ? FEMALE.test(v.name) : MALE.test(v.name) && !FEMALE.test(v.name)))
  const voice = byGender(sameLang) ?? byGender(all) ?? sameLang[0] ?? all[0] ?? null
  const genderOk = voice && (wantF ? FEMALE.test(voice.name) : !FEMALE.test(voice.name))
  // Không có giọng đúng giới ➔ chỉnh cao độ để tai vẫn phân biệt
  const pitch = genderOk || gender === 'narrator' ? 1 : wantF ? 1.25 : 0.8
  return { voice, lang, pitch, exact: !!voice && norm(voice.lang) === lang.toLowerCase() }
}

/** Tách lời thoại thành từng lượt: "M: ..." ➔ man, "W: ..." ➔ woman, còn lại ➔ narrator. */
export function parseScript(text = '', fallback = 'narrator') {
  const out = []
  for (const raw of String(text).split(/\n+/)) {
    const line = raw.trim()
    if (!line) continue
    const m = line.match(/^(M|W|Man|Woman|M\d|W\d)\s*[:：]\s*(.*)$/i)
    if (m) out.push({ speaker: /^w/i.test(m[1]) ? 'woman' : 'man', who: m[1].toUpperCase(), text: m[2] })
    else if (out.length && out.at(-1).speaker !== fallback && !/^\(/.test(line)) out.at(-1).text += ' ' + line
    else out.push({ speaker: fallback, who: fallback, text: line })
  }
  return out
}

const hash = (s = '') => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

/** Gán vùng giọng cho từng người nói: cố định theo seed (id câu), 2 người liền kề không trùng vùng. */
export function assignAccents(seed, whoList = [], order = ['US', 'UK', 'AU', 'CA'], forced = null) {
  const start = hash(seed) % order.length
  const map = {}
  let i = 0
  for (const who of whoList) {
    if (map[who]) continue
    map[who] = forced ?? order[(start + i) % order.length]
    i++
  }
  return map
}

/**
 * Kịch bản đọc cho 1 màn hình câu hỏi:
 *  P1: người dẫn đọc 4 câu (A)…(D)  ·  P2: người hỏi đọc câu hỏi, người kia đọc (A)(B)(C)
 *  P3/P4: đọc nguyên hội thoại / bài nói, rồi đọc các câu hỏi in trên đề.
 */
export function buildScript(questions = [], group = null) {
  const q = questions[0]
  if (!q) return []
  const part = Number(q.part)
  const g = q.speaker_gender && q.speaker_gender !== 'narrator' ? q.speaker_gender : part === 2 ? 'woman' : 'man'
  const other = g === 'woman' ? 'man' : 'woman'
  const lettered = (opts) => Object.entries(opts ?? {}).map(([k, v]) => `(${k}) ${v}`)
  if (part === 1) {
    const lines = Object.entries(q.options ?? {}).map(([k, v]) => ({ speaker: g, who: 'N', text: `(${k}) ${v}` }))
    return [{ speaker: g, who: 'N', text: q.number ? `Number ${q.number}. Look at the picture marked number ${q.number} in your test book.` : 'Look at the picture.' }, ...lines]
  }
  if (part === 2) {
    const stem = q.question_text || q.transcript?.split('(A)')[0] || ''
    return [
      { speaker: g, who: 'Q', text: q.number ? `Number ${q.number}. ${stem}` : stem },
      ...lettered(q.options).map((t) => ({ speaker: other, who: 'R', text: t })),
    ]
  }
  const body = group?.passages?.join('\n') ?? group?.passage ?? q.transcript ?? ''
  const fallback = group?.speakers?.[0] ?? 'narrator'
  const lines = parseScript(body, fallback === 'narrator' ? 'man' : fallback)
  const asks = questions.map((x) => ({ speaker: 'narrator', who: 'N', text: `${x.number ? `${x.number}. ` : ''}${x.question_text}` }))
  return [...lines, ...asks]
}

let token = 0
export const stop = () => { token++; if (available()) window.speechSynthesis.cancel() }

/**
 * Đọc kịch bản. opts: { rate, accent ('mix' | 'US'...), seed, accents, onLine(i), onEnd() }.
 * Trả về hàm dừng.
 */
export function speakScript(lines = [], opts = {}) {
  if (!available() || !lines.length) { opts.onEnd?.(); return () => {} }
  stop()
  const my = ++token
  const accents = opts.accents ?? ACCENTS_DEFAULT
  const order = Object.keys(accents)
  const forced = opts.accent && opts.accent !== 'mix' ? opts.accent : null
  const map = assignAccents(opts.seed ?? lines[0].text, lines.map((l) => l.who), order, forced)
  let ended = false
  const finish = () => {
    if (!ended && token === my) {
      ended = true
      opts.onEnd?.()
    }
  }
  lines.forEach((l, i) => {
    const gender = l.speaker === 'narrator' ? (opts.narrator ?? 'man') : l.speaker
    const pick = pickVoice(map[l.who] ?? 'US', gender, accents)
    const u = new SpeechSynthesisUtterance(l.text)
    u.lang = pick.lang
    if (pick.voice) u.voice = pick.voice
    u.rate = opts.rate ?? 1
    u.pitch = pick.pitch
    u.onstart = () => { if (token === my) opts.onLine?.(i, { accent: map[l.who], gender }) }
    u.onerror = () => finish()
    if (i === lines.length - 1) u.onend = () => finish()
    window.speechSynthesis.speak(u)
  })
  return stop
}

/** Vùng giọng + giới của người nói đầu tiên (để hiện nhãn 🇺🇸 Man). */
export function describe(lines = [], opts = {}) {
  const accents = opts.accents ?? ACCENTS_DEFAULT
  const forced = opts.accent && opts.accent !== 'mix' ? opts.accent : null
  const map = assignAccents(opts.seed ?? lines[0]?.text, lines.map((l) => l.who), Object.keys(accents), forced)
  const seen = new Map()
  for (const l of lines) if (!seen.has(l.who)) seen.set(l.who, { accent: map[l.who], gender: l.speaker === 'narrator' ? (opts.narrator ?? 'man') : l.speaker })
  return [...seen.values()]
}
