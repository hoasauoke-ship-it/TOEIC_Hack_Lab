// Survival Glossary – từ điển chạm dịch tức thì cho người mất gốc.
// Dữ liệu: data/survival_glossary.json ({ words: [{ w, vi }] }, Top 300+ từ khoá hay gặp trong đề TOEIC).
// - Chạm vào 1 chữ tiếng Anh trên màn hình làm bài ➔ hiện nghĩa ngay.
// - Khoanh xong ➔ tự liệt kê nghĩa các từ khoá có trong câu (nạp từ vựng tự nhiên).
// Tra chữ: thử nguyên dạng ➔ bỏ đuôi -s / -es / -ies / -ed / -d / -ing / -ly ➔ thêm lại -e.

/** Dựng bảng tra: chữ thường ➔ { w, vi }. Cụm 2-3 chữ (according to, sold out) tra riêng. */
export function buildIndex(words = []) {
  const single = new Map()
  const phrases = []
  for (const e of words) {
    const key = String(e.w ?? '').toLowerCase().trim()
    if (!key) continue
    if (key.includes(' ')) phrases.push({ ...e, key })
    else single.set(key, e)
  }
  phrases.sort((a, b) => b.key.length - a.key.length)
  return { single, phrases, size: single.size + phrases.length }
}

const CANDIDATES = [
  (w) => w,
  (w) => w.replace(/'s$/, ''),
  (w) => w.replace(/ies$/, 'y'),
  (w) => w.replace(/es$/, ''),
  (w) => w.replace(/s$/, ''),
  (w) => w.replace(/ied$/, 'y'),
  (w) => w.replace(/ed$/, ''),
  (w) => w.replace(/d$/, ''),
  (w) => w.replace(/ed$/, '').replace(/(.)\1$/, '$1'),
  (w) => w.replace(/ing$/, ''),
  (w) => w.replace(/ing$/, 'e'),
  (w) => w.replace(/ing$/, '').replace(/(.)\1$/, '$1'),
  (w) => w.replace(/ly$/, ''),
  (w) => w.replace(/ily$/, 'y'),
]

/** Tra 1 chữ. Trả { w, vi } hoặc null. */
export function lookup(index, token = '') {
  if (!index) return null
  const w = token.toLowerCase().replace(/[^a-z'-]/g, '')
  if (w.length < 3) return null
  for (const f of CANDIDATES) {
    const k = f(w)
    if (k.length >= 3 && index.single.has(k)) return index.single.get(k)
  }
  return null
}

/** Tách chữ thành mảnh: { text, entry } – entry khác null nếu chữ đó có trong từ điển. */
export function tokenize(index, text = '') {
  if (!index || !text) return [{ text, entry: null }]
  const out = []
  const re = /[A-Za-z][A-Za-z'-]*/g
  let last = 0
  let m
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), entry: null })
    out.push({ text: m[0], entry: lookup(index, m[0]) })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ text: text.slice(last), entry: null })
  return out
}

/** Các từ khoá có nghĩa trong 1 loạt đoạn chữ (không trùng, giữ thứ tự xuất hiện). */
export function wordsIn(index, texts = [], max = 8) {
  if (!index) return []
  const found = new Map()
  const all = texts.filter(Boolean).join(' \n ')
  const lower = all.toLowerCase()
  for (const p of index.phrases) if (lower.includes(p.key) && !found.has(p.key)) found.set(p.key, p)
  for (const m of all.matchAll(/[A-Za-z][A-Za-z'-]*/g)) {
    const e = lookup(index, m[0])
    if (e && !found.has(e.w)) found.set(e.w, e)
    if (found.size >= max * 3) break
  }
  return [...found.values()].slice(0, max)
}
