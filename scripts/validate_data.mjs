// Chạy: npm run check:data
// 1) Mọi file .json trong config/ + data/ đúng cú pháp
// 2) Mọi file đề trong data/tests/ khớp khuôn data/schema.json
// 3) rule_code có trong data/rules_index.json, group_id trỏ đúng nhóm, đáp án đúng nằm trong options, id không trùng
//    Part 1: image_url bắt buộc, file tranh phải có trong public/
// 4) V7.0 Viet-Sound: 100 Âm Thanh đủ 100 chữ, mọi cách đọc bồi KHÔNG chứa ký hiệu phiên âm quốc tế;
//    options_vi khớp chữ cái đáp án; lines_vi ghép lại đúng passage (Part 3/4)
// 4b) cheatsheet.json: đủ trường, rule_codes có thật và có câu luyện
// 5) Mọi file đề đã được đăng ký ở manifest + config (gọi register --check)
import Ajv2020 from 'ajv/dist/2020.js'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { root, readText, readJson, listAllJson, listTestFiles, TESTS_DIR } from './lib.mjs'

let bad = 0
const fail = (msg) => { bad++; console.log('✗ ' + msg) }

// 1) Cú pháp JSON
for (const p of listAllJson()) {
  try { JSON.parse(readText(p)) } catch (e) { fail(`${p}: JSON hỏng ➔ ${e.message}`) }
}

// 2) + 3) Nội dung đề
const ajv = new Ajv2020({ allErrors: true, strict: false })
const validate = ajv.compile(readJson('data/schema.json'))
const rulesIndex = readJson('data/rules_index.json')
const parts = Array.isArray(rulesIndex.parts) ? rulesIndex.parts : Object.values(rulesIndex.parts ?? {})
const ruleCodes = new Set(parts.flatMap((p) => (p.rules ?? []).map((r) => r.rule_code)))
const seenIds = new Map()

