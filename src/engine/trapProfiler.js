// DVP – Distractor Vulnerability Profiling
// Gắn nhãn loại bẫy cho từng đáp án sai rồi đo tỷ lệ "sập" của người học theo từng loại:
//   repeat_sound       Bẫy lặp âm      – đáp án lặp lại đúng chữ đã nghe / đã đọc
//   homophone          Bẫy đồng âm     – chữ phát âm / mặt chữ gần giống (report ↔ reporter, walk ↔ work)
//   wrong_ending       Bẫy sai đuôi từ – cùng gốc chữ, khác đuôi (-tion / -ive / -ly ...)
//   time_shift         Bẫy đổi thời gian – lệch mốc thời gian (yesterday ↔ tomorrow, will ↔ -ed)
//   outside_inference  Bẫy suy diễn ngoài bài – nội dung không có trong tranh / bài
// Ưu tiên nhãn ghi sẵn trong dữ liệu (q.trap_types), thiếu thì tự đoán bằng mặt chữ.

export const TRAP_TYPES = ['repeat_sound', 'homophone', 'wrong_ending', 'time_shift', 'outside_inference']

const STOP = new Set('the a an of to in on at for and or but is are was were be been being it its this that these those with from by as i you he she we they my your his her our their me him us them do does did have has had will would can could should may might not no yes so if then than there here what who where when why how which about into out up down just all any some more most very also please'.split(' '))
const TIME_WORDS = ['yesterday', 'tomorrow', 'today', 'tonight', 'ago', 'already', 'yet', 'last', 'next', 'soon', 'later', 'recently', 'will', 'was', 'were', 'has', 'have', 'had', 'did', 'since', 'until', 'previously', 'currently']

const words = (s = '') => (String(s).toLowerCase().match(/[a-z][a-z'’-]*/g) ?? []).map((w) => w.replace(/['’]s$/, ''))
const content = (s) => words(s).filter((w) => w.length >= 3 && !STOP.has(w))
const timeSet = (s) => new Set(words(s).filter((w) => TIME_WORDS.includes(w) || /ed$/.test(w)))

function sharedPrefix(a, b) {
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  return i
}

/** 2 chữ "gần âm/mặt chữ": cùng 4 chữ cái đầu nhưng không trùng hẳn, hoặc nằm trong cặp gần âm của config. */
function nearSound(a, b, pairs) {
  if (a === b) return false
  if (pairs.some(([x, y]) => (a === x && b === y) || (a === y && b === x))) return true
  return Math.min(a.length, b.length) >= 4 && sharedPrefix(a, b) >= 4
}

const stemOf = (s) => String(s).trim().toLowerCase()
const singleWord = (s) => /^[\p{L}-]+$/u.test(String(s).trim())

/** Văn bản người học đã nghe/đọc trước khi chọn (câu hỏi, transcript, bài đọc, mô tả tranh). */
function sourceText(q, group) {
  const stem = Number(q.part) === 2 ? (q.transcript?.split('(A)')[0] ?? q.question_text) : q.question_text
  const passage = group?.passages?.join('\n') ?? group?.passage ?? ''
  return [stem, passage, Number(q.part) === 1 ? q.scene_desc_en ?? '' : ''].join('\n')
}

