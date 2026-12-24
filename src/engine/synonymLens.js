// 🔄 Soi Từ Đồng Nghĩa ETS (Part 6, 7): sau khi khoanh, tìm cặp chữ "câu hỏi / đáp án" ⇄ "bài đọc"
// cùng nghĩa (vd mandatory = required) và tô cùng 1 màu ở cả 2 nơi. Hàm thuần, dữ liệu ở data/ets_synonyms.json.

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const has = (text, w) => new RegExp(`\\b${esc(w)}\\b`, 'i').test(text)

/**
 * @param pairs   [{ a, b: [..], vi }]
 * @param asked   chữ câu hỏi + đáp án (mảng chuỗi)
 * @param passage chữ bài đọc
 * @returns [{ ask, seen, vi, color }] – ask: chữ ở câu hỏi, seen: chữ trong bài
 */
export function findPairs(settings, pairs = [], asked = [], passage = '') {
  const q = asked.filter(Boolean).join('\n')
  const colors = settings?.colors ?? ['#fde047', '#86efac', '#93c5fd', '#f9a8d4', '#fdba74', '#c4b5fd']
  const out = []
  for (const p of pairs) {
    const group = [p.a, ...(p.b ?? [])]
    const ask = group.find((w) => has(q, w))
    if (!ask) continue
    const seen = group.find((w) => w.toLowerCase() !== ask.toLowerCase() && has(passage, w) && !has(q, w))
    if (!seen) continue
    out.push({ ask, seen, vi: p.vi, color: colors[out.length % colors.length] })
    if (out.length >= (settings?.max_pairs ?? 6)) break
  }
  return out
}

/** Cắt chuỗi thành mảnh [{ text, color }] theo danh sách chữ cần tô. */
export function paint(text = '', marks = []) {
  const list = marks.filter((m) => m.word).sort((a, b) => b.word.length - a.word.length)
  if (!list.length || !text) return [{ text, color: null }]
  const re = new RegExp(`\\b(${list.map((m) => esc(m.word)).join('|')})\\b`, 'gi')
  const out = []
  let last = 0
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), color: null })
    const hit = list.find((x) => x.word.toLowerCase() === m[0].toLowerCase())
    out.push({ text: m[0], color: hit?.color ?? null })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ text: text.slice(last), color: null })
  return out
}
