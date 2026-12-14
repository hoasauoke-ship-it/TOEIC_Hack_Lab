// 🎯 Bắn Tỉa Tử Huyệt: khoá vào mã mẹo sai nhiều nhất, bắn liên tục biến thể tới khi đúng liền `streak_goal` câu
// ➔ ăn mừng ➔ chuyển sang mã yếu kế tiếp. Hàm thuần, dùng chung nhật ký làm bài.
import { ruleAccuracy } from './endlessDrillStream.js'

/**
 * Xếp mã từ yếu nhất ➔ mạnh nhất. Mã đã làm (≥ min_attempts) xếp theo tỷ lệ đúng tăng dần;
 * chưa có dữ liệu ➔ dùng `fallback_rules` (mã dễ sập) rồi tới các mã còn lại.
 */
export function rankTargets(settings, { attempts = [], codes = [], skip = [] }) {
  const acc = ruleAccuracy(attempts)
  const min = settings?.min_attempts ?? 2
  const skipSet = new Set(skip)
  const pool = codes.filter((c) => !skipSet.has(c))
  const tried = pool.filter((c) => (acc.get(c)?.n ?? 0) >= min)
    .map((c) => ({ c, r: acc.get(c).ok / acc.get(c).n, n: acc.get(c).n }))
    .filter((x) => x.r < (settings?.strong_threshold ?? 0.85))
    .sort((a, b) => a.r - b.r || b.n - a.n)
    .map((x) => x.c)
  const fb = (settings?.fallback_rules ?? []).filter((c) => pool.includes(c) && !tried.includes(c))
  const rest = pool.filter((c) => !tried.includes(c) && !fb.includes(c))
  return [...tried, ...fb, ...rest]
}

export function accuracyOf(attempts, code) {
  const r = ruleAccuracy(attempts).get(code)
  return r ? Math.round((r.ok / r.n) * 100) : null
}
