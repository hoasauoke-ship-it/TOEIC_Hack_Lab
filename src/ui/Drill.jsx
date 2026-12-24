// Tab 2 🔥 Luyện Mẹo Nhanh: chọn Part hoặc cày tổng hợp, câu chạy mãi không hết.
import { useRef, useState } from 'react'
import { config, prepare, shuffle, units } from '../core/data.js'
import PartBar from './PartBar.jsx'
import Runner from './Runner.jsx'

const KEY = 'thl_drill_v9'
const load = () => {
  const base = { timer: config.drill.timer_default, auto: config.drill.auto_next_default }
  try { return { ...base, ...JSON.parse(localStorage.getItem(KEY)) } } catch { return base }
}

function Stream({ part, timer, auto }) {
  const queue = useRef([])
  const next = () => {
    if (!queue.current.length) queue.current = shuffle(units.filter((u) => !part || u.part === part))
    return prepare(queue.current.pop())
  }
  const [first] = useState(next)
  return <Runner first={first} next={next} showTrick timer={timer} auto={auto} />
}

export default function Drill({ part, onPart }) {
  const [opts, setOpts] = useState(load)
  const flip = (k) => {
    const v = { ...opts, [k]: !opts[k] }
    setOpts(v)
    try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { /* máy chặn lưu ➔ chỉ giữ trong lần mở này */ }
  }
  const toggle = (k, label) => (
    <button type="button" aria-pressed={opts[k]} onClick={() => flip(k)}
      className={`min-h-12 flex-1 rounded-md text-sm font-bold ${opts[k] ? 'bg-white text-black' : 'bg-panel text-dim'}`}>
      {label}: {opts[k] ? 'BẬT' : 'TẮT'}
    </button>
  )
  return (
    <>
      <div className="mb-4 space-y-2 pt-2">
        <PartBar value={part} onChange={onPart} />
        <div className="flex gap-1">{toggle('timer', '⏱ Đồng hồ')}{toggle('auto', '⏭ Tự nhảy câu')}</div>
      </div>
      <Stream key={part} part={part} timer={opts.timer} auto={opts.auto} />
    </>
  )
}
