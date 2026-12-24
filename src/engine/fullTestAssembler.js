// Smart Full-200 Synthesizer
// Gom câu từ mọi file đề trong data/tests/ ➔ ghép đúng ma trận P1:6 P2:25 P3:39 P4:30 P5:30 P6:16 P7:54.
// Part có đoạn văn / hội thoại chung (3, 4, 6, 7) lấy nguyên cụm, không cắt rời.
// Kho chưa đủ ➔ không báo lỗi, chỉ ghi rõ Part nào thiếu bao nhiêu câu.

const partInfo = (config, part) => config.parts.find((p) => p.part === part)

/** Gom câu + cụm đoạn văn từ nhiều file đề. Ưu tiên file loại full_test nếu cấu hình bật. */
export function buildPool(testFiles = [], { preferFull = true } = {}) {
  const files = [...testFiles].sort((a, b) =>
    preferFull ? (b.type === 'full_test') - (a.type === 'full_test') : 0)
  const questions = []
  const groups = new Map()
  const seen = new Set()
  for (const f of files) {
    for (const g of f.groups ?? []) if (!groups.has(g.group_id)) groups.set(g.group_id, g)
    for (const q of f.questions ?? []) {
      if (seen.has(q.id)) continue
      seen.add(q.id)
      questions.push(q)
    }
  }
  return { questions, groups }
}

/** Chia câu của 1 Part thành các khối: mỗi cụm đoạn văn = 1 khối, câu lẻ = 1 khối. */
function blocksOf(questions, groups) {
  const blocks = []
  const byGroup = new Map()
  for (const q of questions) {
    if (q.group_id && groups.has(q.group_id)) {
      if (!byGroup.has(q.group_id)) {
        const b = { group: groups.get(q.group_id), questions: [] }
        byGroup.set(q.group_id, b)
        blocks.push(b)
      }
      byGroup.get(q.group_id).questions.push(q)
    } else blocks.push({ group: null, questions: [q] })
  }
  return blocks
}

/**
 * Ghép đề. Trả về:
 *  blocks: [{ part, group, questions: [{...q, number}] }] theo thứ tự Câu 1 ➔ 200
 *  questions: danh sách phẳng
 *  report: [{ part, name, need, have, missing }]
 *  complete: true khi đủ 200
 */
export function assembleFullTest(config, pool, cfg = {}) {
  const matrix = cfg.matrix ?? Object.fromEntries(config.parts.map((p) => [p.part, p.count]))
  const out = []
  const report = []
  let number = 1
  for (const part of Object.keys(matrix).map(Number).sort((a, b) => a - b)) {
    const need = Number(matrix[part])
    const info = partInfo(config, part)
    const startAt = info?.question_range?.[0] ?? number
    number = Math.max(number, startAt)
    // Câu đã có số thứ tự gốc (đề full thật) ➔ giữ đúng thứ tự đó; câu chưa có số ➔ xếp sau.
    const inPart = pool.questions
      .filter((q) => Number(q.part) === part)
      .map((q, i) => [q, i])
      .sort(([a, i], [b, j]) => (a.question_number ?? Infinity) - (b.question_number ?? Infinity) || i - j)
      .map(([q]) => q)
    let have = 0
    // Ưu tiên lấy NGUYÊN nhóm: nhóm to hơn số câu còn thiếu ➔ bỏ qua nếu phía sau còn nhóm vừa khít; không có mới cắt.
    const blocks = blocksOf(inPart, pool.groups)
    const used = new Set()
    for (let i = 0; i < blocks.length && have < need; i++) {
      const b = blocks[i]
      const left = need - have
      if (b.questions.length > left && blocks.some((x, j) => j > i && !used.has(j) && x.questions.length <= left)) continue
      used.add(i)
      const take = b.questions.slice(0, left)
      out.push({ part, group: b.group, questions: take.map((q) => ({ ...q, number: number++ })) })
      have += take.length
    }
    // Giữ số câu chuẩn của đề thật: Part sau luôn bắt đầu đúng số (vd Part 5 = Câu 101).
    number = startAt + need
    report.push({ part, name: info?.name ?? `Part ${part}`, need, have, missing: need - have })
  }
  const questions = out.flatMap((b) => b.questions)
  const total = Object.values(matrix).reduce((s, n) => s + Number(n), 0)
  return { blocks: out, questions, report, total, have: questions.length, complete: questions.length === total }
}

const roundTo = (v, step) => Math.round(v / step) * step

/**
 * Tra bảng quy đổi: số câu đúng ➔ điểm 5–495 của 1 phần.
 * Bảng nằm trong config (engine.full_test_assembler.score_table), là bảng GẦN ĐÚNG, không phải bảng chính thức của ETS.
 * Đề có ít hơn raw_max câu ➔ quy số câu đúng về thang raw_max trước khi tra.
 * Không có bảng ➔ dùng lại công thức tuyến tính cũ.
 */
export function convertSection(right, total, table, scale = [5, 495], step = 5) {
  if (!total) return null
  const [lo, hi] = scale
  if (Array.isArray(table) && table.length > 1) {
    const rawMax = table.length - 1
    const raw = Math.max(0, Math.min(rawMax, Math.round((right / total) * rawMax)))
    return table[raw]
  }
  return Math.min(hi, Math.max(lo, roundTo(lo + (right / total) * (hi - lo), step)))
}

/** Quy đổi điểm thô ➔ thang 990 theo bảng tra trong config. */
export function scoreTest(config, assembled, answers = {}, cfg = {}) {
  const scale = cfg.score_scale ?? { listening: [5, 495], reading: [5, 495], round_to: 5 }
  const table = cfg.score_table ?? {}
  const sectionOf = (part) => partInfo(config, part)?.section ?? (part <= 4 ? 'listening' : 'reading')
  const sec = { listening: { right: 0, total: 0 }, reading: { right: 0, total: 0 } }
  const lostByRule = new Map()
  const detail = assembled.questions.map((q) => {
    const picked = answers[q.id] ?? null
    const ok = picked === q.correct_answer
    const s = sec[sectionOf(Number(q.part))]
    s.total++
    if (ok) s.right++
    else lostByRule.set(q.rule_code, (lostByRule.get(q.rule_code) ?? 0) + 1)
    return { ...q, picked, ok }
  })
  const conv = (name) => convertSection(sec[name].right, sec[name].total, table[name], scale[name], scale.round_to ?? 5)
  const listening = conv('listening')
  const reading = conv('reading')
  const topLost = [...lostByRule.entries()]
    .map(([rule_code, lost]) => ({ rule_code, lost }))
    .sort((a, b) => b.lost - a.lost)
    .slice(0, cfg.top_weak_rules ?? 5)
  return {
    sections: sec,
    listening,
    reading,
    total: (listening ?? 0) + (reading ?? 0),
    right: sec.listening.right + sec.reading.right,
    count: detail.length,
    topLost,
    detail,
  }
}
