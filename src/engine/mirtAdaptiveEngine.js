// MIRT – Multidimensional Item Response Theory (mô hình bù trừ, mỗi câu tải lên đúng 1 chiều kỹ năng)
// 4 chiều kỹ năng vi mô (config.engine.mirt_adaptive_engine.dimensions):
//   sound = Bắt âm đuôi (P1–P2) · gist = Bắt ý chính / chuyển hướng (P3–P4)
//   form  = Nhìn mặt chữ / đuôi từ (P5–P6) · scan = Quét từ khoá / ánh xạ (P7)
// Năng lực θ mỗi chiều ước lượng bằng EAP (lưới −4..4) với tiên nghiệm N(ρ·θ_chung, 1):
// các chiều có tương quan ρ nên làm ít câu ở 1 chiều vẫn mượn được thông tin từ chiều khác.
// Xác suất đúng: P(θ) = c + (1 − c) / (1 + e^(−a(θ − b))), c = 1 / số đáp án (đoán mò).
// Điều phối câu: chọn câu cho thông tin Fisher lớn nhất tại θ ➔ câu nằm đúng vùng ranh giới năng lực.

const GRID = Array.from({ length: 81 }, (_, i) => -4 + i * 0.1)
const normPdf = (x, mu = 0, sd = 1) => Math.exp(-0.5 * ((x - mu) / sd) ** 2)

export const dimensions = (cfg) => cfg?.dimensions ?? [
  { key: 'sound', parts: [1, 2] }, { key: 'gist', parts: [3, 4] }, { key: 'form', parts: [5, 6] }, { key: 'scan', parts: [7] },
]

export const dimOf = (cfg, part) => dimensions(cfg).find((d) => d.parts.includes(Number(part)))?.key ?? null

/** Tham số câu: a (độ phân biệt), b (độ khó), c (đoán mò). Câu có irt_a / irt_b riêng thì dùng luôn. */
export function itemParams(cfg, q) {
  const nOpt = q.nOpt ?? (q.options ? Object.keys(q.options).length : Number(q.part) === 2 ? 3 : 4)
  return {
    a: Number(q.irt_a ?? cfg?.discrimination ?? 1.3),
    b: Number(q.irt_b ?? cfg?.level_difficulty?.[q.level ?? 'medium'] ?? 0),
    c: 1 / nOpt,
  }
}

export const prob = (theta, { a, b, c }) => c + (1 - c) / (1 + Math.exp(-a * (theta - b)))

/** Thông tin Fisher của 3PL tại θ. */
export function information(theta, it) {
  const p = prob(theta, it)
  const q = 1 - p
  return (it.a ** 2 * (p - it.c) ** 2 * q) / ((1 - it.c) ** 2 * p)
}

function eap(responses, priorMean, priorSd) {
  let num = 0, den = 0, num2 = 0
  for (const t of GRID) {
    let like = normPdf(t, priorMean, priorSd)
    for (const r of responses) {
      const p = prob(t, r.item)
      like *= r.correct ? p : 1 - p
    }
    num += t * like
    num2 += t * t * like
    den += like
  }
  if (!den) return { theta: priorMean, se: priorSd }
  const mean = num / den
  return { theta: mean, se: Math.sqrt(Math.max(0, num2 / den - mean * mean)) }
}

/** θ ➔ % năng lực dễ đọc (0–100). */
export const percentOf = (theta) => Math.round(100 / (1 + Math.exp(-1.2 * theta)))

/**
 * Ước lượng năng lực từ nhật ký làm bài.
 * attempts: [{ part, level, correct, nOpt? }] ➔ { overall, dims: { key: { theta, se, n, percent } } }
 */
export function estimate(cfg, attempts = []) {
  const window = cfg?.recent_window ?? 400
  const rows = attempts.slice(-window).filter((a) => a.part).map((a) => ({
    dim: dimOf(cfg, a.part),
    correct: !!a.correct,
    item: itemParams(cfg, { part: a.part, level: a.level, nOpt: a.nOpt }),
  }))
  const overall = eap(rows, 0, 1)
  const rho = cfg?.correlation ?? 0.6
  const dims = {}
  for (const d of dimensions(cfg)) {
    const own = rows.filter((r) => r.dim === d.key)
    const est = eap(own, rho * overall.theta, Math.sqrt(1 - rho * rho))
    dims[d.key] = { ...est, n: own.length, percent: percentOf(est.theta), parts: d.parts, label: d.label }
  }
  return { overall: { ...overall, n: rows.length, percent: percentOf(overall.theta) }, dims }
}

/** Chiều kỹ năng yếu nhất (θ thấp nhất). */
export const weakestDim = (est) =>
  Object.entries(est.dims).sort(([, a], [, b]) => a.theta - b.theta)[0]?.[0] ?? null

/**
 * Xếp câu theo độ "vừa sức": thông tin Fisher cao nhất tại θ của chiều chứa câu đó.
 * Ưu tiên chiều yếu nhất (dim_boost). Có thể khoá 1 chiều bằng opts.dim.
 */
export function rankByBoundary(cfg, est, questions = [], { dim = null, exclude = new Set() } = {}) {
  const weak = weakestDim(est)
  const boost = cfg?.weak_dim_boost ?? 1.25
  return questions
    .filter((q) => !exclude.has(q.id))
    .map((q) => {
      const k = dimOf(cfg, q.part)
      const theta = est.dims[k]?.theta ?? 0
      const info = information(theta, itemParams(cfg, q)) * (k === weak ? boost : 1)
      return { q, k, info, p: prob(theta, itemParams(cfg, q)) }
    })
    .filter((r) => !dim || r.k === dim)
    .sort((a, b) => b.info - a.info || Math.random() - 0.5)
}
