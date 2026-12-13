// X-Ray Pattern Highlighter
// Quét xray_keywords + các chữ đứng sát chỗ trống (-------) ➔ trả về các đoạn đã đánh dấu để UI tô màu.
// Không biết gì về React: chỉ nhận chuỗi, trả mảng { text, kind } với kind = 'hit' | 'blank' | 'near' | null.

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// "the" không được dính vào "other": chặn chữ cái liền kề hai bên.
const bounded = (k) => `(?<![\\p{L}])${escape(k)}(?![\\p{L}])`

/** Lấy N chữ đứng ngay trước và ngay sau chỗ trống. */
export function wordsAroundBlank(text = '', { blankMarker = '-------', contextWords = 2 } = {}) {
  const out = []
  const parts = text.split(blankMarker)
  if (parts.length < 2) return out
  for (let i = 0; i < parts.length - 1; i++) {
    const before = parts[i].match(/[\p{L}\p{N}'’.-]+/gu) ?? []
    const after = parts[i + 1].match(/[\p{L}\p{N}'’.-]+/gu) ?? []
    out.push(...before.slice(-contextWords), ...after.slice(0, contextWords))
  }
  return out.map((w) => w.replace(/^[.'’-]+|[.'’-]+$/g, '')).filter((w) => w.length > 0)
}

/**
 * Cắt văn bản thành đoạn có đánh dấu.
 * keywords: xray_keywords của câu; near: chữ quanh chỗ trống (tô nhạt hơn).
 */
export function highlight(text = '', keywords = [], opts = {}) {
  if (!text) return []
  const { blankMarker = '-------', contextWords = 2 } = opts
  const hits = [...new Set(keywords.filter(Boolean))]
  const near = contextWords > 0 ? wordsAroundBlank(text, { blankMarker, contextWords }) : []
  const tokens = [
    { re: escape(blankMarker), kind: 'blank' },
    // cụm dài so trước để "moved to 5 P.M." thắng "to"
    ...hits.sort((a, b) => b.length - a.length).map((k) => ({ re: bounded(k), kind: 'hit' })),
    ...near.map((k) => ({ re: bounded(k), kind: 'near' })),
  ]
  const re = new RegExp(tokens.map((t) => `(${t.re})`).join('|'), 'giu')
  const out = []
  let last = 0
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), kind: null })
    const idx = m.slice(1).findIndex((g) => g !== undefined)
    out.push({ text: m[0], kind: tokens[idx].kind })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ text: text.slice(last), kind: null })
  return out
}

/** Phần đầu chung dài nhất của các đáp án (document / documentation / documented ➔ "document"). */
export function sharedStart(words = []) {
  if (words.length < 2) return ''
  let s = words[0]
  for (const w of words.slice(1)) {
    let i = 0
    while (i < s.length && i < w.length && s[i].toLowerCase() === w[i].toLowerCase()) i++
    s = s.slice(0, i)
  }
  return s
}

/**
 * Tô sáng đuôi từ khác nhau giữa các đáp án (chỉ khi các đáp án là 1 chữ cùng gốc).
 * Trả về { A: [{text, kind}], ... }.
 */
export function highlightOptions(options = {}, keywords = [], opts = {}) {
  const { highlightOptionEndings = true, minSharedStart = 3 } = opts
  const entries = Object.entries(options)
  const single = entries.every(([, v]) => /^[\p{L}-]+$/u.test(String(v).trim()))
  const stem = highlightOptionEndings && single ? sharedStart(entries.map(([, v]) => String(v).trim())) : ''
  const result = {}
  for (const [key, val] of entries) {
    const v = String(val)
    if (stem.length >= minSharedStart) {
      result[key] = [{ text: v.slice(0, stem.length), kind: null }, ...(v.length > stem.length ? [{ text: v.slice(stem.length), kind: 'ending' }] : [])]
    } else {
      result[key] = highlight(v, keywords, { contextWords: 0 })
    }
  }
  return result
}

/** Đọc cấu hình engine.xray_highlighter ➔ tham số cho các hàm trên. */
export const optionsFromConfig = (cfg = {}) => ({
  blankMarker: cfg.blank_marker ?? '-------',
  contextWords: cfg.context_words ?? 2,
  highlightOptionEndings: cfg.highlight_option_endings ?? true,
  minSharedStart: cfg.min_shared_start ?? 3,
})
