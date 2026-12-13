// Spaced Repetition & Weakness Radar
// Lưu lịch sử theo từng rule_code trong localStorage ➔ tính điểm thành thạo 0–100
// (tỷ lệ đúng × accuracy_weight + độ nhanh × speed_weight) ➔ xếp câu của mẹo yếu / bấm chậm lên trước.

const safeRead = (key) => {
  try { return JSON.parse(localStorage.getItem(key) || '{}') } catch { return {} }
}
const safeSave = (key, data) => {
  try { localStorage.setItem(key, JSON.stringify(data)) } catch { /* trình duyệt chặn bộ nhớ ➔ bỏ qua */ }
}

const keyOf = (cfg) => cfg?.storage_key ?? 'thl_mastery'

export const loadHistory = (cfg) => safeRead(keyOf(cfg))
export const resetHistory = (cfg) => safeSave(keyOf(cfg), {})

/** Điểm nhanh cho 1 lần làm: bấm trong fast_ratio × giới hạn ➔ 1; chạm giới hạn ➔ 0. */
export function speedScore(ms, limitMs, fastRatio = 0.5) {
  if (!limitMs) return 1
  const fast = limitMs * fastRatio
  if (ms <= fast) return 1
  if (ms >= limitMs) return 0
  return 1 - (ms - fast) / (limitMs - fast)
}

/** Ghi 1 lần làm. Trả về lịch sử mới. */
export function recordAttempt(cfg, ruleCode, { correct, ms, limitMs }) {
  if (!ruleCode) return loadHistory(cfg)
  const all = loadHistory(cfg)
  const r = all[ruleCode] ?? { attempts: 0, correct: 0, totalMs: 0, recent: [] }
  r.attempts += 1
  r.correct += correct ? 1 : 0
  r.totalMs += ms
  r.recent = [...r.recent, { c: correct ? 1 : 0, s: +speedScore(ms, limitMs, cfg?.fast_ratio).toFixed(3) }].slice(-(cfg?.recent_window ?? 10))
  r.lastAt = Date.now()
  all[ruleCode] = r
  safeSave(keyOf(cfg), all)
  return all
}

/** Điểm thành thạo 0–100 của 1 mã mẹo (dựa trên các lần gần nhất). */
export function mastery(cfg, history, ruleCode) {
  const r = history?.[ruleCode]
  if (!r || !r.recent?.length) return cfg?.new_rule_mastery ?? 0
  const n = r.recent.length
  const acc = r.recent.reduce((s, x) => s + x.c, 0) / n
  const spd = r.recent.reduce((s, x) => s + x.s, 0) / n
  const wa = cfg?.accuracy_weight ?? 0.7
  const ws = cfg?.speed_weight ?? 0.3
  return Math.round(((acc * wa + spd * ws) / (wa + ws)) * 100)
}

export function avgSeconds(history, ruleCode) {
  const r = history?.[ruleCode]
  return r?.attempts ? r.totalMs / r.attempts / 1000 : null
}

/** Radar: danh sách mã mẹo kèm % thành thạo, yếu nhất lên đầu. */
export function weaknessRadar(cfg, history, ruleCodes = []) {
  return ruleCodes
    .map((code) => ({
      rule_code: code,
      mastery: mastery(cfg, history, code),
      attempts: history?.[code]?.attempts ?? 0,
      avgSeconds: avgSeconds(history, code),
      weak: mastery(cfg, history, code) < (cfg?.weak_threshold ?? 60),
    }))
    .sort((a, b) => a.mastery - b.mastery || a.attempts - b.attempts)
}

/**
 * Xếp hàng câu hỏi cho chế độ Cày cụm mẹo.
 * 1) Câu làm sai đã tới hạn ôn (dueIds từ plugin spaced_repetition) ➔ đầu hàng.
 * 2) Mã mẹo điểm thấp ➔ trước. Cùng mã ➔ trộn ngẫu nhiên.
 */
export function orderQueue(cfg, history, questions = [], { dueIds = [], shuffle = true } = {}) {
  const due = new Set(cfg?.mix_due_wrong_questions === false ? [] : dueIds)
  const rand = new Map(questions.map((q) => [q.id, shuffle ? Math.random() : 0]))
  const score = new Map()
  for (const q of questions) if (!score.has(q.rule_code)) score.set(q.rule_code, mastery(cfg, history, q.rule_code))
  return [...questions].sort((a, b) =>
    (due.has(b.id) - due.has(a.id)) ||
    (score.get(a.rule_code) - score.get(b.rule_code)) ||
    (rand.get(a.id) - rand.get(b.id))
  )
}
