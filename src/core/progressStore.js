// Nhật ký làm bài dùng chung cho mọi thuật toán V3.0 (FSRS, MIRT, DVP, Bayesian).
// Mỗi lần khoanh = 1 dòng { qid, part, rule_code, level, correct, ms, limitMs, picked, trap, exposed, verdict, mode, at }.
// Lưu trong localStorage, giữ tối đa max_entries dòng gần nhất.
const KEY = 'thl_attempts_v3'

const safeRead = () => {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : [] } catch { return [] }
}
const safeSave = (list) => {
  try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* bộ nhớ đầy ➔ bỏ qua */ }
}

export const loadAttempts = () => safeRead()

export function logAttempts(entries, maxEntries = 3000) {
  const list = [...safeRead(), ...entries.map((e) => ({ at: Date.now(), ...e }))].slice(-maxEntries)
  safeSave(list)
  return list
}

export const logAttempt = (entry, maxEntries) => logAttempts([entry], maxEntries)

export function clearAttempts() {
  safeSave([])
  for (const k of ['thl_fsrs', 'thl_mastery', 'thl_srs', 'thl_last_exam']) {
    try { localStorage.removeItem(k) } catch { /* bỏ qua */ }
  }
}
