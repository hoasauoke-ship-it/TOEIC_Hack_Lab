// Endless Drill Stream – băng chuyền luyện hàng loạt không điểm dừng (cấp tốc cho người mất gốc).
// Mỗi lần gọi take(n) ➔ n màn hình mới (câu lẻ hoặc cả nhóm Part 3/4/6/7), không bao giờ hết.
// Cách chọn câu tiếp theo:
//   1. Câu vừa sai ➔ quay lại sau requeue_gap màn, dưới dạng BIẾN THỂ mới (đảo đáp án) để không học thuộc vị trí.
//   2. Mỗi due_every màn ➔ chèn 1 câu FSRS tới hạn ôn.
//   3. Còn lại ➔ bốc thăm mã mẹo có trọng số: mã đang yếu (đúng < weak_threshold%) × weak_boost,
//      mã ưu tiên dễ ăn điểm (config.engine.emergency_triage.priority_rules) × priority_boost.
//      Trong 1 mã: câu chưa gặp trước, tránh câu đã ra trong recent_window màn gần nhất.
import { blocksFor } from '../core/session.js'
import { mutateQuestion, mutateGroup } from './questionMutator.js'

const pickWeighted = (items, weightOf) => {
  const total = items.reduce((s, x) => s + weightOf(x), 0)
  let t = Math.random() * total
  for (const x of items) { t -= weightOf(x); if (t <= 0) return x }
  return items.at(-1)
}

/** Tỷ lệ đúng từng mã từ nhật ký làm bài. */
export function ruleAccuracy(attempts = []) {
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
 * Tạo băng chuyền.
 * @param settings  config.engine.endless_drill_stream
 * @param ctx { drillPool, engine, attempts, filter: { parts?, codes? }, stages?: [{ parts, blocks }] }
 *   stages (roi600_priority): đi lần lượt từng chặng Part theo thứ tự dễ ăn điểm, hết vòng lặp lại.
 */
export function createStream(settings, { drillPool, engine, attempts = [], filter = {}, stages = null }) {
  const parts = filter.parts?.length ? new Set(filter.parts.map(Number)) : null
  const codes = filter.codes?.length ? new Set(filter.codes) : null
  const fits = (q) => (!parts || parts.has(Number(q.part))) && (!codes || codes.has(q.rule_code))
  const pool = drillPool.questions.filter(fits)
  const byRule = new Map()
  for (const q of pool) {
    if (!byRule.has(q.rule_code)) byRule.set(q.rule_code, [])
    byRule.get(q.rule_code).push(q)
  }
  const ruleCodes = [...byRule.keys()]
  const acc = ruleAccuracy(attempts)
  const priority = new Set(engine.emergency_triage?.settings?.priority_rules ?? [])
  const mut = engine.question_mutator?.settings ?? {}
  const fs = engine.fsrs_reflex_scheduler
  const byBase = new Map(pool.map((q) => [q.base_id ?? q.id, q]))

  const shownCount = new Map() // base id ➔ số lần đã ra trong băng chuyền
  const recent = [] // base id gần đây
  const requeue = [] // { due, q }
  let served = 0
  let mutK = 500

  const weightOf = (code) => {
    const a = acc.get(code)
    const rate = a?.n ? (a.ok / a.n) * 100 : null
    let w = 1
    if (rate == null) w *= settings.new_rule_boost ?? 1.3
    else if (rate < (settings.weak_threshold ?? 70)) w *= settings.weak_boost ?? 2
    if (priority.has(code)) w *= settings.priority_boost ?? 1.5
    return w
  }

  const baseOf = (q) => q.base_id ?? q.id
  const pickInRule = (code) => {
    const list = byRule.get(code) ?? []
    const fresh = list.filter((q) => !recent.includes(baseOf(q)))
    const cand = fresh.length ? fresh : list
    // ít gặp nhất trước, câu gốc trước biến thể
    const min = Math.min(...cand.map((q) => shownCount.get(baseOf(q)) ?? 0))
    const low = cand.filter((q) => (shownCount.get(baseOf(q)) ?? 0) === min)
    const orig = low.filter((q) => !q.base_id)
    const from = orig.length ? orig : low
    return from[Math.floor(Math.random() * from.length)]
  }

  const freshVariant = (q) => {
    if (!q.group_id) return { questions: [mutateQuestion(mut, drillPool.questions.find((x) => x.id === baseOf(q)) ?? q, mutK++)], pool: drillPool }
    const g = drillPool.groups.get(q.group_id)
    if (!g) return null
    const members = (g.question_ids ?? []).map((id) => drillPool.questions.find((x) => x.id === id)).filter(Boolean)
    const v = mutateGroup(mut, g, members, mutK++)
    return { questions: v.questions, pool: { questions: v.questions, groups: new Map([[v.group.group_id, v.group]]) } }
  }

  // Chặng hiện tại (theo số màn đã ra) ➔ chỉ bốc mã thuộc các Part của chặng đó.
  const plan = (stages ?? []).map((st) => ({ ...st, codes: ruleCodes.filter((c) => st.parts.includes(Number(byRule.get(c)[0].part))) }))
    .filter((st) => st.codes.length && st.blocks > 0)
  const cycle = plan.reduce((s, st) => s + st.blocks, 0)
  const stageCodes = () => {
    if (!cycle) return null
    let k = served % cycle
    for (const st of plan) { if (k < st.blocks) return st.codes; k -= st.blocks }
    return null
  }

  const nextQuestion = () => {
    const i = requeue.findIndex((r) => r.due <= served)
    if (i >= 0) return { requeued: requeue.splice(i, 1)[0].q }
    if (fs && settings.due_every && served > 0 && served % settings.due_every === 0) {
      const inStage = stageCodes()
      const due = fs.dueIds(fs.settings).map((id) => byBase.get(id)).filter((q) => q && !recent.includes(baseOf(q)) && (!inStage || inStage.includes(q.rule_code)))
      if (due.length) return { q: due[0] }
    }
    if (!ruleCodes.length) return null
    return { q: pickInRule(pickWeighted(stageCodes() ?? ruleCodes, weightOf)) }
  }

  function take(n = 3) {
    const out = []
    for (let i = 0; i < n; i++) {
      const pick = nextQuestion()
      if (!pick) break
      let block
      if (pick.requeued) {
        const v = freshVariant(pick.requeued)
        if (!v) continue
        block = blocksFor(v.pool, v.questions, { renumber: false })[0]
        if (block) block = { ...block, requeued: true }
      } else {
        block = blocksFor(drillPool, [pick.q], { renumber: false })[0]
      }
      if (!block) continue
      for (const q of block.questions) {
        const b = baseOf(q)
        shownCount.set(b, (shownCount.get(b) ?? 0) + 1)
        recent.push(b)
      }
      while (recent.length > (settings.recent_window ?? 12)) recent.shift()
      served++
      out.push(block)
    }
    return out
  }

  /** Báo kết quả 1 câu ➔ sai thì hẹn quay lại dưới dạng biến thể mới. */
  function feedback(q, correct) {
    if (correct || !settings.requeue_wrong) return
    if (requeue.some((r) => baseOf(r.q) === baseOf(q))) return
    requeue.push({ due: served + (settings.requeue_gap ?? 4), q })
  }

  return { take, feedback, size: pool.length, rules: ruleCodes.length }
}
