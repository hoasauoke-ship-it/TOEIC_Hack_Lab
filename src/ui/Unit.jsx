// 1 màn luyện: nghe / nhìn ➔ khoanh ➔ tô Tín hiệu (vàng), Đáp án (xanh), Bẫy (đỏ) + tên chiêu 1 dòng.
import { useEffect, useState } from 'react'
import { config } from '../core/data.js'
import { docBoi } from '../core/docBoi.js'
import { hasVoice, parseTalk, scriptOf, sentences, speak, stop } from '../core/voice.js'
import Marked from './Marked.jsx'
import Passage, { Table } from './Passage.jsx'

function Bubble({ text, terms, boi }) {
  return (
    <span className="block">
      <span className="en"><Marked text={text} terms={terms} /></span>
      {boi && <span className="block text-base font-semibold text-boi">{docBoi(text)}</span>}
    </span>
  )
}

function Listen({ unit, boi, onBoi }) {
  const [playing, setPlaying] = useState(0)
  const { speed, slow_speed: slow } = config.audio
  // speak() phải nằm thẳng trong onClick, nếu không iPhone Safari chặn tiếng.
  const play = (rate) => {
    if (playing === rate) { stop(); setPlaying(0); return }
    speak(scriptOf(unit), rate, () => setPlaying(0))
    setPlaying(rate)
  }
  if (!hasVoice) return <p className="card p-3 text-lg font-bold text-kill">Máy này không có giọng đọc. Mở bằng Safari hoặc Chrome.</p>
  return (
    <div className="grid grid-cols-3 gap-2">
      <button type="button" onClick={() => play(speed)} className="btn-main">{playing === speed ? '■ Dừng' : '▶ Nghe'}</button>
      <button type="button" onClick={() => play(slow)} className="btn">{playing === slow ? '■ Dừng' : `🐢 ${slow}x`}</button>
      <button type="button" onClick={onBoi} aria-pressed={boi} className={`btn ${boi ? 'border-boi text-boi' : ''}`}>Đọc bồi</button>
    </div>
  )
}

function Options({ q, unit, pick, onPick, boi }) {
  const ear = unit.part <= 2
  const done = !!pick
  const speaker = ear ? scriptOf(unit).at(-1).speaker : null
  return (
    <div className="space-y-2">
      {Object.entries(q.options).map(([k, text]) => {
        const right = k === q.correct_answer
        const trap = q.gach.includes(k)
        const state = !done ? '' : right ? 'opt-right' : trap ? 'opt-trap' : k === pick ? 'opt-wrong' : 'opt-dim'
        return (
          <div key={k} className="flex gap-2">
            <button type="button" disabled={done} onClick={() => onPick(k)} className={`opt ${state}`}>
              <b className="shrink-0 text-2xl">{done && right ? '✅' : done && trap ? '❌' : k}</b>
              {(!ear || done || boi) && (
                <Bubble text={text} terms={done ? q.signal : []} boi={ear && (boi || done)} />
              )}
            </button>
            {ear && hasVoice && (
              <button type="button" aria-label={`Nghe ${k}`} onClick={() => speak([{ speaker, text }], config.audio.slow_speed)} className="btn w-14 shrink-0">🔊</button>
            )}
          </div>
        )
      })}
    </div>
  )
}

// Part 3, 4: khoanh xong chỉ hiện đúng câu trong băng có chứa tín hiệu.
function HeardLines({ passage, terms }) {
  const hits = parseTalk(passage).flatMap((l) => sentences(l.text))
    .filter((s) => terms.some((t) => s.toLowerCase().includes(t.toLowerCase())))
  return hits.length > 0 && (
    <div className="card space-y-2 p-3 text-lg font-bold">
      {hits.map((s) => <Bubble key={s} text={s} terms={terms} boi />)}
    </div>
  )
}

export default function Unit({ unit, onAnswer, onDone }) {
  const [picks, setPicks] = useState({})
  const [boi, setBoi] = useState(false)
  const { part, group, questions } = unit
  const listening = part <= 4
  const doneTerms = questions.filter((q) => picks[q.id]).flatMap((q) => q.signal)
  useEffect(() => stop, [])

  const pick = (q, k) => {
    const next = { ...picks, [q.id]: k }
    setPicks(next)
    onAnswer(k === q.correct_answer)
    if (questions.every((x) => next[x.id])) onDone()
  }

  return (
    <div className="space-y-4">
      {group?.skipped && <p className="text-xl font-black text-kill">❌ Cụm trước: BỎ</p>}
      {listening && <Listen unit={unit} boi={boi} onBoi={() => setBoi(!boi)} />}
      {questions[0].image_url && (
        <img src={import.meta.env.BASE_URL + questions[0].image_url} alt="Tranh Part 1" className="w-full rounded-md" style={{ aspectRatio: '16 / 9' }} />
      )}
      {group?.table && <Table rows={group.table} terms={doneTerms} />}
      {listening && group && boi && (
        <div className="card space-y-2 p-3 text-lg">
          {parseTalk(group.passage).map((l, i) => <Bubble key={i} text={l.text} terms={doneTerms} boi />)}
        </div>
      )}
      <div className={listening || !group ? '' : 'gap-4 space-y-4 lg:grid lg:grid-cols-2 lg:space-y-0'}>
        {!listening && group && (
          <Passage text={group.passage} terms={doneTerms} blank={questions[0].question_text.match(/[[(]\d+[\])]/)?.[0]} />
        )}
        <div className="space-y-6">
          {questions.map((q, i) => {
            const picked = picks[q.id]
            return (
              <section key={q.id} className="space-y-3">
                {q.locked && (
                  <p className="text-xl font-black">
                    Đã chắc: {Object.entries(q.locked).map(([n, k]) => <span key={n} className="mr-2 text-sig">ô {n} = {k}</span>)}
                  </p>
                )}
                {q.question_text && (part !== 2 || picked || boi) && (
                  <h3 className="flex gap-2 text-xl font-bold leading-snug">
                    {questions.length > 1 && <span className="text-dim">{i + 1}.</span>}
                    <Bubble text={q.question_text} terms={picked ? q.signal : []} boi={part === 2} />
                  </h3>
                )}
                <Options q={q} unit={unit} pick={picked} onPick={(k) => pick(q, k)} boi={boi} />
                {picked && listening && group && !boi && <HeardLines passage={group.passage} terms={q.signal} />}
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}