for (const file of listTestFiles()) {
  let t
  try { t = readJson(`${TESTS_DIR}/${file}`) } catch { continue } // đã báo ở bước 1
  if (!validate(t)) {
    for (const e of validate.errors.slice(0, 15)) fail(`${file}${e.instancePath || ''}: ${e.message}${e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : ''}`)
    if (validate.errors.length > 15) fail(`${file}: còn ${validate.errors.length - 15} lỗi khuôn nữa`)
  }
  const groups = new Set((t.groups ?? []).map((g) => g.group_id))
  for (const q of t.questions ?? []) {
    const where = `${file} ${q.id}`
    if (seenIds.has(q.id)) fail(`${where}: id trùng với ${seenIds.get(q.id)}`)
    else seenIds.set(q.id, file)
    if (q.rule_code && !ruleCodes.has(q.rule_code)) fail(`${where}: rule_code "${q.rule_code}" không có trong rules_index.json`)
    if (q.group_id && !groups.has(q.group_id)) fail(`${where}: group_id "${q.group_id}" không có trong groups`)
    if (q.options && q.correct_answer && !(q.correct_answer in q.options)) fail(`${where}: correct_answer "${q.correct_answer}" không nằm trong options`)
    // Part 1 bắt buộc có tranh. Đường dẫn tương đối ➔ tính từ public/ (vd images/part1/<id>.svg) và file phải tồn tại.
    if (Number(q.part) === 1) {
      if (!q.image_url) fail(`${where}: Part 1 phải có image_url (vd "images/part1/${q.id}.svg")`)
      else if (!/^(https?:|data:)/.test(q.image_url) && !existsSync(join(root, 'public', q.image_url.replace(/^\.?\//, ''))))
        fail(`${where}: không thấy file tranh public/${q.image_url}`)
    }
  }
}

// 4) Viet-Sound + dịch nghĩa Phao Cứu Sinh
const IPA = /[əɪʊɔɑæʌɛʃʒθðŋˈˌːɜɒɐɹɾʔ]/
try {
  const s100 = readJson('data/survival_sounds_100.json').words ?? []
  if (s100.length !== 100) fail(`data/survival_sounds_100.json: cần đúng 100 chữ, đang có ${s100.length}`)
  const dup = s100.map((e) => e.w.toLowerCase()).filter((w, i, a) => a.indexOf(w) !== i)
  if (dup.length) fail(`data/survival_sounds_100.json: chữ bị trùng ➔ ${dup.join(', ')}`)
  for (const e of s100) {
    if (!e.w || !e.say || !e.vi) fail(`data/survival_sounds_100.json "${e.w}": thiếu w / say / vi`)
    if (IPA.test(e.say ?? '')) fail(`data/survival_sounds_100.json "${e.w}": say có ký hiệu phiên âm quốc tế ➔ chỉ viết bằng chữ Việt`)
  }
  for (const [w, say] of Object.entries(readJson('data/viet_sound.json').words ?? {}))
    if (IPA.test(say)) fail(`data/viet_sound.json "${w}": có ký hiệu phiên âm quốc tế`)
  const pairs = readJson('data/confusable_pairs.json').pairs ?? []
  for (const [i, p] of pairs.entries()) {
    for (const e of [p.a, p.b]) {
      if (!e?.w || !e?.say || !e?.vi) fail(`data/confusable_pairs.json [${i}]: mỗi chữ cần w / say / vi`)
      else if (IPA.test(e.say)) fail(`data/confusable_pairs.json "${e.w}": say có ký hiệu phiên âm quốc tế`)
    }
  }
  for (const src of ['data/listen_phonetics.json', 'data/survival_glossary.json'])
    for (const e of readJson(src).words ?? []) if (e.say && IPA.test(e.say)) fail(`${src} "${e.w}": say có ký hiệu phiên âm quốc tế`)
} catch (e) { fail(`Viet-Sound: ${e.message}`) }
const norm = (t = '') => t.split(/\s+/).join(' ').trim()
for (const file of listTestFiles()) {
  let t
  try { t = readJson(`${TESTS_DIR}/${file}`) } catch { continue }
  for (const q of t.questions ?? []) {
    for (const k of Object.keys(q.options_vi ?? {})) if (!(k in (q.options ?? {}))) fail(`${file} ${q.id}: options_vi có "${k}" nhưng options không có`)
  }
  for (const g of t.groups ?? []) {
    if (!g.lines_vi?.length) continue
    const whole = norm(g.passages?.join(' ') ?? g.passage ?? '')
    if (norm(g.lines_vi.map((l) => l.en).join(' ')) !== whole) fail(`${file} ${g.group_id}: lines_vi[].en ghép lại không khớp passage (sửa lời thoại thì sửa cả lines_vi)`)
  }
}

// 4b) Phao Thi Bỏ Túi: đủ trường, đủ 7 Part (3–6 chiêu mỗi Part), rule_codes có thật, cùng Part và có câu để luyện
const partOf = new Map(parts.flatMap((p) => (p.rules ?? []).map((r) => [r.rule_code, Number(p.part)])))
const drillable = new Set(listTestFiles().flatMap((f) => { try { return (readJson(`${TESTS_DIR}/${f}`).questions ?? []).map((q) => q.rule_code) } catch { return [] } }))
try {
  const tricks = readJson('data/cheatsheet.json').tricks ?? []
  const ids = new Set()
  for (const t of tricks) {
    const where = `data/cheatsheet.json ${t.id}`
    if (ids.has(t.id)) fail(`${where}: id trùng`)
    ids.add(t.id)
    for (const k of ['id', 'rate', 'title', 'see', 'pick', 'example', 'avoid']) if (typeof t[k] !== 'string' || !t[k].trim()) fail(`${where}: thiếu ${k}`)
    if (!['do', 'uoc_luong'].includes(t.basis)) fail(`${where}: basis phải là "do" hoặc "uoc_luong"`)
    if (t.basis === 'do' && !(t.sample > 0)) fail(`${where}: số đo phải ghi sample (số lần đo)`)
    if (!t.example?.includes('➔')) fail(`${where}: example thiếu mũi tên ➔`)
    if (!Array.isArray(t.rule_codes) || !t.rule_codes.length) fail(`${where}: thiếu rule_codes`)
    for (const c of t.rule_codes ?? []) {
      if (!ruleCodes.has(c)) fail(`${where}: rule_code "${c}" không có trong rules_index.json`)
      else if (partOf.get(c) !== t.part) fail(`${where}: rule_code "${c}" không thuộc Part ${t.part}`)
      else if (!drillable.has(c)) fail(`${where}: rule_code "${c}" chưa có câu luyện`)
    }
  }
  for (let p = 1; p <= 7; p++) {
    const n = tricks.filter((t) => t.part === p).length
    if (n < 3 || n > 6) fail(`data/cheatsheet.json: Part ${p} có ${n} chiêu (cần 3–6)`)
  }
} catch (e) { fail(`Phao Thi Bỏ Túi: ${e.message}`) }

// 5) Đăng ký đề
try {
  execFileSync(process.execPath, [join(root, 'scripts/register_tests.mjs'), '--check'], { stdio: 'inherit' })
} catch { bad++ }

console.log(bad ? `\n${bad} lỗi dữ liệu.` : '✓ Dữ liệu sạch: JSON đúng cú pháp, đúng khuôn, đã đăng ký đủ.')
process.exit(bad ? 1 : 0)
