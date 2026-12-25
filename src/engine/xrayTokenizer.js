// Regex-AST Pattern & X-Ray Tokenizer V2
// Cắt văn bản thành cây phẳng các mảnh { text, kind } để UI tô 3 màu:
//   key    (XANH)  – từ khoá chốt đáp án (xray_keywords + chữ của đáp án đúng xuất hiện trong bài)
//   signal (VÀNG)  – dấu hiệu mặt chữ quanh chỗ trống: chữ sát chỗ trống, từ neo, chữ mang đuôi -tion/-ment/-ly...
//   trap   (ĐỎ gạch chéo) – chữ bẫy: chữ của 3 đáp án sai mà bài có nhắc tới (bẫy lặp âm / lặp chữ)
//   blank  – chỗ trống -------
// Không biết gì về React: chỉ nhận chuỗi, trả mảng.

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu
const STOP = new Set('the a an of to in on at for and or but is are was were be it its this that with from by as i you he she we they my your our their do does did have has had will can not no yes so if what who where when why how which please'.split(' '))

export const defaults = (cfg = {}) => ({
  blankMarker: cfg.blank_marker ?? '-------',
  contextWords: cfg.context_words ?? 2,
  windowWords: cfg.signal_window ?? 6,
  suffixes: cfg.suffixes ?? ['tion', 'sion', 'ment', 'ness', 'ity', 'ly', 'ive', 'ous', 'ful', 'able', 'ible', 'al', 'ed', 'ing', 'er', 'or', 'ance', 'ence', 'ize', 'ise'],
  anchors: (cfg.anchor_words ?? ['the', 'a', 'an', 'very', 'so', 'too', 'more', 'most', 'be', 'been', 'being', 'is', 'are', 'was', 'were', 'will', 'has', 'have', 'had', 'by', 'of', 'to', 'for', 'with', 'both', 'either', 'neither', 'not only', 'whether', 'although', 'because', 'despite', 'during', 'while', 'since', 'until', 'yesterday', 'tomorrow', 'next', 'last', 'ago', 'already', 'yet']).map((w) => w.toLowerCase()),
})

/** Đuôi chữ khớp danh sách (dài nhất trước). Chữ quá ngắn ➔ không tính. */
export function suffixOf(word, suffixes) {
  const w = word.toLowerCase()
  return [...suffixes].sort((a, b) => b.length - a.length).find((s) => w.length >= s.length + 3 && w.endsWith(s)) ?? null
}

