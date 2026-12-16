// Viet-Sound Engine – phiên âm bồi kiểu Việt cho người "điếc tiếng Anh". KHÔNG dùng ký hiệu phiên âm quốc tế.
// Dữ liệu: data/viet_sound.json ({ words: { chữ: 'đọc-bồi' } }, sinh bằng scripts/tools/build_viet_sound.py)
//        + cụm chữ viết tay trong data/survival_sounds_100.json, listen_phonetics.json, survival_glossary.json (trường say).
// Chữ chưa có trong từ điển ➔ giữ nguyên chữ tiếng Anh (known = false) để người học vẫn nhìn được.

/** Dựng bảng tra. dict = { chữ: say }, lists = [[{ w, say }], ...] (ưu tiên danh sách đứng trước). */
export function buildIndex(dict = {}, lists = []) {
  const single = new Map()
  const phrases = []
  for (const list of [...lists].reverse()) {
    for (const e of list ?? []) {
      const key = String(e?.w ?? '').toLowerCase().trim()
      if (!key || !e.say) continue
      if (key.includes(' ')) phrases.push({ key, say: e.say })
      else single.set(key, e.say)
    }
  }
  for (const [k, v] of Object.entries(dict)) if (!single.has(k)) single.set(k, v)
  phrases.sort((a, b) => b.key.length - a.key.length)
  return { single, phrases, size: single.size }
}

const STRIP = [
  (w) => w,
  (w) => w.replace(/'s$/, ''),
  (w) => w.replace(/s$/, ''),
  (w) => w.replace(/es$/, ''),
]

/** Bồi cho 1 chữ. Trả chuỗi hoặc null. */
export function sayWord(index, token = '') {
  if (!index) return null
  const w = token.toLowerCase().replace(/[’]/g, "'").replace(/^[^a-z]+|[^a-z.]+$/g, '').replace(/\.$/, '')
  if (!w) return null
  if (index.single.has(w)) return index.single.get(w)
  if (index.single.has(w + '.')) return index.single.get(w + '.')
  if (w.includes('-')) {
    const parts = w.split('-').map((p) => sayWord(index, p))
    return parts.every(Boolean) ? parts.join(' ') : null
  }
  for (const f of STRIP.slice(1)) {
    const base = f(w)
    if (base !== w && index.single.has(base)) {
      const s = index.single.get(base)
      return /s$/.test(w) && !/'s$/.test(w) ? `${s}-s` : `${s}-z`
    }
  }
  return null
}

/**
 * Tách 1 câu thành mảnh: [{ en, say, known }]. Số / dấu câu giữ nguyên.
 * Cụm nhiều chữ có trong từ điển (vd "putting on") được đọc liền.
 */
export function saySentence(index, text = '') {
  if (!text) return []
  const out = []
  const re = /[A-Za-z][A-Za-z'’.-]*[A-Za-z]|[A-Za-z]|\d[\d:,.]*/g
  const tokens = [...text.matchAll(re)].map((m) => m[0])
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]
    if (/^\d/.test(t)) { out.push({ en: t, say: t, known: true }); continue }
    // cụm 2–3 chữ
    let hit = null
    for (const n of [3, 2]) {
      if (i + n > tokens.length) continue
      const key = tokens.slice(i, i + n).join(' ').toLowerCase()
      const p = index?.phrases?.find((x) => x.key === key)
      if (p) { hit = { en: tokens.slice(i, i + n).join(' '), say: p.say, known: true }; i += n - 1; break }
    }
    if (hit) { out.push(hit); continue }
    const s = sayWord(index, t)
    out.push({ en: t, say: s ?? t, known: !!s })
  }
  return out
}

/** Bồi cả câu thành 1 dòng chữ. */
export const sayLine = (index, text) => saySentence(index, text).map((t) => t.say).join(' ')

/** Tỷ lệ chữ có bồi trong 1 đoạn (để kiểm tra độ phủ dữ liệu). */
export function coverage(index, text = '') {
  const t = saySentence(index, text).filter((x) => !/^\d/.test(x.en))
  return t.length ? t.filter((x) => x.known).length / t.length : 1
}
