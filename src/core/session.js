// Ghép câu hỏi thành các "màn hình" (block) cho phòng thi CBT + ghi kết quả vào các thuật toán.
import { logAttempt, logAttempts } from './progressStore.js'

/**
 * Danh sách câu ➔ block. Câu thuộc nhóm (Part 3/4/6/7) kéo theo cả nhóm, đúng thứ tự question_ids.
 * Đánh số lại 1 ➔ N nếu renumber = true (luyện tập); đề full giữ số gốc (q.number).
 */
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

/** Gom tới khi đủ ~size câu (nhóm câu không bị cắt). */
export function takeQuestions(pool, ordered, size) {
  const out = []
  let count = 0
  const seenGroups = new Set()
  for (const q of ordered) {
    if (count >= size) break
    if (q.group_id) {
      if (seenGroups.has(q.group_id)) continue
      seenGroups.add(q.group_id)
      count += pool.groups.get(q.group_id)?.question_ids?.length ?? 1
    } else count++
    out.push(q)
  }
  return out
}

function entryFor(engine, q, group, picked, ms, mode, timed = false) {
  const correct = picked != null && picked === q.correct_answer
  const fs = engine.fsrs_reflex_scheduler
  const tp = engine.trap_profiler
  const limitMs = fs && timed ? fs.standardMs(fs.settings, q.part) : null // Phản Xạ TẮT ➔ không chấm chậm
  const dmap = tp ? tp.distractorMap(q, group, tp.settings) : {}
  const verdict = fs ? fs.classify({ correct, ms, limitMs }) : correct ? 'lightning' : 'trap'
  return {
    qid: q.base_id ?? q.id, part: Number(q.part), rule_code: q.rule_code, level: q.level ?? 'medium',
    nOpt: Object.keys(q.options ?? {}).length, correct, ms: Math.round(ms), limitMs, picked: picked ?? null,
    trap: correct || picked == null ? null : dmap[picked] ?? null,
    exposed: [...new Set(Object.values(dmap))], verdict, mode,
  }
}

/** Ghi 1 câu luyện tập: FSRS + radar mẹo + nhật ký chung. Trả { correct, verdict, trap, dmap, ms, limitMs }. */
export function recordPractice(engine, q, group, picked, ms, timed = false) {
  const e = entryFor(engine, q, group, picked, ms, 'practice', !!timed)
  const fs = engine.fsrs_reflex_scheduler
  if (fs) fs.recordReview(fs.settings, q.base_id ?? q.id, { correct: e.correct, ms: e.ms, limitMs: e.limitMs })
  const sched = engine.adaptive_scheduler
  if (sched) sched.recordAttempt(sched.settings, q.rule_code, { correct: e.correct, ms: e.ms, limitMs: e.limitMs })
  logAttempt(e)
  const tp = engine.trap_profiler
  return { ...e, dmap: tp ? tp.distractorMap(q, group, tp.settings) : {} }
}

/** Nộp bài thi: ghi mọi câu (bỏ trống = sai) vào nhật ký, trả về danh sách dòng của bài thi này. */
export function recordExam(engine, blocks, answers, msById = {}, timed = false) {
  const rows = blocks.flatMap((b) => b.questions.map((q) => entryFor(engine, q, b.group, answers[q.id], msById[q.id] ?? 0, 'exam', !!timed)))
  // Nhật ký học chỉ ghi câu đã khoanh (mở đề xem thử rồi nộp không làm sai lệch dự báo); bảng điểm bài thi vẫn tính câu bỏ trống là sai.
  logAttempts(rows.filter((r) => r.picked != null))
  return rows
}
