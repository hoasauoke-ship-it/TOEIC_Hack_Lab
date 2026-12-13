// Chạy: npm run check:data
// 1) Mọi file .json trong config/ + data/ đúng cú pháp
// 2) Mọi file đề trong data/tests/ khớp khuôn data/schema.json
// 3) rule_code có trong data/rules_index.json, group_id trỏ đúng nhóm, đáp án đúng nằm trong options, id không trùng
//    Part 1: image_url bắt buộc, file tranh phải có trong public/
// 4) Mọi file đề đã được đăng ký ở manifest + config (gọi register --check)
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

// 4) Đăng ký đề
try {
  execFileSync(process.execPath, [join(root, 'scripts/register_tests.mjs'), '--check'], { stdio: 'inherit' })
} catch { bad++ }

console.log(bad ? `\n${bad} lỗi dữ liệu.` : '✓ Dữ liệu sạch: JSON đúng cú pháp, đúng khuôn, đã đăng ký đủ.')
process.exit(bad ? 1 : 0)
