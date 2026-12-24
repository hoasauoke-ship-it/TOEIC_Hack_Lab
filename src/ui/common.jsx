// Mảnh giao diện dùng chung: tranh, chữ tô X-Ray 3 màu, thanh %, chú thích màu.
import { useEffect, useState } from 'react'
import { mediaUrl } from '../core/media.js'
import { inlineLoader } from '../core/inlinePictures.js'

const KIND = { key: 'xr-key', signal: 'xr-signal', trap: 'xr-trap', blank: 'xr-blank' }

// gloss (tuỳ chọn): { tokenize(text) ➔ [{ text, entry }], onWord(entry) } ➔ chữ có trong từ điển gạch chấm, chạm để xem nghĩa.
export function XrayText({ segments, text, gloss }) {
  if (!segments && !gloss) return <>{text}</>
  const list = segments ?? [{ text, kind: null }]
  return list.map((s, i) => {
    const inner = gloss ? <Glossed text={s.text} gloss={gloss} /> : s.text
    return s.kind ? <mark key={i} className={KIND[s.kind]}>{inner}</mark> : <span key={i}>{inner}</span>
  })
}

function Glossed({ text, gloss }) {
  return gloss.tokenize(text).map((t, i) => (t.entry ? (
    <span key={i} role="button" tabIndex={0} className="gl-word"
      onClick={(e) => { e.stopPropagation(); gloss.onWord(t.entry) }}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); gloss.onWord(t.entry) } }}>{t.text}</span>
  ) : <span key={i}>{t.text}</span>))
}

// 🔄 Soi Từ Đồng Nghĩa: mảnh [{ text, color }] ➔ tô nền cùng màu cho cặp chữ cùng nghĩa.
export function SynText({ parts }) {
  return parts.map((p, i) => (p.color
    ? <mark key={i} className="rounded px-0.5 font-bold text-slate-900" style={{ background: p.color }}>{p.text}</mark>
    : <span key={i}>{p.text}</span>))
}

// Sơ Đồ Mũi Tên: tô đậm + gạch chân phần ĐUÔI chữ (-tion, -ly, -ing...) của đáp án đúng.
export function Ending({ text = '', suffixes = [] }) {
  const sorted = [...suffixes].sort((a, b) => b.length - a.length)
  return text.split(/(\s+)/).map((w, i) => {
    const m = /^([A-Za-z]+)(.*)$/.exec(w)
    const s = m && sorted.find((x) => m[1].length >= x.length + 3 && m[1].toLowerCase().endsWith(x))
    if (!s) return <span key={i}>{w}</span>
    const cut = m[1].length - s.length
    return <span key={i}>{m[1].slice(0, cut)}<b className="text-emerald-700 underline decoration-2 dark:text-emerald-300">{m[1].slice(cut)}</b>{m[2]}</span>
  })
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

/**
 * Tranh 16:9 sắc nét. Ưu tiên SVG nhúng thẳng (inlinePictures) ➔ không phụ thuộc đường dẫn web.
 * Link ngoài ➔ <img>; ảnh lỗi ➔ thử lại 1 lần, vẫn lỗi ➔ hiện khung mô tả tranh (không bao giờ hiện dấu [?]).
 */
export function Picture({ src, alt, desc, photo, filter }) {
  // V6: ảnh chụp thật (photo, đóng gói trong public/images/photos/) ưu tiên trước; lỗi ➔ quay về tranh SVG nhúng sẵn.
  const [photoFail, setPhotoFail] = useState(false)
  useEffect(() => { setPhotoFail(false) }, [photo])
  if (photo && !photoFail) {
    return (
      <figure className="mx-auto w-full max-w-[min(42rem,71dvh)]">
        <div className="aspect-video w-full overflow-hidden rounded-lg border border-slate-300 bg-white dark:border-slate-600">
          <img src={mediaUrl(photo)} alt={alt ?? ''} decoding="async" className="h-full w-full" style={{ objectFit: 'cover', filter }} onError={() => setPhotoFail(true)} />
        </div>
      </figure>
    )
  }
  return <SvgPicture src={src} alt={alt} desc={desc} filter={filter} />
}

function SvgPicture({ src, alt, desc, filter }) {
  const loader = inlineLoader(src)
  const [svg, setSvg] = useState(null)
  const [fail, setFail] = useState(0)
  useEffect(() => {
    let live = true
    setSvg(null)
    setFail(0)
    if (loader) loader().then((t) => { if (live) setSvg(t) }).catch(() => { if (live) setFail(1) })
    return () => { live = false }
  }, [src]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!src) return null
  const box = 'aspect-video w-full overflow-hidden rounded-lg border border-slate-300 bg-white dark:border-slate-600'
  let body
  if (svg) body = <div className={`${box} [&>svg]:block [&>svg]:h-full [&>svg]:w-full`} style={{ filter }} role="img" aria-label={alt ?? ''} dangerouslySetInnerHTML={{ __html: svg }} />
  else if (loader && !fail) body = <div className={`${box} animate-pulse bg-slate-100 dark:bg-slate-800`} />
  else if (fail < 2) {
    const url = mediaUrl(src) + (fail ? `?r=${Date.now()}` : '')
    body = (
      <div className={box}>
        <img key={url} src={url} alt={alt ?? ''} decoding="async" className="h-full w-full" style={{ objectFit: 'contain' }} onError={() => setFail((f) => f + 1)} />
      </div>
    )
  } else {
    body = <div className={`${box} flex items-center justify-center p-4 text-center text-sm text-slate-600 dark:text-slate-300`}>🖼 {desc || alt || ''}</div>
  }
  return <figure className="mx-auto w-full max-w-[min(42rem,71dvh)]">{body}</figure>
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

// Chữ tiếng Anh cần nhìn / nghe bọc trong dấu ` ` (data/cheatsheet.json) ➔ khối nền mờ, không bị ngắt giữa chừng.
export function Ticks({ text = '' }) {
  // Dấu gạch không ngắt dòng ➔ "-ity" không bị bẻ thành "-" và "ity".
  return text.replace(/(^|[\s`])-(?=\w)/g, '$1\u2011').split(/`([^`]+)`/).map((t, i) => (i % 2
    ? <span key={i} className="rounded-md bg-current/10 px-1 [box-decoration-break:clone]">{t}</span>
    : <span key={i}>{t}</span>))
}
