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

// rules_index.json: bản mới parts là mảng [{ part, title, rules }], bản cũ là object { "1": { name, rules } }.
const rulesIndex = read('data/rules_index.json')
const ruleParts = Array.isArray(rulesIndex.parts) ? rulesIndex.parts : Object.values(rulesIndex.parts ?? {})
for (const p of ruleParts) {
  report(`rules Part ${p.part ?? ''}.title`, p.title ?? p.name)
  for (const r of p.rules ?? [])
    for (const field of ['name', 'visual_rule', 'trap_warning', 'formula']) report(`rules ${r.rule_code}.${field}`, r[field])
}

for (const f of readdirSync(join(root, 'data/tests')).filter((f) => f.endsWith('.json') && f !== 'tests_manifest.json')) {
  const t = read(`data/tests/${f}`)
  for (const q of t.questions ?? []) {
    for (const field of zg.apply_to_fields) report(`${f} ${q.id}.${field}`, q[field])
    // V7.0 Phao Cứu Sinh: dịch nghĩa từng đáp án + câu hỏi
    for (const [k, v] of Object.entries(q.options_vi ?? {})) report(`${f} ${q.id}.options_vi.${k}`, v)
    report(`${f} ${q.id}.question_vi`, q.question_vi)
  }
  for (const g of t.groups ?? []) (g.lines_vi ?? []).forEach((l, i) => report(`${f} ${g.group_id}.lines_vi[${i}]`, l.vi))
}

// Từ điển chạm dịch: nghĩa tiếng Việt cũng theo luật Zero-Grammar.
try {
  for (const e of read('data/survival_glossary.json').words ?? []) report(`survival_glossary "${e.w}".vi`, e.vi)
  for (const e of read('data/listen_phonetics.json').words ?? []) report(`listen_phonetics "${e.w}".vi`, e.vi)
  for (const e of read('data/suffix_cards.json').cards ?? []) { report(`suffix_cards "${e.front}".back`, e.back); report(`suffix_cards "${e.front}".ex`, e.ex) }
  for (const e of read('data/ets_synonyms.json').pairs ?? []) report(`ets_synonyms "${e.a}".vi`, e.vi)
  for (const e of read('data/survival_sounds_100.json').words ?? []) report(`survival_sounds_100 "${e.w}".vi`, e.vi)
  for (const p of read('data/confusable_pairs.json').pairs ?? []) { report(`confusable_pairs "${p.a.w}/${p.b.w}".tip`, p.tip); report(`confusable_pairs "${p.a.w}".vi`, p.a.vi); report(`confusable_pairs "${p.b.w}".vi`, p.b.vi) }
} catch { /* chưa có file từ điển */ }

// Nhãn giao diện trong config (labels, tên chế độ, tên Part).
const cfg = read('config/app_config.json')
for (const [k, v] of Object.entries(cfg.labels ?? {})) report(`config labels.${k}`, v)
for (const [k, m] of Object.entries(cfg.modes ?? {})) { report(`config modes.${k}.label`, m.label); report(`config modes.${k}.description`, m.description) }
for (const p of cfg.parts ?? []) report(`config parts[${p.part}].name`, p.name)
report('config ui.sync_button_label', cfg.ui?.sync_button_label)
// V7.0: lời động viên Chống Nản + chữ mục 100 Âm Thanh + chú thích Phao Cứu Sinh
for (const [i, m] of (cfg.engine?.anti_frustration?.messages ?? []).entries()) report(`config engine.anti_frustration.messages[${i}]`, m)
report('config home.survival_sounds.title', cfg.home?.survival_sounds?.title)
report('config home.survival_sounds.hint', cfg.home?.survival_sounds?.hint)
report('config audio.lifebuoy.note', cfg.audio?.lifebuoy?.note)
report('config audio.decoder.note', cfg.audio?.decoder?.note)
for (const t of cfg.home?.tabs ?? []) { report(`config home.tabs.${t.key}`, t.title); report(`config home.tabs.${t.key}.short`, t.short) }
for (const [k, b] of Object.entries(cfg.home?.start ?? {})) { report(`config home.start.${k}.label`, b.label); report(`config home.start.${k}.description`, b.description) }

// Chữ hiển thị viết thẳng trong code giao diện: chuỗi '...' "..." `...` và chữ giữa thẻ JSX.
const walk = (dir) => readdirSync(join(root, dir), { withFileTypes: true })
  .flatMap((e) => e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.(jsx?|mjs)$/.test(e.name) ? [`${dir}/${e.name}`] : [])
for (const file of walk('src')) {
  const src = readFileSync(join(root, file), 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')
  const shown = [
    ...[...src.matchAll(/(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g)].map((m) => m[2]),
    ...[...src.matchAll(/>([^<>{}]*[\p{L}][^<>{}]*)</gu)].map((m) => m[1]),
  ]
  // Bỏ qua chuỗi chỉ là 1 mã kỹ thuật kiểu 'object', 'timeout' (không phải chữ hiển thị).
  shown.filter((t) => !/^[A-Za-z_$][\w$-]*$/.test(t.trim())).forEach((t) => report(`${file}`, t))
}

console.log(bad ? `\n${bad} chỗ vi phạm Zero-Grammar.` : '✓ Không có vi phạm Zero-Grammar.')
process.exit(bad ? 1 : 0)
