// Chạy: npm run register        ➔ tự đăng ký mọi file đề trong data/tests/ vào
//                                  data/tests/tests_manifest.json + config/app_config.json (mục test_sets)
//       npm run register -- --check ➔ chỉ kiểm tra, có chỗ lệch thì báo lỗi (dùng trong CI)
// Đề bị xoá khỏi data/tests/ ➔ tự gỡ khỏi 2 danh sách. Thứ tự giữ như cũ, đề mới thêm vào cuối.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { root, readText, readJson, listTestFiles, MANIFEST, CONFIG, TESTS_DIR } from './lib.mjs'

const checkOnly = process.argv.includes('--check')
const today = new Date().toISOString().slice(0, 10)

// Đọc thông tin từ từng file đề. File hỏng cú pháp ➔ bỏ qua (validate_data sẽ báo lỗi).
const found = []
for (const file of listTestFiles()) {
  try {
    const t = readJson(`${TESTS_DIR}/${file}`)
    found.push({
      file,
      test_id: t.test_id ?? file.replace(/\.json$/i, '').toUpperCase(),
      title: t.title ?? file,
      type: t.type ?? 'rule_drill',
      source: t.source ?? '',
      total_questions: Array.isArray(t.questions) ? t.questions.length : 0,
    })
  } catch (e) {
    console.log(`⚠ Bỏ qua ${file}: JSON hỏng (${e.message})`)
  }
}

// Giữ thứ tự cũ, file mới nối vào cuối.
function merge(oldList, keyOf, make) {
  const byKey = new Map(found.map((f) => [f.file, f]))
  const out = []
  for (const old of oldList ?? []) {
    const f = byKey.get(keyOf(old))
    if (f) { out.push(make(f, old)); byKey.delete(f.file) }
  }
  for (const f of byKey.values()) out.push(make(f, null))
  return out
}

// --- tests_manifest.json ---
const manifest = readJson(MANIFEST)
const newTests = merge(manifest.tests, (e) => e.file, (f, old) => ({
  ...old, test_id: f.test_id, file: f.file, type: f.type, title: f.title, total_questions: f.total_questions,
}))
const manifestChanged = JSON.stringify(newTests) !== JSON.stringify(manifest.tests)

// --- config/app_config.json (chỉ thay đúng mảng test_sets, giữ nguyên cách trình bày phần còn lại) ---
const configText = readText(CONFIG)
const config = JSON.parse(configText)
const newSets = merge(config.test_sets, (e) => String(e.file ?? '').replace(/^data\/tests\//, ''), (f, old) => ({
  test_id: f.test_id, title: f.title, type: f.type, file: `${TESTS_DIR}/${f.file}`,
  total_questions: f.total_questions, source: f.source || old?.source || '', status: old?.status ?? 'ready',
  ...Object.fromEntries(Object.entries(old ?? {}).filter(([k]) => !['test_id', 'title', 'type', 'file', 'total_questions', 'source', 'status'].includes(k))),
}))
const configChanged = JSON.stringify(newSets) !== JSON.stringify(config.test_sets)

const changes = []
for (const f of found) {
  if (!manifest.tests?.some((e) => e.file === f.file)) changes.push(`+ ${f.file} (manifest)`)
  if (!config.test_sets?.some((e) => String(e.file).endsWith('/' + f.file))) changes.push(`+ ${f.file} (config)`)
}
for (const e of manifest.tests ?? []) if (!found.some((f) => f.file === e.file)) changes.push(`- ${e.file} (manifest, file không còn)`)
if ((manifestChanged || configChanged) && !changes.length) changes.push('~ cập nhật số câu / tiêu đề / nguồn')

if (!manifestChanged && !configChanged) {
  console.log(`✓ ${found.length} file đề đã đăng ký đủ ở manifest + config.`)
  process.exit(0)
}

if (checkOnly) {
  console.log('✗ Danh sách đề lệch với thư mục data/tests/:\n  ' + changes.join('\n  '))
  console.log('➔ Chạy: npm run register')
  process.exit(1)
}

// Ghi manifest: mỗi đề 1 dòng cho dễ đọc trên điện thoại.
const line = (o) => '    ' + JSON.stringify(o).replace(/","/g, '", "').replace(/":/g, '": ').replace(/,"/g, ', "').replace(/^\{/, '{ ').replace(/\}$/, ' }')
const { tests: _old, ...rest } = manifest
const manifestText = JSON.stringify({ ...rest, updated_at: today }, null, 2).replace(/\n\}$/, ',\n  "tests": [\n' + newTests.map(line).join(',\n') + '\n  ]\n}') + '\n'
writeFileSync(join(root, MANIFEST), manifestText, 'utf8')

// Ghi config: tìm "test_sets": [ ... ] và thay mảng đó.
const start = configText.indexOf('"test_sets"')
if (start < 0) throw new Error('config thiếu mục "test_sets"')
const open = configText.indexOf('[', start)
let depth = 0, close = -1, inStr = false
for (let i = open; i < configText.length; i++) {
  const c = configText[i]
  if (inStr) { if (c === '\\') i++; else if (c === '"') inStr = false; continue }
  if (c === '"') inStr = true
  else if (c === '[') depth++
  else if (c === ']' && --depth === 0) { close = i; break }
}
const setsText = JSON.stringify(newSets, null, 2).split('\n').map((l, i) => (i ? '  ' + l : l)).join('\n')
const nextConfig = configText.slice(0, open) + setsText + configText.slice(close + 1)
JSON.parse(nextConfig) // chắc chắn vẫn đúng cú pháp
writeFileSync(join(root, CONFIG), nextConfig, 'utf8')

console.log('✓ Đã đăng ký lại danh sách đề:\n  ' + changes.join('\n  '))
