// 🔊 Từ khoá bắt âm: chọn vài chữ trong từ điển phiên âm (data/listen_phonetics.json) có mặt ở
// từ khoá X-Ray / đáp án đúng / câu hỏi Part 2 ➔ người mất gốc chỉ cần bắt đúng 1 chữ là khoanh được.
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function listenKeys(words = [], q, max = 4) {
  if (!q || !words.length) return []
  const hay = [...(q.xray_keywords ?? []), q.options?.[q.correct_answer] ?? '', Number(q.part) === 2 ? q.question_text ?? '' : '']
    .join(' \n ').toLowerCase().replace(/[’]/g, "'")
  const picked = []
  for (const e of [...words].sort((a, b) => b.w.length - a.w.length)) {
    if (picked.length >= max) break
    const w = e.w.toLowerCase()
    if (picked.some((p) => p.w.toLowerCase().includes(w))) continue
    if (new RegExp(`(^|[^a-z'])${esc(w)}(?![a-z])`).test(hay)) picked.push(e)
  }
  return picked
}
