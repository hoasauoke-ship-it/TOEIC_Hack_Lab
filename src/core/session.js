// Ghép câu hỏi thành các màn hình (block) + ghi kết quả luyện / thi.
import { logAttempt, logAttempts } from './progressStore.js'

const EXAM_KEY = 'thl_last_exam'

/** Danh sách câu ➔ block. Câu thuộc nhóm (Part 3/4/6/7) kéo theo cả nhóm, không bị cắt. */
export function blocksFor(pool, questions, { renumber = true } = {}) {
  const byId = new Map(pool.questions.map((q) => [q.id, q]))
  const seen = new Set()
  const blocks = []
  for (const q of questions) {
    if (!q || seen.has(q.id)) continue
    const g = q.group_id ? pool.groups.get(q.group_id) : null
    if (g) {
      const qs = (g.question_ids ?? []).map((id) => byId.get(id)).filter(Boolean)
      const list = qs.length ? qs : [q]
      list.forEach((x) => seen.add(x.id))
      blocks.push({ part: Number(q.part), group: g, questions: list })
    } else {
      seen.add(q.id)
      blocks.push({ part: Number(q.part), group: null, questions: [q] })
    }
  }
  if (!renumber) return blocks
  let n = 1
  return blocks.map((b) => ({ ...b, questions: b.questions.map((q) => ({ ...q, number: n++ })) }))
}

function entryFor(engine, q, group, picked, ms, mode) {
  const correct = picked != null && picked === q.correct_answer
  const tp = engine.trap_profiler
  const dmap = tp ? tp.distractorMap(q, group, tp.settings) : {}
  return {
    qid: q.base_id ?? q.id,
    part: Number(q.part),
    rule_code: q.rule_code,
    correct,
    ms: Math.round(ms),
    picked: picked ?? null,
    trap: correct || picked == null ? null : dmap[picked] ?? null,
    mode,
  }
}

/** Ghi 1 câu luyện tập vào nhật ký. Trả { correct, trap, dmap, ms }. */
export function recordPractice(engine, q, group, picked, ms) {
  const e = entryFor(engine, q, group, picked, ms, 'practice')
  logAttempt(e)
  const tp = engine.trap_profiler
  return { ...e, dmap: tp ? tp.distractorMap(q, group, tp.settings) : {} }
}

/** Nộp bài thi: ghi các câu đã khoanh vào nhật ký, trả danh sách dòng của bài thi này. */
export function recordExam(engine, blocks, answers, msById = {}) {
  const rows = blocks.flatMap((b) => b.questions.map((q) => entryFor(engine, q, b.group, answers[q.id], msById[q.id] ?? 0, 'exam')))
  logAttempts(rows.filter((r) => r.picked != null))
  return rows
}

/** Lưu & đọc kết quả thật của bài thi gần nhất (chưa thi ➔ null, tuyệt đối không bịa điểm). */
export function saveLastExam(summary) {
  try { localStorage.setItem(EXAM_KEY, JSON.stringify({ ...summary, at: Date.now() })) } catch { /* bỏ qua */ }
}

export function loadLastExam() {
  try {
    const raw = localStorage.getItem(EXAM_KEY)
    return raw ? JSON.parse(raw) : null
  } catch { return null }
}
