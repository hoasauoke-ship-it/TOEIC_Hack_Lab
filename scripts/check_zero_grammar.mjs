// Chạy: npm run check:grammar
// KHÔNG CẦN HIỂU — NHÌN LÀ KHOANH — CẤM NGỮ PHÁP TRÁ HÌNH.
// Quét mọi chữ người học nhìn thấy (thẻ chiêu, tên nhóm, tranh, chữ trong src/) tìm từ cấm trong config.zero_grammar.blacklist.
import { readdirSync } from 'node:fs'
import { readText, readJson, listTestFiles, root, CONFIG, TESTS_DIR } from './lib.mjs'
import { join } from 'node:path'

const { blacklist } = readJson(CONFIG).zero_grammar
const patterns = blacklist.map((w) => [w, new RegExp(`(^|[^\\p{L}])${w}($|[^\\p{L}])`, 'iu')])

let bad = 0
const report = (where, text = '') => {
  const hits = patterns.filter(([, re]) => re.test(text)).map(([w]) => w)
  if (hits.length) { bad++; console.log(`✗ ${where}: ${hits.join(', ')}`) }
}

const sheet = readJson('data/cheat_sheet.json')
for (const g of sheet.groups) report(`cheat_sheet nhóm ${g.id}`, g.title)
for (const t of sheet.tricks) {
  for (const f of ['name', 'signal', 'note']) report(`cheat_sheet ${t.id}.${f}`, t[f])
  t.acts.forEach((a, i) => report(`cheat_sheet ${t.id}.acts[${i}]`, a.text))
}
for (const file of listTestFiles()) {
  for (const q of readJson(`${TESTS_DIR}/${file}`).questions) report(`${file} ${q.id}.scene_desc`, q.scene_desc)
}

// Chữ hiển thị viết thẳng trong code: chuỗi '...' "..." `...` và chữ giữa thẻ JSX (kể cả tên class).
const walk = (dir) => readdirSync(join(root, dir), { withFileTypes: true })
  .flatMap((e) => e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.(jsx?|mjs)$/.test(e.name) ? [`${dir}/${e.name}`] : [])
for (const file of walk('src')) {
  const src = readText(file).replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')
  const shown = [
    ...[...src.matchAll(/(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g)].map((m) => m[2]),
    ...[...src.matchAll(/>([^<>{}]*[\p{L}][^<>{}]*)</gu)].map((m) => m[1]),
  ]
  // Bỏ qua chuỗi chỉ là 1 mã kỹ thuật kiểu 'object' (không phải chữ hiển thị).
  shown.filter((t) => !/^[A-Za-z_$][\w$-]*$/.test(t.trim())).forEach((t) => report(file, t))
}

console.log(bad ? `\n${bad} chỗ vi phạm.` : '✓ Không có ngữ pháp, không có ngữ pháp trá hình.')
process.exit(bad ? 1 : 0)
