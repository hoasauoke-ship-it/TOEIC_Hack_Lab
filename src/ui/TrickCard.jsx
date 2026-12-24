// Thẻ phao: đúng 2 khối TÍN HIỆU / RA TAY + góc tỷ lệ + 1 nút thử. Không có dòng giải thích.
export const SENSE = { nghe: '👂 NGHE', thay: '👁 THẤY' }
export const ACT = {
  khoanh: { label: '✅ KHOANH', color: 'text-go' },
  gach: { label: '❌ GẠCH NGAY', color: 'text-kill' },
}

function Rate({ trick }) {
  const { rate, basis, note } = trick
  const big = basis.kind === 'cuu_gio' ? 'CỨU GIỜ'
    : basis.kind === 'mau_nho' ? `${basis.hit}/${basis.total} câu`
    : `${basis.kind === 'uoc_luong' ? '~' : ''}${rate}%`
  const small = {
    do: `${note} · đo ${basis.total} lượt`,
    mau_nho: `${note} · mẫu quá nhỏ`,
    uoc_luong: `${note} · ước lượng`,
    cuu_gio: rate ? `trúng ~${rate}%, ngang bừa` : 'giữ câu sau',
  }[basis.kind]
  return (
    <p className="text-right leading-tight">
      <b className="block text-2xl font-black text-white">{big}</b>
      <span className="text-xs font-semibold text-dim">{small}</span>
    </p>
  )
}

export function Signal({ trick, compact }) {
  return (
    <div className={compact ? 'space-y-1' : 'space-y-4'}>
      <div>
        <p className="text-xs font-black tracking-widest text-dim">{SENSE[trick.sense]}</p>
        <p className={`font-black leading-snug text-sig ${compact ? 'text-base' : 'text-2xl'}`}>{trick.signal}</p>
      </div>
      <div className="space-y-1">
        {trick.acts.map((a) => (
          <p key={a.do} className={`font-black leading-snug ${ACT[a.do].color} ${compact ? 'text-base' : 'text-2xl'}`}>
            {ACT[a.do].label} <span>{a.text}</span>
          </p>
        ))}
      </div>
    </div>
  )
}

export default function TrickCard({ trick, onTry }) {
  return (
    <article className={`card flex flex-col gap-4 p-4 ${trick.group === 'keo_chac' ? 'card-hot' : ''}`}>
      <header className="flex items-start justify-between gap-3">
        <span className="tag">{trick.parts.map((p) => `P${p}`).join(' · ')}</span>
        <Rate trick={trick} />
      </header>
      <Signal trick={trick} />
      <button type="button" onClick={onTry} className="btn mt-auto self-end px-4 text-base">▶ Thử ngay 3 câu</button>
    </article>
  )
}