/** Đoán loại bẫy của 1 đáp án sai. */
export function classifyDistractor(q, key, group = null, cfg = {}) {
  if (key === q.correct_answer) return null
  const given = q.trap_types?.[key]
  if (given && TRAP_TYPES.includes(given)) return given
  const opt = String(q.options?.[key] ?? '')
  const right = String(q.options?.[q.correct_answer] ?? '')
  const part = Number(q.part)
  const pairs = cfg.near_sound_pairs ?? []

  // Part 5–6: cùng gốc khác đuôi / lệch thời gian
  if (part === 5 || part === 6) {
    const opts = Object.values(q.options ?? {})
    const ow = words(opt), rw = words(right)
    const timeMark = (ws) => ws.some((w) => TIME_WORDS.includes(w) || /ed$/.test(w))
    const core = (ws) => ws.filter((w) => !TIME_WORDS.includes(w))
    const co = core(ow), cr = core(rw)
    const sameRoot = co.length && cr.length && sharedPrefix(co.at(-1), cr.at(-1)) >= 3
    if (opts.every(singleWord) && Math.min(...opts.map((o) => sharedPrefix(stemOf(o), stemOf(opts[0])))) >= 3) {
      // cùng gốc: lệch -ed / -ing ➔ đổi thời gian, còn lại ➔ sai đuôi từ
      const tense = (w) => /(ed|ing)$/.test(w)
      return tense(ow[0]) !== tense(rw[0]) && (/ed$/.test(ow[0]) || /ed$/.test(rw[0])) ? 'time_shift' : 'wrong_ending'
    }
    if (sameRoot && (timeMark(ow) || timeMark(rw)) && ow.join(' ') !== rw.join(' ')) return 'time_shift'
    if (sameRoot) return 'wrong_ending'
    if (ow.length === 1 && rw.length === 1 && nearSound(ow[0], rw[0], pairs)) return 'homophone'
    return 'outside_inference'
  }

  const src = content(sourceText(q, group))
  const srcSet = new Set(src)
  const optWords = content(opt)
  // Lệch thời gian: đáp án có mốc thời gian khác hẳn câu hỏi / đáp án đúng
  const tOpt = timeSet(opt), tRef = timeSet(sourceText(q, group) + ' ' + right)
  const timeClash = [...tOpt].some((w) => ['yesterday', 'tomorrow', 'ago', 'last', 'next', 'already', 'yet'].includes(w) && !tRef.has(w))
  // Lặp âm: đáp án lặp đúng chữ đã nghe / đã đọc (ưu tiên hơn lệch thời gian – tai bị kéo bởi chữ lặp trước)
  const echo = optWords.filter((w) => srcSet.has(w) && !content(right).includes(w))
  if (echo.length >= (part >= 3 ? 2 : 1)) return 'repeat_sound'
  if (timeClash) return 'time_shift'
  // Đồng âm / gần âm
  if (optWords.some((w) => src.some((s) => nearSound(w, s, pairs)))) return 'homophone'
  if (part >= 3 && echo.length === 1) return 'repeat_sound'
  return 'outside_inference'
}

/** Nhãn bẫy cho mọi đáp án sai của 1 câu ➔ { A: 'repeat_sound', ... } */
export function distractorMap(q, group, cfg) {
  const out = {}
  for (const k of Object.keys(q.options ?? {})) {
    const t = classifyDistractor(q, k, group, cfg)
    if (t) out[k] = t
  }
  return out
}

/**
 * Hồ sơ điểm yếu theo loại bẫy, từ nhật ký làm bài (mỗi dòng có exposed: [loại bẫy có mặt], trap: loại đã sập).
 * Tỷ lệ sập làm mượt Beta(1, 3): rate = (sập + 1) / (gặp + 4).
 */
export function profile(cfg, attempts = []) {
  const stat = Object.fromEntries(TRAP_TYPES.map((t) => [t, { type: t, exposed: 0, fell: 0 }]))
  for (const a of attempts.slice(-(cfg?.recent_window ?? 500))) {
    for (const t of new Set(a.exposed ?? [])) if (stat[t]) stat[t].exposed++
    if (a.trap && stat[a.trap]) stat[a.trap].fell++
  }
  const rows = Object.values(stat).map((s) => ({ ...s, rate: (s.fell + 1) / (s.exposed + 4), raw: s.exposed ? s.fell / s.exposed : null }))
  const minExp = cfg?.min_exposure ?? 3
  const ranked = [...rows].sort((a, b) => b.rate - a.rate)
  const weakest = ranked.find((r) => r.exposed >= minExp && r.fell > 0) ?? null
  return { rows, weakest }
}

/** Gom các câu có chứa loại bẫy cần luyện "kháng thể" (ưu tiên câu có nhiều đáp án mang loại bẫy đó). */
export function antibodyQuestions(cfg, pool, type) {
  return pool.questions
    .map((q) => {
      const g = q.group_id ? pool.groups.get(q.group_id) : null
      const n = Object.values(distractorMap(q, g, cfg)).filter((t) => t === type).length
      return { q, n }
    })
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n || Math.random() - 0.5)
    .map((r) => r.q)
}
