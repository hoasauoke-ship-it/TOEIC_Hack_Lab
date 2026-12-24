// Thuật toán Chống Nản (Anti-Frustration) cho người mất gốc.
// - Theo dõi chuỗi sai liên tiếp. Sai đủ settings.wrong_streak (mặc định 2) câu liền ➔ "cứu nguy":
//     1) chen ngay settings.easy_count câu SIÊU CƠ BẢN (ưu tiên Part 5 nhìn đuôi từ dễ nhất: settings.easy_rules),
//     2) hiện 1 câu động viên ngắn (settings.messages),
//     3) câu được chen tự bật sẵn gợi ý nấc 1 (khoanh từ mỏ neo) ➔ khoanh đúng để lấy lại tự tin.
// - Đúng 1 câu ➔ xoá chuỗi sai. Hàm thuần, không React.

const LEVEL_RANK = { easy: 0, medium: 1, hard: 2 }

export function createTracker(settings = {}) {
  const need = settings.wrong_streak ?? 2
  let wrong = 0
  let rescues = 0
  return {
    /** Ghi 1 câu. Trả { rescue: true, message } khi cần cứu nguy. */
    record(correct) {
      if (correct) { wrong = 0; return { rescue: false, wrong } }
      wrong++
      if (wrong >= need) {
        wrong = 0
        const msgs = settings.messages ?? []
        const message = msgs.length ? msgs[rescues % msgs.length] : ''
        rescues++
        return { rescue: true, message, wrong: need }
      }
      return { rescue: false, wrong }
    },
    get wrongStreak() { return wrong },
    get rescues() { return rescues },
  }
}

/** Điểm "dễ" của 1 câu: càng nhỏ càng dễ (mã dễ đứng trước trong easy_rules, mức easy, câu ngắn). */
function easeScore(settings, q) {
  const rules = settings.easy_rules ?? []
  const ri = rules.indexOf(q.rule_code)
  const lv = LEVEL_RANK[q.level] ?? 1
  const len = (q.question_text ?? '').length
  return (ri === -1 ? 50 : ri) * 10 + lv * 30 + len / 40
}

/**
 * Chọn câu siêu cơ bản từ kho luyện. avoid = Set id (gốc) vừa làm để không lặp.
 * Trả mảng câu (đã gắn rescue = true, auto_hint = 1).
 */
export function pickEasy(settings = {}, drillPool, { avoid = new Set(), count, seed = Date.now() } = {}) {
  const n = count ?? settings.easy_count ?? 1
  const parts = settings.easy_parts ?? [5]
  const rules = new Set(settings.easy_rules ?? [])
  const all = (drillPool?.questions ?? []).filter((q) => parts.includes(Number(q.part)) && !q.group_id)
  let list = all.filter((q) => (rules.size ? rules.has(q.rule_code) : true) && (q.level ?? 'easy') !== 'hard' && !avoid.has(q.base_id ?? q.id))
  if (list.length < n) list = all.filter((q) => !avoid.has(q.base_id ?? q.id))
  list.sort((a, b) => easeScore(settings, a) - easeScore(settings, b))
  // trộn nhẹ trong nhóm dễ nhất để không gặp mãi 1 câu
  const top = list.slice(0, Math.max(n, settings.pool_top ?? 24))
  let s = Math.abs(Math.floor(seed)) % 2147483647 || 1
  const rnd = () => { s = (s * 48271) % 2147483647; return s / 2147483647 }
  const picked = []
  const used = new Set()
  while (picked.length < n && used.size < top.length) {
    const q = top[Math.floor(rnd() * top.length)]
    const key = q.base_id ?? q.id
    if (used.has(key)) continue
    used.add(key)
    picked.push({ ...q, rescue: true, auto_hint: settings.auto_hint_level ?? 1 })
  }
  return picked
}