const contentWords = (s = '') => (String(s).toLowerCase().match(/[a-z][a-z'’-]*/g) ?? []).filter((w) => w.length >= 4 && !STOP.has(w))

/** Từ khoá XANH + từ bẫy ĐỎ suy ra từ 1 câu hoặc 1 nhóm câu. */
export function lexicon(questions = []) {
  const keys = new Set()
  const traps = new Set()
  for (const q of questions) {
    for (const k of q.xray_keywords ?? []) if (k) keys.add(k.toLowerCase())
    if (!q.options) continue
    const right = new Set(contentWords(q.options[q.correct_answer]))
    for (const w of right) keys.add(w)
    for (const [k, v] of Object.entries(q.options)) {
      if (k === q.correct_answer) continue
      for (const w of contentWords(v)) if (!right.has(w)) traps.add(w)
    }
  }
  for (const k of keys) traps.delete(k)
  return { keys: [...keys], traps: [...traps] }
}

/**
 * tokenize(text, { keys, traps }, opts) ➔ [{ text, kind }]
 * Bước 1: tìm vùng chỗ trống + cụm từ khoá nhiều chữ (regex, cụm dài thắng cụm ngắn).
 * Bước 2: duyệt từng chữ còn lại ➔ trap / signal (gần chỗ trống: chữ sát, từ neo, đuôi chữ).
 */
export function tokenize(text = '', { keys = [], traps = [] } = {}, opts = {}) {
  if (!text) return []
  const o = { ...defaults(), ...opts }
  const marks = new Array(text.length).fill(null)
  const paint = (from, to, kind) => { for (let i = from; i < to; i++) if (!marks[i]) marks[i] = kind }

  for (const m of text.matchAll(new RegExp(esc(o.blankMarker) + '(?:\\s*\\(\\d+\\))?', 'g'))) paint(m.index, m.index + m[0].length, 'blank')
  const phrases = [...new Set(keys.map((k) => k.trim()).filter(Boolean))].sort((a, b) => b.length - a.length)
  for (const k of phrases) {
    // Không dùng lookbehind: Safari trước iOS 16.4 không hiểu ➔ trắng màn hình.
    for (const m of text.matchAll(new RegExp(`(^|[^\\p{L}])${esc(k)}(?![\\p{L}])`, 'giu'))) paint(m.index + m[1].length, m.index + m[0].length, 'key')
  }

  const tokens = [...text.matchAll(WORD)].map((m) => ({ w: m[0], from: m.index, to: m.index + m[0].length }))
  // vị trí (theo chữ) của từng chỗ trống
  const blankIdx = []
  for (const m of text.matchAll(new RegExp(esc(o.blankMarker), 'g'))) blankIdx.push(tokens.filter((t) => t.to <= m.index).length - 0.5)
  const trapSet = new Set(traps.map((t) => t.toLowerCase()))
  const anchorOne = new Set(o.anchors.filter((a) => !a.includes(' ')))
  tokens.forEach((t, i) => {
    if (marks[t.from]) return
    const lw = t.w.toLowerCase()
    if (trapSet.has(lw)) { paint(t.from, t.to, 'trap'); return }
    const dist = blankIdx.length ? Math.min(...blankIdx.map((b) => Math.abs(i - b))) : Infinity
    if (dist <= o.contextWords) paint(t.from, t.to, 'signal')
    else if (dist <= o.windowWords && (anchorOne.has(lw) || suffixOf(lw, o.suffixes))) paint(t.from, t.to, 'signal')
  })

  const out = []
  let i = 0
  while (i < text.length) {
    const kind = marks[i]
    let j = i + 1
    while (j < text.length && marks[j] === kind) j++
    out.push({ text: text.slice(i, j), kind })
    i = j
  }
  return out
}

/** Phần đầu chung dài nhất (document / documentation ➔ "document"). */
export function sharedStart(list = []) {
  if (list.length < 2) return ''
  let s = list[0]
  for (const w of list.slice(1)) {
    let i = 0
    while (i < s.length && i < w.length && s[i].toLowerCase() === w[i].toLowerCase()) i++
    s = s.slice(0, i)
  }
  return s
}

/**
 * Tô đáp án: cùng gốc chữ ➔ đuôi của đáp án đúng XANH, đuôi đáp án sai ĐỎ gạch.
 * Khác gốc ➔ đáp án đúng XANH cả câu, đáp án sai: chữ trùng bài đọc / câu hỏi (bẫy lặp) ĐỎ gạch.
 * sourceText: chữ người học đã nghe/đọc (để tìm chữ bị lặp).
 */
export function tokenizeOptions(q, sourceText = '', opts = {}) {
  const entries = Object.entries(q.options ?? {})
  const single = entries.every(([, v]) => /^[\p{L}-]+$/u.test(String(v).trim()))
  const stem = single ? sharedStart(entries.map(([, v]) => String(v).trim())) : ''
  const src = new Set(contentWords(sourceText))
  const result = {}
  for (const [k, raw] of entries) {
    const v = String(raw)
    const ok = k === q.correct_answer
    if (stem.length >= (opts.minSharedStart ?? 3)) {
      result[k] = [{ text: v.slice(0, stem.length), kind: null }, ...(v.length > stem.length ? [{ text: v.slice(stem.length), kind: ok ? 'key' : 'trap' }] : [])]
    } else if (ok) {
      result[k] = [{ text: v, kind: 'key' }]
    } else {
      const echo = [...src].filter((w) => contentWords(v).includes(w))
      result[k] = echo.length ? tokenize(v, { traps: echo }, { contextWords: 0, windowWords: 0 }) : [{ text: v, kind: null }]
    }
  }
  return result
}
