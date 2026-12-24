// Khung chạy câu: đếm trúng, nút Câu tiếp, đồng hồ và tự nhảy (mặc định TẮT).
import { useEffect, useState } from 'react'
import { config } from '../core/data.js'
import { stop } from '../core/voice.js'
import Unit from './Unit.jsx'

function Clock() {
  const [s, setS] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setS((x) => x + 1), 1000)
    return () => clearInterval(t)
  }, [])
  return <span className="tabular-nums">⏱ {s}s</span>
}

/** next(): trả về màn kế tiếp, hết câu ➔ null (chỉ dùng ở "Thử 3 câu"). */
export default function Runner({ first, next, onFinish, showTrick, timer = false, auto = false }) {
  const [unit, setUnit] = useState(first)
  const [step, setStep] = useState(0)
  const [done, setDone] = useState(false)
  const [score, setScore] = useState({ ok: 0, all: 0 })

  const go = () => {
    stop()
    const u = next()
    if (!u) { onFinish(score); return }
    setUnit(u)
    setStep(step + 1)
    setDone(false)
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    if (!auto || !done) return undefined
    const t = setTimeout(go, config.drill.auto_next_seconds * 1000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, done])

  return (
    <div className="mx-auto max-w-5xl pb-24">
      <p className="mb-3 flex justify-between text-lg font-black">
        <span className="tag">P{unit.part}</span>
        {timer && <Clock key={step} />}
        <span>Trúng <span className="text-go">{score.ok}</span>/{score.all}</span>
      </p>
      <Unit key={step} unit={unit} onDone={() => setDone(true)}
        onAnswer={(ok) => setScore((s) => ({ ok: s.ok + (ok ? 1 : 0), all: s.all + 1 }))} />
      <div className="action-bar">
        <p className="min-w-0 flex-1 text-base font-black leading-tight text-sig">{done && showTrick ? unit.trick.name : ''}</p>
        <button type="button" onClick={go} className={done ? 'btn-main px-6' : 'btn px-6'}>{done ? 'Câu tiếp ➔' : 'Bỏ qua ➔'}</button>
      </div>
    </div>
  )
}
