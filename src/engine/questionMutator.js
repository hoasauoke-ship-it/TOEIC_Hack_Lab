// Question Mutator – nhân bản biến thể đề vô hạn từ câu gốc.
// Mỗi biến thể = câu gốc + (1) đảo vị trí đáp án (đổi luôn chữ cái A/B/C/D nhắc trong lời giải)
//                          + (2) hoán đổi từ khoá cùng quy luật mặt chữ:
//                                · bộ 4 chữ cùng gốc (success / successful / successfully / succeed ➔ creation / creative / ...)
//                                · tên người có Mr. / Ms. / Dr., thứ trong tuần, tên thành phố (chỉ ở Part trong swap_parts)
// Biến thể giữ nguyên rule_code ➔ mẹo vẫn đúng, chỉ đổi "mặt" để não không học thuộc vị trí đáp án.
// Biến thể có id = <id gốc>~v<k> và base_id = id gốc ➔ FSRS / nhật ký ghi về câu gốc.

const LETTERS = ['A', 'B', 'C', 'D']
const LETTER_REF = /(^|[\s(,;:/➔])([A-D])(?=[\s,.):]|$)/g
const TEXT_FIELDS = ['signal_hint', 'visual_rule', 'trap_warning', 'explanation']

// Số ngẫu nhiên có hạt giống (cùng câu + cùng k ➔ cùng biến thể).
function hash(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}
function rng(seed) {
  let s = hash(String(seed)) || 1
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e6) / 1e6 }
}
const shuffleWith = (list, r) => list.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1])
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Thay nhiều chữ cùng lúc (chữ dài trước, đúng ranh giới chữ). map: { cũ: mới } */
export function replaceWords(text, map) {
  if (!text || !map || !Object.keys(map).length) return text
  const keys = Object.keys(map).sort((a, b) => b.length - a.length)
  const re = new RegExp(`(^|[^A-Za-z])(${keys.map(esc).join('|')})(?![A-Za-z])`, 'g')
  return text.replace(re, (_, pre, w) => pre + map[w])
}

const NON_OPT_PREFIX = /\b(?:Room|Hall|Gate|Lot|Building|Floor|Booth|Zone|Dock|Bay|Suite|Section|Wing|Track|Line|Bus|Route|Plan|Grade|Tier)\s+$/i

