// 🆘 "Cứu tôi câu này" – gợi ý 3 nấc TRƯỚC khi chọn đáp án (chỉ ở chế độ luyện, không có trong phòng thi):
//   Nấc 1: khoanh sáng đúng 1 từ mỏ neo cần nhìn trên đề (lấy từ xray_keywords, ưu tiên chữ có trên màn hình).
//   Nấc 2: gạch bỏ giúp đáp án sai (4 đáp án ➔ bỏ 2; Part 2 có 3 đáp án ➔ bỏ 1) ➔ còn 50/50.
//   Nấc 3: hiện nghĩa tiếng Việt (kèm đọc bồi) các từ khoá chính.
// Hàm thuần, không React.

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const has = (text, w) => !!text && !!w && new RegExp(`(^|[^A-Za-z])${esc(w)}(?![A-Za-z])`, 'i').test(text)

/**
 * Chỗ xuất hiện của từ khoá gần chỗ trống "-------" nhất (không có chỗ trống ➔ lần xuất hiện đầu).
 * Trả { word, index } – index = vị trí ký tự để chỉ khoanh ĐÚNG 1 chỗ trên màn hình.
 */
function nearest(text, words, blankNo = 0) {
  if (!text) return null
  let blank = -1
  for (let i = 0; i <= blankNo; i++) {
    const next = text.indexOf('-------', blank + 1)
    if (next < 0) break
    blank = next
  }
  let best = null
  words.forEach((w, order) => {
    for (const m of text.matchAll(new RegExp(`(^|[^A-Za-z])(${esc(w)})(?![A-Za-z])`, 'gi'))) {
      const at = m.index + m[1].length
      const dist = blank < 0 ? at : Math.min(Math.abs(at + w.length - blank), Math.abs(at - (blank + 7)))
      const score = dist * 10 + order
      if (!best || score < best.score) best = { word: text.slice(at, at + w.length), index: at, score }
      if (blank < 0) break
    }
  })
  return best ? { word: best.word, index: best.index } : null
}

/**
 * Từ mỏ neo của câu. Trả { word, where: 'question' | 'passage' | 'options' | 'audio' }.
 * Bỏ qua chữ trùng nguyên đáp án đúng (khoanh mỏ neo không được lộ thẳng đáp án ở Part 5/6).
 */
export function anchorOf(q, group, { hiddenOptions = false } = {}) {
  const kws = (q.xray_keywords ?? []).filter(Boolean)
  const correct = (q.options?.[q.correct_answer] ?? '').trim().toLowerCase()
  const usable = kws.filter((w) => w.trim().toLowerCase() !== correct)
  const list = usable.length ? usable : kws
  const passage = group?.passages?.join('\n') ?? group?.passage ?? ''
  const part = Number(q.part)
  const listening = part >= 1 && part <= 4
  const inQ = nearest(q.question_text, list)
  if (inQ) return { ...inQ, where: 'question' }
  if (!listening) {
    // Part 6: câu thứ k của nhóm ➔ chỗ trống thứ k trong đoạn
    const k = Math.max(0, (group?.question_ids ?? []).findIndex((id) => id === (q.base_id ?? q.id) || id === q.id || String(q.id).startsWith(`${id}~`) || String(q.id).startsWith(`${id}@`)))
    const inP = nearest(passage, list, k)
    if (inP) return { ...inP, where: 'passage' }
  }
  if (!hiddenOptions) for (const w of list) if (Object.values(q.options ?? {}).some((o) => has(o, w))) return { word: w, where: 'options' }
  return list[0] ? { word: list[0], where: 'audio' } : null
}

/** Đáp án sai bị gạch ở nấc 2 (cố định theo id câu ➔ bấm lại vẫn ra cùng kết quả). */
export function eliminate(q, settings = {}) {
  const keys = Object.keys(q.options ?? {})
  const wrong = keys.filter((k) => k !== q.correct_answer)
  const n = keys.length >= 4 ? (settings.remove_four ?? 2) : (settings.remove_three ?? 1)
  // ưu tiên gạch đáp án bẫy "xa" nhất (ngoài bài / sai thời gian) trước, bẫy lặp âm để lại cho người học tự gạch
  const order = ['outside_inference', 'time_shift', 'wrong_ending', 'homophone', 'repeat_sound']
  let h = 0
  for (const ch of String(q.base_id ?? q.id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return [...wrong]
    .sort((a, b) => {
      const ta = order.indexOf(q.trap_types?.[a] ?? '')
      const tb = order.indexOf(q.trap_types?.[b] ?? '')
      if (ta !== tb) return (ta === -1 ? 9 : ta) - (tb === -1 ? 9 : tb)
      return ((h ^ a.charCodeAt(0)) % 7) - ((h ^ b.charCodeAt(0)) % 7)
    })
    .slice(0, Math.min(n, Math.max(0, wrong.length - 1)))
}

/**
 * Nghĩa tiếng Việt các từ khoá chính (nấc 3).
 * lookups: { glossary: survivalGlossary index + lookup, phonetics: [{ w, say, vi }], say: (w) => bồi }
 */
export function keywordMeanings(q, group, { sg, glossary, phonetics = [], say, max = 6, hiddenOptions = false } = {}) {
  const texts = [
    ...(q.xray_keywords ?? []),
    q.question_text ?? '',
    ...(hiddenOptions ? [] : Object.values(q.options ?? {})),
  ]
  const found = new Map()
  const lower = texts.join(' \n ').toLowerCase()
  for (const e of [...phonetics].sort((a, b) => b.w.length - a.w.length)) {
    if (found.size >= max) break
    if (e.vi && has(lower, e.w.toLowerCase()) && ![...found.keys()].some((k) => k.includes(e.w.toLowerCase()))) found.set(e.w.toLowerCase(), { w: e.w, vi: e.vi, say: e.say })
  }
  if (sg && glossary) {
    for (const e of sg.wordsIn(glossary, texts, max * 2)) {
      if (found.size >= max) break
      const k = e.w.toLowerCase()
      if (!found.has(k)) found.set(k, { w: e.w, vi: e.vi, say: e.say ?? say?.(e.w) })
    }
  }
  return [...found.values()].map((e) => ({ ...e, say: e.say ?? say?.(e.w) ?? null }))
}
