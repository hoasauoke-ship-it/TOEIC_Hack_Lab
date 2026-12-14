// FSRS-4.5 + Speed-Gating
// Lập lịch ôn từng câu theo FSRS-4.5 (độ ổn định S, độ khó D, khả năng nhớ R),
// nhưng điểm chấm (grade) lấy từ PHẢN XẠ tính bằng mili-giây chứ không để người học tự chấm:
//   - "Phản xạ thần tốc": đúng + dưới thời gian chuẩn ➔ Good (dưới easy_ratio × chuẩn ➔ Easy)
//   - "Đúng nhưng còn chậm": đúng nhưng quá thời gian chuẩn ➔ Hard + ép quay lại luyện tốc độ sau vài phút
//   - "Sập bẫy": chọn sai / hết giờ ➔ Again (học lại ngay trong buổi)
// Mọi con số nằm ở config.engine.fsrs_reflex_scheduler.

export const DEFAULT_W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755]
const DECAY = -0.5
const FACTOR = 19 / 81
const DAY = 86400e3
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

export const VERDICT = { LIGHTNING: 'lightning', SLOW: 'slow', TRAP: 'trap' }
export const GRADE = { AGAIN: 1, HARD: 2, GOOD: 3, EASY: 4 }

const keyOf = (cfg) => cfg?.storage_key ?? 'thl_fsrs'
const weights = (cfg) => (Array.isArray(cfg?.w) && cfg.w.length === 17 ? cfg.w : DEFAULT_W)

export function loadCards(cfg) {
  try { return JSON.parse(localStorage.getItem(keyOf(cfg)) || '{}') } catch { return {} }
}
function saveCards(cfg, cards) {
  try { localStorage.setItem(keyOf(cfg), JSON.stringify(cards)) } catch { /* bỏ qua */ }
}

/** Thời gian chuẩn (ms) cho 1 câu của Part. */
export const standardMs = (cfg, part) => Number(cfg?.standard_seconds?.[String(part)] ?? 30) * 1000

/** Speed-Gate: phân 3 trạng thái từ kết quả + mili-giây. */
export function classify({ correct, ms, limitMs }) {
  if (!correct) return VERDICT.TRAP
  return !limitMs || ms <= limitMs ? VERDICT.LIGHTNING : VERDICT.SLOW
}

export function gradeOf({ correct, ms, limitMs }, cfg) {
  const v = classify({ correct, ms, limitMs })
  if (v === VERDICT.TRAP) return GRADE.AGAIN
  if (v === VERDICT.SLOW) return GRADE.HARD
  return limitMs && ms <= limitMs * (cfg?.easy_ratio ?? 0.5) ? GRADE.EASY : GRADE.GOOD
}

/** R(t) = (1 + FACTOR·t/S)^DECAY – xác suất còn nhớ sau t ngày. */
export function retrievability(card, now = Date.now()) {
  if (!card?.last || !card.s) return 0
  const t = Math.max(0, (now - card.last) / DAY)
  return Math.pow(1 + (FACTOR * t) / card.s, DECAY)
}

/** Số ngày tới lần ôn để R rơi đúng về mức mong muốn. */
export const intervalDays = (s, r = 0.9) => (s / FACTOR) * (Math.pow(r, 1 / DECAY) - 1)

const initD = (w, g) => clamp(w[4] - (g - 3) * w[5], 1, 10)
const nextD = (w, d, g) => clamp(w[7] * initD(w, 3) + (1 - w[7]) * (d - w[6] * (g - 3)), 1, 10)
const recallS = (w, d, s, r, g) =>
  s * (Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp(w[10] * (1 - r)) - 1) * (g === 2 ? w[15] : 1) * (g === 4 ? w[16] : 1) + 1)
const forgetS = (w, d, s, r) =>
  Math.min(s, w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp(w[14] * (1 - r)))

/** Tính thẻ mới sau 1 lần làm (thuần, không ghi bộ nhớ). */
export function nextCard(card, grade, now, cfg) {
  const w = weights(cfg)
  const retention = cfg?.desired_retention ?? 0.9
  let s, d
  if (!card?.last) {
    s = w[grade - 1]
    d = initD(w, grade)
  } else {
    const r = retrievability(card, now)
    d = nextD(w, card.d, grade)
    s = grade === GRADE.AGAIN ? forgetS(w, card.d, card.s, r) : recallS(w, card.d, card.s, r, grade)
  }
  s = clamp(s, 0.01, 36500)
  let due
  if (grade === GRADE.AGAIN) due = now + (cfg?.relearn_minutes ?? 1) * 60e3
  else if (grade === GRADE.HARD && cfg?.speed_gate_requeue !== false) due = now + (cfg?.speed_retry_minutes ?? 10) * 60e3
  else due = now + Math.max(1, Math.round(intervalDays(s, retention))) * DAY
  return {
    s: +s.toFixed(4), d: +d.toFixed(4), last: now, due,
    reps: (card?.reps ?? 0) + 1,
    lapses: (card?.lapses ?? 0) + (grade === GRADE.AGAIN ? 1 : 0),
    fast: (card?.fast ?? 0) + (grade >= GRADE.GOOD ? 1 : 0),
  }
}

/** Ghi 1 lần làm của 1 câu ➔ { verdict, grade, card }. */
export function recordReview(cfg, qid, { correct, ms, limitMs, now = Date.now() }) {
  const cards = loadCards(cfg)
  const verdict = classify({ correct, ms, limitMs })
  const grade = gradeOf({ correct, ms, limitMs }, cfg)
  const card = { ...nextCard(cards[qid], grade, now, cfg), v: verdict }
  cards[qid] = card
  saveCards(cfg, cards)
  return { verdict, grade, card }
}

/** Câu tới hạn ôn, câu R thấp nhất lên đầu. "Sập bẫy" trước, "còn chậm" sau. */
export function dueIds(cfg, now = Date.now(), cards = loadCards(cfg)) {
  const rank = { trap: 0, slow: 1, lightning: 2 }
  return Object.entries(cards)
    .filter(([, c]) => c.due <= now)
    .sort(([, a], [, b]) => (rank[a.v] ?? 3) - (rank[b.v] ?? 3) || retrievability(a, now) - retrievability(b, now))
    .map(([id]) => id)
}

/** Câu đang nằm ở làn "Đúng nhưng còn chậm" (chưa đạt tốc độ). */
export const speedLaneIds = (cfg, cards = loadCards(cfg)) =>
  Object.entries(cards).filter(([, c]) => c.v === VERDICT.SLOW).map(([id]) => id)

/** Đếm số câu theo trạng thái gần nhất. */
export function stats(cfg, now = Date.now()) {
  const cards = loadCards(cfg)
  const out = { total: 0, lightning: 0, slow: 0, trap: 0, due: 0 }
  for (const c of Object.values(cards)) {
    out.total++
    if (c.v) out[c.v]++
    if (c.due <= now) out.due++
  }
  return out
}
