// Chạy: npm run check:grammar
// Quét rules_index.json + mọi đề trong data/tests/ ➔ báo dòng nào dùng từ cấm.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'))
const { zero_grammar: zg } = read('config/app_config.json')
const hit = (t = '') => zg.blacklist.filter((w) => new RegExp(`(^|[^\\p{L}])${w}($|[^\\p{L}])`, 'iu').test(t))

let bad = 0
const report = (where, text) => { const h = hit(text); if (h.length) { bad++; console.log(`✗ ${where}: ${h.join(', ')}`) } }

for (const [part, p] of Object.entries(read('data/rules_index.json').parts))
  for (const r of p.rules) { report(`rules ${r.rule_code}.name`, r.name); report(`rules ${r.rule_code}.formula`, r.formula) }

for (const f of readdirSync(join(root, 'data/tests')).filter((f) => f.endsWith('.json') && f !== 'tests_manifest.json'))
  for (const q of read(`data/tests/${f}`).questions ?? [])
    for (const field of zg.apply_to_fields) report(`${f} ${q.id}.${field}`, q[field])

console.log(bad ? `\n${bad} chỗ vi phạm Zero-Grammar.` : '✓ Không có vi phạm Zero-Grammar.')
process.exit(bad ? 1 : 0)
