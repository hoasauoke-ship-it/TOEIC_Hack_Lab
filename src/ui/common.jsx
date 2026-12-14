// Mảnh giao diện dùng chung: tranh, chữ tô X-Ray 3 màu, thanh %, chú thích màu.
import { mediaUrl } from '../core/media.js'

const KIND = { key: 'xr-key', signal: 'xr-signal', trap: 'xr-trap', blank: 'xr-blank' }

export function XrayText({ segments, text }) {
  if (!segments) return <>{text}</>
  return segments.map((s, i) => (s.kind ? <mark key={i} className={KIND[s.kind]}>{s.text}</mark> : <span key={i}>{s.text}</span>))
}

export function XrayLegend({ labels }) {
  return (
    <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
      <span><mark className="xr-key">abc</mark> {labels.xray_legend_key}</span>
      <span><mark className="xr-signal">abc</mark> {labels.xray_legend_signal}</span>
      <span><mark className="xr-trap">abc</mark> {labels.xray_legend_trap}</span>
    </p>
  )
}

/** Tranh 16:9 sắc nét (SVG), co theo bề ngang, không cao quá ~40% màn hình. */
export function Picture({ src, alt }) {
  if (!src) return null
  return (
    <figure className="mx-auto w-full max-w-[min(42rem,71dvh)]">
      <div className="aspect-video w-full overflow-hidden rounded-lg border border-slate-300 bg-white dark:border-slate-600">
        <img src={mediaUrl(src)} alt={alt ?? ''} decoding="async" className="h-full w-full" style={{ objectFit: 'contain' }} />
      </div>
    </figure>
  )
}

export function Bar({ value, color }) {
  const c = color ?? (value >= 75 ? 'bg-emerald-500' : value >= 50 ? 'bg-amber-500' : 'bg-rose-500')
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
      <div className={`h-full ${c} transition-all`} style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
    </div>
  )
}

export function Card({ title, children, className = '', right }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800 ${className}`}>
      {title && (
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">{title}</h2>
          {right}
        </div>
      )}
      {children}
    </section>
  )
}

export const fill = (tpl = '', vars = {}) => Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), tpl)
