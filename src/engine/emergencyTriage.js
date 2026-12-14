// Emergency Triage – lộ trình cứu điểm vài ngày cuối trước ngày thi.
// Gom các dạng dễ ăn điểm nhất cho người mất gốc (Part 5 đuôi từ, Part 2 hỏi đáp ngắn, Part 1 nhìn tranh, Part 6 từ nối)
// rồi chia đều cho số ngày còn lại. Mã đang yếu được xếp lên trước trong mỗi nhóm.
// Ngày cuối cùng luôn là "Tổng ôn" toàn bộ mã đã học.

const DAY = 86400e3
const keyOf = (cfg) => cfg?.storage_key ?? 'thl_exam_date'

export function loadExamDate(cfg) {
  try { return localStorage.getItem(keyOf(cfg)) || '' } catch { return '' }
}
export function saveExamDate(cfg, iso) {
  try { iso ? localStorage.setItem(keyOf(cfg), iso) : localStorage.removeItem(keyOf(cfg)) } catch { /* bỏ qua */ }
}

/** Số ngày còn lại tới ngày thi (hôm nay tính là 1 ngày luyện). Chưa đặt ngày ➔ default_days. */
export function daysLeft(cfg, examDate, now = Date.now()) {
  if (!examDate) return cfg?.default_days ?? 5
  const end = new Date(examDate + 'T00:00:00').getTime()
  const start = new Date(new Date(now).toDateString()).getTime()
  return Math.max(1, Math.min(cfg?.max_days ?? 30, Math.round((end - start) / DAY)))
}

/** Tỷ lệ đúng từng mã (nhật ký làm bài). */
function accuracy(attempts) {
  const m = new Map()
  for (const a of attempts) {
    if (!a.rule_code) continue
    const r = m.get(a.rule_code) ?? { n: 0, ok: 0 }
    r.n++
    if (a.correct) r.ok++
    m.set(a.rule_code, r)
  }
  return m
}

/**
 * Lập lộ trình.
 * @returns { days, groups: [{ key, label, icon, codes: [{ code, name, acc, n }] }], plan: [{ day, title, codes, minutes }] }
 */
export function plan(cfg, rules, attempts = [], { examDate } = {}) {
  const days = daysLeft(cfg, examDate)
  const acc = accuracy(attempts)
  const nameOf = new Map((rules?.list ?? []).map((r) => [r.rule_code, r.name]))
  const rate = (code) => { const a = acc.get(code); return a?.n ? Math.round((a.ok / a.n) * 100) : null }

  const groups = (cfg?.groups ?? []).map((g) => ({
    ...g,
    codes: g.codes
      .filter((c) => nameOf.has(c))
      .map((c, i) => ({ code: c, name: nameOf.get(c), acc: rate(c), n: acc.get(c)?.n ?? 0, order: i }))
      // chưa làm hoặc đang yếu ➔ lên trước; cùng mức giữ thứ tự dễ ➔ khó trong config
      .sort((a, b) => (a.acc ?? -1) - (b.acc ?? -1) || a.order - b.order),
  }))

  // Trộn vòng tròn các nhóm ➔ mỗi ngày có đủ Nghe + Đọc.
  const queue = []
  const maxLen = Math.max(0, ...groups.map((g) => g.codes.length))
  for (let i = 0; i < maxLen; i++) for (const g of groups) if (g.codes[i]) queue.push(g.codes[i].code)

  const studyDays = Math.max(1, days - (days > 1 ? 1 : 0))
  const perDay = Math.max(cfg?.min_rules_per_day ?? 3, Math.ceil(queue.length / studyDays))
  const out = []
  for (let d = 0; d < studyDays; d++) {
    const codes = queue.slice(d * perDay, (d + 1) * perDay)
    if (!codes.length) break
    out.push({ day: d + 1, title: `${cfg?.labels?.day ?? 'Ngày'} ${d + 1}`, codes, minutes: cfg?.minutes_per_day ?? 90 })
  }
  if (days > 1 || !out.length) out.push({ day: out.length + 1, title: cfg?.labels?.review ?? 'Tổng ôn', codes: queue, minutes: cfg?.minutes_per_day ?? 90, review: true })
  return { days, groups, plan: out }
}

/** Nhiệm vụ của hôm nay = ngày đầu tiên của lộ trình (lộ trình tự co lại khi ngày thi tới gần). */
export const today = (p) => p?.plan?.[0] ?? null
