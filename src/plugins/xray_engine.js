// Tách văn bản thành các đoạn, đánh dấu đoạn nào trùng xray_keywords để UI tô sáng.
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function splitForXray(text = '', keywords = []) {
  const words = keywords.filter(Boolean).map(escape)
  if (!words.length) return [{ text, hit: false }]
  const lower = new Set(keywords.map((k) => k.toLowerCase()))
  return text
    .split(new RegExp(`(${words.join('|')})`, 'gi'))
    .filter(Boolean)
    .map((part) => ({ text: part, hit: lower.has(part.toLowerCase()) }))
}
