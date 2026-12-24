// 🎯 ROI 600+: thuật toán ưu tiên theo "tỷ suất ăn điểm" cho người mất gốc.
// (1) stages(): xếp băng chuyền Cày Liên Tục theo đúng thứ tự dễ ăn điểm nhất
//     Part 5 ➔ Part 1 ➔ Part 2 ➔ Part 6 ➔ Part 3/4 ➔ Part 7 (không bao giờ ném Part 7 lên đầu),
//     số màn mỗi chặng co / giãn theo độ chính xác hiện tại (yếu ➔ thêm màn, đã vững ➔ bớt màn).
// (2) target600(): tính còn thiếu bao nhiêu câu đúng ở mỗi Part để chạm mốc 600 (Listening + Reading),
//     dựa trên bảng quy đổi trong config + độ chính xác dự báo (Bayesian) từng Part.
// Hàm thuần, không React. Số chỉnh ở config.engine.roi600_priority.

const DEFAULT_STAGES = [
  { parts: [5], blocks: 8 }, { parts: [1], blocks: 4 }, { parts: [2], blocks: 6 },
  { parts: [6], blocks: 2 }, { parts: [3, 4], blocks: 3 }, { parts: [7], blocks: 2 },
]

/** Độ chính xác từng Part từ nhật ký: { part: { n, ok, rate } } */
export function partAccuracy(attempts = []) {
  const m = {}
  for (const a of attempts) {
    const p = Number(a.part)
    if (!p) continue
    m[p] ??= { n: 0, ok: 0 }
    m[p].n++
    if (a.correct) m[p].ok++
  }
  for (const v of Object.values(m)) v.rate = v.n ? v.ok / v.n : null
  return m
}

/**
 * Danh sách chặng (lặp vòng) cho băng chuyền.
 * Part đã vững (≥ strong_accuracy, ≥ min_attempts câu) ➔ số màn × strong_factor; Part yếu (< weak_accuracy) ➔ × weak_factor.
 */
export function stages(settings = {}, attempts = []) {
  const acc = partAccuracy(attempts)
  const min = settings.min_attempts ?? 5
  return (settings.stages ?? DEFAULT_STAGES).map((st) => {
    const rows = st.parts.map((p) => acc[p]).filter((r) => r && r.n >= min)
    const rate = rows.length ? rows.reduce((s, r) => s + r.ok, 0) / rows.reduce((s, r) => s + r.n, 0) : null
    let blocks = st.blocks
    if (rate != null && rate >= (settings.strong_accuracy ?? 0.85)) blocks = Math.max(1, Math.round(blocks * (settings.strong_factor ?? 0.5)))
    else if (rate != null && rate < (settings.weak_accuracy ?? 0.6)) blocks = Math.round(blocks * (settings.weak_factor ?? 1.5))
    return { parts: st.parts, blocks }
  })
}

/** Số câu đúng tối thiểu để 1 phần đạt `score` theo bảng quy đổi (bảng 0 ➔ raw_max, đề thật `total` câu). */
export function correctNeeded(table = [], score, total = 100, rawMax = 100) {
  const i = table.findIndex((v) => v >= score)
  if (i < 0) return total
  return Math.ceil((i * total) / rawMax)
}

/**
 * Mục tiêu 600+: chia số câu đúng cần có của mỗi phần cho các Part theo trọng số ROI
 * (Part dễ ăn điểm gánh nhiều hơn, mỗi Part tối đa max_accuracy), rồi so với độ chính xác dự báo hiện tại.
 * @param partRate  { part: tỷ lệ đúng dự báo 0..1 }
 * @returns { goal, sections: { listening, reading }, parts: [{ part, count, target, now, missing }], missingTotal }
 */
export function target600(settings = {}, config = {}, partRate = {}) {
  const goal = settings.goal ?? 600
  const ft = config.engine?.full_test_assembler ?? {}
  const table = ft.score_table ?? {}
  const counts = Object.fromEntries((config.parts ?? []).map((p) => [p.part, p.count]))
  const roi = settings.roi_weight ?? { 1: 1, 2: 0.8, 3: 0.6, 4: 0.6, 5: 0.9, 6: 0.75, 7: 0.5 }
  const cap = settings.max_accuracy ?? 0.95
  const split = settings.section_split ?? { listening: goal / 2, reading: goal / 2 }
  const sections = { listening: [1, 2, 3, 4], reading: [5, 6, 7] }
  const parts = []
  const out = {}
  for (const [sec, list] of Object.entries(sections)) {
    const total = list.reduce((s, p) => s + (counts[p] ?? 0), 0)
    const need = correctNeeded(table[sec] ?? [], split[sec], total, table.raw_max ?? 100)
    // tìm hệ số f sao cho Σ min(cap, roi×f) × count = need (chia đôi 40 lần)
    let lo = 0
    let hi = 10
    const sum = (f) => list.reduce((s, p) => s + Math.min(cap, (roi[p] ?? 0.5) * f) * (counts[p] ?? 0), 0)
    for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (sum(mid) < need) lo = mid; else hi = mid }
    for (const p of list) {
      const count = counts[p] ?? 0
      const target = Math.ceil(Math.min(cap, (roi[p] ?? 0.5) * hi) * count)
      const now = Math.round((partRate[p] ?? settings.prior_accuracy ?? 0.3) * count)
      parts.push({ part: p, count, target, now, missing: Math.max(0, target - now) })
    }
    out[sec] = { need, total, score: split[sec] }
  }
  return { goal, sections: out, parts, missingTotal: parts.reduce((s, p) => s + p.missing, 0) }
}
