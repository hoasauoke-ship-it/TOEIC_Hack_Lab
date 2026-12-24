import { useState } from 'react'
import { config } from './core/data.js'
import { stop } from './core/voice.js'
import CheatSheet from './ui/CheatSheet.jsx'
import Drill from './ui/Drill.jsx'
import TryTrick from './ui/TryTrick.jsx'

const TABS = [
  { key: 'phao', icon: '⚡', label: 'Sổ Tay Phao Mẹo' },
  { key: 'luyen', icon: '🔥', label: 'Luyện Mẹo Nhanh' },
]

export default function App() {
  const [tab, setTab] = useState('phao')
  const [sheetPart, setSheetPart] = useState(0)
  const [drillPart, setDrillPart] = useState(0)
  const [trying, setTrying] = useState(null)
  // Nhớ chỗ đang cuộn ở Sổ Tay để thử xong quay về đúng thẻ vừa bấm.
  const [scroll, setScroll] = useState(0)

  const openTry = (trick) => {
    setScroll(window.scrollY)
    setTrying(trick)
    window.scrollTo(0, 0)
  }
  const closeTry = () => {
    stop()
    setTrying(null)
    requestAnimationFrame(() => window.scrollTo(0, scroll))
  }
  const openTab = (key) => {
    stop()
    setTrying(null)
    setTab(key)
    window.scrollTo(0, 0)
  }

  return (
    <main className="shell">
      <header className="flex items-baseline justify-between py-3">
        <h1 className="text-2xl font-black tracking-tight">{config.app.slogan}</h1>
        <span className="text-xs font-bold text-dim">V{config.app.version}</span>
      </header>
      {trying ? <TryTrick key={trying.id} trick={trying} part={sheetPart} onClose={closeTry} />
        : tab === 'phao' ? <CheatSheet part={sheetPart} onPart={setSheetPart} onTry={openTry} />
        : <Drill part={drillPart} onPart={setDrillPart} />}
      <nav aria-label="Điều hướng chính" className="tab-bar">
        {TABS.map((t) => (
          <button key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => openTab(t.key)}
            className={`min-h-16 flex-1 text-base font-black sm:text-lg ${tab === t.key ? 'bg-sig text-black' : 'text-white'}`}>
            <span className={tab === t.key ? 'rounded-sm bg-black px-1' : ''}>{t.icon}</span> {t.label}
          </button>
        ))}
      </nav>
    </main>
  )
}
