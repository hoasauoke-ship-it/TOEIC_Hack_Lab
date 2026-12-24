// ▶ Thử ngay 3 câu: thẻ chiêu ghim trên đầu, 3 câu đúng chiêu đó, xong hiện số trúng.
import { useState } from 'react'
import { tryUnits } from '../core/data.js'
import Runner from './Runner.jsx'
import { Signal } from './TrickCard.jsx'

export default function TryTrick({ trick, part, onClose }) {
  const [round, setRound] = useState(0)
  const [result, setResult] = useState(null)
  const again = () => { setResult(null); setRound(round + 1) }
  return (
    <div>
      <div className="card card-hot mb-4 flex items-start gap-3 p-3">
        <div className="min-w-0 flex-1"><Signal trick={trick} compact /></div>
        <button type="button" onClick={onClose} aria-label="Đóng" className="btn w-12 shrink-0">✕</button>
      </div>
      {result
        ? (
          <div className="space-y-6 py-10 text-center">
            <p className="text-6xl font-black"><span className="text-go">{result.ok}</span>/{result.all}</p>
            <div className="mx-auto grid max-w-sm gap-3">
              <button type="button" onClick={again} className="btn-main">▶ Thử lại</button>
              <button type="button" onClick={onClose} className="btn">⚡ Về Sổ Tay</button>
            </div>
          </div>
        )
        : <Round key={round} trick={trick} part={part} onFinish={setResult} />}
    </div>
  )
}

function Round({ trick, part, onFinish }) {
  const [list] = useState(() => tryUnits(trick.id, part))
  const [at, setAt] = useState(0)
  const next = () => { setAt(at + 1); return list[at + 1] ?? null }
  return <Runner first={list[0]} next={next} onFinish={onFinish} />
}
