// Chạy: npm run check:grammar
// Quét rules_index.json + cheatsheet.json + mọi đề trong data/tests/ ➔ báo dòng nào dùng từ cấm.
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

// Phao Thi Bỏ Túi: ngoài danh sách cấm chung, cấm luôn kiểu diễn giải trá hình ("đứng sau...", "từ chỉ...").
const veiled = (t = '') => (zg.cheatsheet_blacklist ?? []).filter((w) => t.toLowerCase().includes(w))
for (const c of read('data/cheatsheet.json').tricks ?? []) {
  for (const field of ['title', 'see', 'pick', 'example', 'avoid']) {
    // "Subject / Re:" là nhãn in sẵn trên e-mail trong đề, không phải thuật ngữ.
    report(`cheatsheet ${c.id}.${field}`, c[field]?.replace('`Subject / Re:`', ''))
    const v = veiled(c[field])
    if (v.length) { bad++; console.log(`✗ cheatsheet ${c.id}.${field}: diễn giải trá hình "${v.join(', ')}"`) }
  }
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

// Nhãn giao diện trong config (labels, tên chế độ, tên Part, home, nhãn bẫy).
const cfg = read('config/app_config.json')
const JARGON = /\b(MIRT|FSRS|Bayesian|DVP|Mark your answer|Transcript|Question|Back|Next|Listening|Reading|Sniper)\b/
const checkUi = (where, text) => {
  if (!text) return
  report(where, text)
  const m = String(text).match(JARGON)
  if (m) { bad++; console.log(`✗ ${where}: còn chữ kỹ thuật/tiếng Anh "${m[0]}"`) }
}
for (const [k, v] of Object.entries(cfg.labels ?? {})) checkUi(`config labels.${k}`, v)
for (const [k, m] of Object.entries(cfg.modes ?? {})) {
  if (m.enabled === false) continue
  checkUi(`config modes.${k}.label`, m.label)
  checkUi(`config modes.${k}.description`, m.description)
}
for (const p of cfg.parts ?? []) checkUi(`config parts[${p.part}].name`, p.name)
checkUi('config ui.sync_button_label', cfg.ui?.sync_button_label)
for (const [i, m] of (cfg.engine?.anti_frustration?.messages ?? []).entries()) checkUi(`config engine.anti_frustration.messages[${i}]`, m)
for (const [k, v] of Object.entries(cfg.engine?.trap_profiler?.labels ?? {})) checkUi(`config engine.trap_profiler.labels.${k}`, v)
for (const [k, v] of Object.entries(cfg.engine?.trap_profiler?.short_labels ?? {})) checkUi(`config engine.trap_profiler.short_labels.${k}`, v)
for (const [k, v] of Object.entries(cfg.engine?.trap_profiler?.tips ?? {})) checkUi(`config engine.trap_profiler.tips.${k}`, v)
checkUi('config home.survival_sounds.title', cfg.home?.survival_sounds?.title)
checkUi('config home.survival_sounds.hint', cfg.home?.survival_sounds?.hint)
for (const t of cfg.home?.tabs ?? []) { checkUi(`config home.tabs.${t.key}`, t.title); checkUi(`config home.tabs.${t.key}.short`, t.short) }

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

console.log(bad ? `\n${bad} chỗ vi phạm Zero-Grammar / nhãn kỹ thuật.` : '✓ Không có vi phạm Zero-Grammar.')
process.exit(bad ? 1 : 0)
