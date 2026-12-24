// Tô vàng các chữ tín hiệu trong 1 đoạn chữ. blank: mã ô trống đang hỏi (vd "[3]") ➔ đóng khung.
// Ô trống trong dữ liệu ghi "------- [3]" ➔ hiện 1 gạch liền, không bị xuống dòng giữa chừng.
const GAP = '_____'
const join = (s) => s.replace(/-{3,}(?: (?=[[(]\d))?/g, (m) => GAP + (m.endsWith(' ') ? '\u00a0' : ''))
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export default function Marked({ text: raw, terms = [], blank }) {
  const text = join(raw)
  const words = [...terms].sort((a, b) => b.length - a.length).map((t) => `(?<![\\p{L}\\d])${esc(t)}(?![\\p{L}\\d])`)
  const hole = blank ? `${GAP}\\s*${esc(blank)}` : null
  const all = [hole, ...words].filter(Boolean)
  if (!all.length) return text
  return text.split(new RegExp(`(${all.join('|')})`, 'giu')).map((part, i) => {
    if (i % 2 === 0) return part
    return <mark key={i} className={part.startsWith(GAP) ? 'hole' : 'sig'}>{part}</mark>
  })
}
