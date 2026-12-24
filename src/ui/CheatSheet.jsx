// Tab 1 ⚡ Sổ Tay Phao Mẹo
import { sheet } from '../core/data.js'
import PartBar from './PartBar.jsx'
import TrickCard from './TrickCard.jsx'

const HINT = { keo_chac: 'trúng từ 80% trở lên', bi_qua: 'dưới 80%, chỉ xài khi hết Kèo Chắc' }

export default function CheatSheet({ part, onPart, onTry }) {
  const shown = sheet.tricks.filter((t) => !part || t.parts.includes(part))
  return (
    <>
      <div className="sticky-bar"><PartBar value={part} onChange={onPart} /></div>
      {sheet.groups.map((g) => {
        const list = shown.filter((t) => t.group === g.id)
        return list.length > 0 && (
          <section key={g.id} className="mt-5">
            <h2 className="mb-3 text-xl font-black">
              {g.icon} {g.title} <span className="text-sm font-semibold text-dim">{HINT[g.id]}</span>
            </h2>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {list.map((t) => <TrickCard key={t.id} trick={t} onTry={() => onTry(t)} />)}
            </div>
          </section>
        )
      })}
    </>
  )
}
