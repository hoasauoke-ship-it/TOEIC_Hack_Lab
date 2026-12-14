// Dynamic Pacing & Time-Decay
// Quản lý ngân sách thời gian thực chiến (đặc biệt 75 phút Reading).
// - Mỗi Part có số giây mục tiêu / câu (config.engine.dynamic_pacing_controller.target_seconds).
// - Time-Decay: khi đang chậm hơn kế hoạch, thời gian cho phép ở mỗi câu co lại theo tỷ lệ
//   (thời gian còn lại / thời gian cần theo kế hoạch), nhưng không thấp hơn min_factor.
// - Dừng quá lâu ở 1 câu/nhóm câu ➔ 'warn' rồi 'skip' (gợi ý Cắm cờ & đi tiếp để giữ điểm các câu dễ phía sau).

export const targetFor = (cfg, part) => Number(cfg?.target_seconds?.[String(part)] ?? 40)

/** Tổng số giây mục tiêu cho danh sách câu (mỗi câu chỉ cần { part }). */
export const planSeconds = (cfg, questions = []) => questions.reduce((s, q) => s + targetFor(cfg, q.part), 0)

/**
 * Đánh giá nhịp độ tại 1 thời điểm.
 * input: { block: [câu đang xem], dwellSec, sectionLeftSec, remaining: [câu chưa làm, gồm cả block] }
 * ➔ { level: 'ok'|'warn'|'skip', allowSec, dwellSec, paceSec, factor }
 *   paceSec > 0: đang dư giờ; < 0: đang thiếu giờ so với kế hoạch.
 */
export function assess(cfg, { block = [], dwellSec = 0, sectionLeftSec = Infinity, remaining = [] }) {
  const need = planSeconds(cfg, remaining)
  const paceSec = Number.isFinite(sectionLeftSec) ? Math.round(sectionLeftSec - need) : 0
  const factor = need > 0 && Number.isFinite(sectionLeftSec)
    ? Math.max(cfg?.min_factor ?? 0.6, Math.min(1, sectionLeftSec / need))
    : 1
  const allowSec = Math.round(planSeconds(cfg, block) * factor)
  const warnAt = allowSec * (cfg?.warn_ratio ?? 1)
  const skipAt = allowSec * (cfg?.skip_ratio ?? 1.6)
  const level = dwellSec >= skipAt ? 'skip' : dwellSec >= warnAt ? 'warn' : 'ok'
  return { level, allowSec, dwellSec: Math.round(dwellSec), paceSec, factor: +factor.toFixed(2) }
}

/** Ghép thông báo từ mẫu trong config.labels (thay {dwell}, {allow}, {pace}). */
export function message(labels = {}, res) {
  const tpl = res.level === 'skip' ? labels.pacing_skip : res.level === 'warn' ? labels.pacing_warn : null
  if (!tpl) return null
  return tpl.replace('{dwell}', res.dwellSec).replace('{allow}', res.allowSec).replace('{pace}', Math.abs(res.paceSec))
}

/** Bộ đếm thời gian theo từng nhóm câu (để biết đã dừng bao lâu ở mỗi màn hình). */
export function createDwellClock() {
  const spent = new Map()
  let cur = null
  let since = 0
  const flush = (now) => { if (cur != null) spent.set(cur, (spent.get(cur) ?? 0) + (now - since)) }
  return {
    enter(key, now = Date.now()) { flush(now); cur = key; since = now },
    pause(now = Date.now()) { flush(now); cur = null },
    dwellMs(key, now = Date.now()) { return (spent.get(key) ?? 0) + (cur === key ? now - since : 0) },
    total(now = Date.now()) { let s = 0; for (const v of spent.values()) s += v; return s + (cur != null ? now - since : 0) },
    snapshot() { return new Map(spent) },
  }
}