/** Đổi chữ cái đáp án được nhắc trong lời giải theo hoán vị perm { cũ: mới }, né A.M., tên phòng/cổng và cụm 'A or B', 'A few', 'A couple'. */
export const remapLetters = (text, perm) => {
  if (!text) return text
  return text.replace(LETTER_REF, (m, pre, k, offset) => {
    const at = offset + pre.length
    const before = text.slice(0, at)
    const after = text.slice(at + 1)
    if (/^\.M\b/i.test(after)) return m
    if (NON_OPT_PREFIX.test(before)) return m
    if (/['"‘“]$/.test(before) && /^\s+[a-z]/i.test(after)) return m
    if (k === 'A' && /^\s+(?:or\s+B|few|couple)\b/i.test(after)) return m
    if (k === 'B' && /\bA\s+or\s+$/i.test(before)) return m
    return pre + (perm[k] ?? k)
  })
}

// ---------- (2) hoán đổi từ khoá ----------

const SUFFIXES = [['tion', /(tion|sion)$/], ['ness', /ness$/], ['ity', /ity$/], ['ence', /(ence|ance)$/], ['ment', /ment$/],
  ['ly', /ly$/], ['ive', /ive$/], ['ful', /ful$/], ['ous', /ous$/], ['ent', /(ent|ant)$/], ['able', /(able|ible)$/]]
const suffixClass = (w) => SUFFIXES.find(([, re]) => re.test(w))?.[0] ?? 'base'

/** Bộ 4 chữ cùng gốc: nếu 4 đáp án đúng bằng 1 bộ ➔ chọn bộ khác, đổi theo vị trí trong bộ. */
function familyMap(q, families, r) {
  const opts = Object.values(q.options ?? {})
  if (opts.length !== 4) return null
  const idx = families.findIndex((f) => f.length === 4 && opts.every((o) => f.includes(o)) && new Set(opts).size === 4)
  if (idx < 0) return null
  // Chỉ đổi sang bộ có CÙNG đuôi ở từng vị trí (-tion ↔ -tion, -ive ↔ -ive...) ➔ lời giải nhắc đuôi từ vẫn đúng.
  const shape = (f) => f.map(suffixClass).join('|')
  const others = families.filter((f, i) => i !== idx && f.length === 4 && shape(f) === shape(families[idx]))
  if (!others.length) return null
  const to = others[Math.floor(r() * others.length)]
  return Object.fromEntries(families[idx].map((w, i) => [w, to[i]]))
}

/** Tên người, thứ, thành phố có trong chữ ➔ đổi sang chữ khác cùng loại (mỗi chữ gốc ➔ 1 chữ mới, không trùng). */
function tokenMap(texts, sets, r) {
  const joined = texts.filter(Boolean).join('\n')
  const map = {}
  const titled = new Set([...joined.matchAll(/\b(Mr|Ms|Mrs|Dr)\. ([A-Z][a-z]+)/g)].map((m) => m[2]))
  const pools = [
    { found: [...titled], pool: sets.surnames ?? [] },
    ...(sets.lists ?? []).map((list) => ({ found: list.filter((w) => new RegExp(`(^|[^A-Za-z])${esc(w)}(?![A-Za-z])`).test(joined)), pool: list })),
  ]
  for (const { found, pool } of pools) {
    const free = shuffleWith(pool.filter((w) => !found.includes(w)), r)
    found.forEach((w, i) => { if (free[i]) map[w] = free[i] })
  }
  return map
}

// ---------- (1) đảo đáp án ----------

function permutation(keys, r, fixed) {
  if (fixed) return Object.fromEntries(keys.map((k) => [k, k]))
  const to = shuffleWith(keys, r)
  return Object.fromEntries(keys.map((k, i) => [k, to[i]]))
}

function applyToQuestion(q, { perm, words, k, gid }) {
  const sw = (t) => replaceWords(t, words)
  const keys = Object.keys(q.options)
  const options = {}
  for (const key of keys) options[perm[key]] = sw(q.options[key])
  const ordered = Object.fromEntries(LETTERS.filter((L) => L in options).map((L) => [L, options[L]]))
  const out = {
    ...q,
    id: `${q.id}~v${k}`,
    base_id: q.base_id ?? q.id,
    variant: k,
    group_id: gid ?? q.group_id,
    question_text: sw(q.question_text),
    options: ordered,
    correct_answer: perm[q.correct_answer],
    xray_keywords: (q.xray_keywords ?? []).map(sw),
    translation_vi: q.translation_vi ? sw(q.translation_vi) : q.translation_vi,
  }
  for (const f of TEXT_FIELDS) if (q[f]) out[f] = remapLetters(sw(q[f]), perm)
  // V7.0: dịch nghĩa từng đáp án (Phao Cứu Sinh) đi theo chữ cái mới; câu hỏi dịch đổi tên / thứ như câu gốc.
  if (q.options_vi) {
    const ov = {}
    for (const key of keys) if (q.options_vi[key]) ov[perm[key]] = sw(q.options_vi[key])
    out.options_vi = Object.fromEntries(LETTERS.filter((L) => L in ov).map((L) => [L, ov[L]]))
  }
  if (q.question_vi) out.question_vi = sw(q.question_vi)
  if (q.trap_types) out.trap_types = Object.fromEntries(Object.entries(q.trap_types).map(([key, v]) => [perm[key], v]))
  if (q.transcript && (q.part === 1 || q.part === 2)) {
    const spoken = Object.entries(ordered).map(([L, t]) => '(' + L + ') ' + t).join(' ')
    out.transcript = (q.part === 2 ? out.question_text + ' ' : '') + spoken
  }
  return out
}

const isFixed = (settings, q) =>
  (settings.fixed_order_rules ?? []).includes(q.rule_code) || Object.values(q.options ?? {}).every((o) => /^\[\d\]$/.test(o.trim()))

/** Biến thể thứ k của 1 câu lẻ. */
export function mutateQuestion(settings, q, k) {
  const r = rng(`${q.id}#${k}`)
  const swap = (settings.swap_parts ?? []).includes(Number(q.part))
  // Câu có dịch nghĩa (translation_vi) ➔ không đổi bộ chữ cùng gốc (tránh lệch nghĩa với bản dịch); tên / thứ / thành phố vẫn đổi.
  const fam = (settings.family_rules ?? []).includes(q.rule_code) && !q.translation_vi ? familyMap(q, settings.families ?? [], r) : null
  const names = swap ? tokenMap([q.question_text, ...Object.values(q.options ?? {})], settings.swap_sets ?? {}, r) : {}
  const words = { ...names, ...(fam ?? {}) }
  return applyToQuestion(q, { perm: permutation(Object.keys(q.options ?? {}), r, isFixed(settings, q)), words, k })
}

/** Biến thể thứ k của cả 1 nhóm (Part 3/4/6/7): đoạn văn giữ nguyên, từng câu đảo đáp án riêng. */
export function mutateGroup(settings, group, questions, k) {
  const gid = `${group.group_id}~v${k}`
  const qs = questions.map((q) => {
    const r = rng(`${q.id}#${k}`)
    const fam = (settings.family_rules ?? []).includes(q.rule_code) && !q.translation_vi ? familyMap(q, settings.families ?? [], r) : null
    return applyToQuestion(q, { perm: permutation(Object.keys(q.options ?? {}), r, isFixed(settings, q)), words: fam ?? {}, k, gid })
  })
  return {
    group: { ...group, group_id: gid, base_group_id: group.group_id, question_ids: qs.map((q) => q.id) },
    questions: qs,
  }
}

const signature = (q) => [q.question_text, ...Object.values(q.options)].join('|')

/**
 * Sinh kho biến thể cho toàn bộ pool: mỗi câu gốc ➔ tối đa variants_per_question biến thể không trùng.
 * Trả { questions, groups(Map) } – chỉ gồm biến thể (câu gốc vẫn ở pool gốc).
 */
export function expand(settings, pool) {
  const per = settings.variants_per_question ?? 9
  const questions = []
  const groups = new Map()
  const byGroup = new Map()
  for (const q of pool.questions) {
    if (q.group_id && pool.groups.has(q.group_id)) {
      if (!byGroup.has(q.group_id)) byGroup.set(q.group_id, [])
      byGroup.get(q.group_id).push(q)
      continue
    }
    const seen = new Set([signature(q)])
    for (let k = 1, made = 0; k <= per * 4 && made < per; k++) {
      const v = mutateQuestion(settings, q, k)
      const sig = signature(v)
      if (seen.has(sig)) continue
      seen.add(sig)
      questions.push(v)
      made++
    }
  }
  for (const [gid, list] of byGroup) {
    const g = pool.groups.get(gid)
    const ordered = (g.question_ids ?? []).map((id) => list.find((q) => q.id === id)).filter(Boolean)
    const seen = new Set([ordered.map(signature).join('#')])
    for (let k = 1, made = 0; k <= per * 4 && made < per; k++) {
      const v = mutateGroup(settings, g, ordered, k)
      const sig = v.questions.map(signature).join('#')
      if (seen.has(sig)) continue
      seen.add(sig)
      groups.set(v.group.group_id, v.group)
      questions.push(...v.questions)
      made++
    }
  }
  return { questions, groups }
}

/** Gộp pool gốc + biến thể thành 1 kho luyện (cho Cày Liên Tục, Luyện 1 mã). */
export function mergePools(pool, variants) {
  return {
    questions: [...pool.questions, ...variants.questions],
    groups: new Map([...pool.groups, ...variants.groups]),
  }
}

/** Đếm số câu luyện được của từng mã mẹo (gốc + biến thể). */
export function countByRule(drillPool) {
  const m = new Map()
  for (const q of drillPool.questions) m.set(q.rule_code, (m.get(q.rule_code) ?? 0) + 1)
  return m
}

/**
 * Hàng đợi luyện 1 mã: câu gốc trước (xáo), rồi biến thể xen kẽ giữa các câu gốc.
 * Bảo đảm tối thiểu min_per_rule câu (thiếu ➔ quay vòng lại từ đầu với biến thể mới).
 */
export function ruleQueue(settings, drillPool, code, { size, seed = Date.now() } = {}) {
  const want = size ?? settings.min_per_rule ?? 20
  const r = rng(`${code}@${seed}`)
  const list = drillPool.questions.filter((q) => q.rule_code === code)
  if (!list.length) return []
  const originals = shuffleWith(list.filter((q) => !q.base_id), r)
  const variants = shuffleWith(list.filter((q) => q.base_id), r)
  const out = [...originals, ...variants]
  let k = 100
  while (out.length < want && originals.length) {
    for (const q of originals) {
      if (q.group_id) continue
      out.push(mutateQuestion(settings, q, k++))
      if (out.length >= want) break
    }
    if (originals.every((q) => q.group_id)) break
  }
  return out
}
