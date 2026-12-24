const PARTS = [0, 1, 2, 3, 4, 5, 6, 7]

export default function PartBar({ value, onChange }) {
  return (
    <div role="group" aria-label="Chọn Part" className="grid gap-1" style={{ gridTemplateColumns: '1.5fr repeat(7, 1fr)' }}>
      {PARTS.map((p) => (
        <button key={p} type="button" aria-pressed={value === p} onClick={() => onChange(p)}
          className={`min-h-12 rounded-md text-sm font-black sm:text-base ${value === p ? 'bg-sig text-black' : 'bg-panel text-white'}`}>
          {p ? `P${p}` : 'Tất cả'}
        </button>
      ))}
    </div>
  )
}
