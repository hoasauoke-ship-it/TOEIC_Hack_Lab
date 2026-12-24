// Bài đọc Part 6, 7. Các dòng có dấu | liền nhau ➔ vẽ thành bảng.
import Marked from './Marked.jsx'

export function Table({ rows, terms }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-base">
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={i ? '' : 'font-black text-dim'}>
              {r.map((c, j) => <td key={j} className="border border-line px-2 py-1.5"><Marked text={c} terms={terms} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function Passage({ text, terms, blank }) {
  const blocks = []
  for (const line of text.split('\n')) {
    const cells = line.includes(' | ') ? line.split('|').map((c) => c.trim()) : null
    const last = blocks.at(-1)
    if (cells && last?.rows) last.rows.push(cells)
    else if (cells) blocks.push({ rows: [cells] })
    else if (last?.lines) last.lines.push(line)
    else blocks.push({ lines: [line] })
  }
  return (
    <div className="card space-y-2 p-4 text-lg leading-relaxed">
      {blocks.map((b, i) => (b.rows
        ? <Table key={i} rows={b.rows} terms={terms} />
        : <div key={i} className="whitespace-pre-wrap"><Marked text={b.lines.join('\n').trim()} terms={terms} blank={blank} /></div>))}
    </div>
  )
}
