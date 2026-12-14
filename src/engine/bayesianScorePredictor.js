// Bayesian Score Estimator
// Dự báo khoảng điểm TOEIC 10–990 (Listening / Reading riêng) ngay cả khi mới làm vài câu.
// - Mỗi Part: tỷ lệ đúng ~ Beta(α0, β0) tiên nghiệm (config.prior_accuracy × prior_strength),
//   cập nhật bằng các lần làm gần đây (câu cũ nhẹ ký dần theo half_life_days).
// - Điểm thô 1 phần = Σ (số câu Part trong đề thật × tỷ lệ đúng Part). Phương sai = độ bất định Beta + nhiễu nhị thức.
// - Quy ra điểm bằng bảng tra (engine.full_test_assembler.score_table) ➔ khoảng tin cậy credible (mặc định 80%).
// - "Nút thắt cổ chai": 3 mã mẹo mà nâng lên mức mục tiêu sẽ cộng nhiều điểm nhất.

const DAY = 86400e3
const Z = { 0.5: 0.674, 0.8: 1.2816, 0.9: 1.6449, 0.95: 1.96 }

function lookup(table, raw, scale = [5, 495]) {
  if (!Array.isArray(table) || table.length < 2) {
    return scale[0] + (raw / 100) * (scale[1] - scale[0])
  }
  const max = table.length - 1
  const x = Math.max(0, Math.min(max, (raw / 100) * max))
  const i = Math.floor(x)
  const f = x - i
  return i >= max ? table[max] : table[i] * (1 - f) + table[i + 1] * f
}
const round5 = (v) => Math.round(v / 5) * 5

function weightOf(a, now, halfLife) {
  if (!halfLife || !a.at) return 1
  return Math.pow(0.5, (now - a.at) / (halfLife * DAY))
}

/** Hậu nghiệm Beta của từng Part ➔ { part: { mean, var, n, alpha, beta } } */
export function partPosteriors(cfg, config, attempts = [], now = Date.now()) {
  const strength = cfg?.prior_strength ?? 6
  const out = {}
  for (const p of config.parts) {
    const prior = Number(cfg?.prior_accuracy?.[String(p.part)] ?? 0.5)
    let a = prior * strength, b = (1 - prior) * strength, n = 0
    for (const x of attempts) {
      if (Number(x.part) !== p.part) continue
      const w = weightOf(x, now, cfg?.half_life_days ?? 30)
      if (x.correct) a += w; else b += w
      n++
    }
    const mean = a / (a + b)
    out[p.part] = { part: p.part, mean, var: (a * b) / ((a + b) ** 2 * (a + b + 1)), n, alpha: a, beta: b, section: p.section, count: p.count }
  }
  return out
}

/** Dự báo 1 phần (listening / reading) ➔ { mean, lo, hi, rawMean, rawSd, n } */
function section(name, posts, table, z) {
  const rows = Object.values(posts).filter((p) => p.section === name)
  const total = rows.reduce((s, p) => s + p.count, 0) || 100
  const k = 100 / total
  let mean = 0, v = 0, n = 0
  for (const p of rows) {
    mean += p.count * p.mean * k
    v += (p.count * k) ** 2 * p.var + p.count * k * k * p.mean * (1 - p.mean)
    n += p.n
  }
  const sd = Math.sqrt(v)
  const lo = Math.max(0, mean - z * sd), hi = Math.min(100, mean + z * sd)
  return {
    mean: round5(lookup(table, mean)), lo: round5(lookup(table, lo)), hi: round5(lookup(table, hi)),
    rawMean: +mean.toFixed(1), rawSd: +sd.toFixed(1), n,
    slope: (lookup(table, Math.min(100, mean + 1)) - lookup(table, Math.max(0, mean - 1))) / 2 || 5,
  }
}

/**
 * Dự báo điểm. tableCfg = config.engine.full_test_assembler (lấy score_table).
 * ➔ { listening, reading, total: { mean, lo, hi }, parts, n, confidence }
 */
export function predict(cfg, config, attempts = [], tableCfg = {}, now = Date.now()) {
  const posts = partPosteriors(cfg, config, attempts, now)
  const z = Z[cfg?.credible_level ?? 0.8] ?? 1.2816
  const table = tableCfg?.score_table ?? {}
  const listening = section('listening', posts, table.listening, z)
  const reading = section('reading', posts, table.reading, z)
  const halfL = (listening.hi - listening.lo) / 2, halfR = (reading.hi - reading.lo) / 2
  const half = Math.sqrt(halfL ** 2 + halfR ** 2)
  const mean = listening.mean + reading.mean
  const n = listening.n + reading.n
  return {
    listening, reading,
    total: { mean, lo: Math.max(10, round5(mean - half)), hi: Math.min(990, round5(mean + half)) },
    parts: posts,
    n,
    confidence: n >= (cfg?.confident_after ?? 120) ? 'high' : n >= 30 ? 'medium' : 'low',
  }
}

/**
 * Nút thắt cổ chai: mã mẹo nào nâng lên target_accuracy sẽ cộng nhiều điểm nhất.
 * Số câu/đề của 1 mã = số câu Part ÷ số mã của Part (hoặc rule.weight nếu có).
 * Điểm cộng ≈ số câu/đề × (mục tiêu − tỷ lệ đúng hiện tại) × điểm mỗi câu (độ dốc bảng tra).
 */
export function bottlenecks(cfg, config, rules, attempts = [], prediction, top = 3) {
  const target = cfg?.target_accuracy ?? 0.9
  const strength = cfg?.prior_strength ?? 6
  const byRule = new Map()
  for (const a of attempts) {
    if (!a.rule_code) continue
    const r = byRule.get(a.rule_code) ?? { n: 0, ok: 0 }
    r.n++
    if (a.correct) r.ok++
    byRule.set(a.rule_code, r)
  }
  const partsCount = new Map(config.parts.map((p) => [p.part, p.count]))
  const rulesPerPart = new Map()
  for (const r of rules.list) rulesPerPart.set(r.part, (rulesPerPart.get(r.part) ?? 0) + 1)
  return rules.list
    .map((r) => {
      const post = prediction.parts[r.part]
      const st = byRule.get(r.rule_code) ?? { n: 0, ok: 0 }
      const acc = (st.ok + (post?.mean ?? 0.5) * strength / 2) / (st.n + strength / 2)
      const perTest = Number(r.weight ?? (partsCount.get(r.part) ?? 0) / (rulesPerPart.get(r.part) || 1))
      const slope = (post?.section === 'listening' ? prediction.listening.slope : prediction.reading.slope)
      const gain = Math.max(0, perTest * (target - acc) * slope)
      return { rule_code: r.rule_code, name: r.name, part: r.part, acc: Math.round(acc * 100), attempts: st.n, perTest: +perTest.toFixed(1), gain: Math.round(gain) }
    })
    .filter((r) => r.gain > 0)
    .sort((a, b) => b.gain * (b.attempts ? 1 : 0.7) - a.gain * (a.attempts ? 1 : 0.7))
    .slice(0, top)
}
