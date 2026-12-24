// Chạy: npm run check:data
// 1) Mọi file .json đúng cú pháp
// 2) File câu luyện trong data/tests/ khớp khuôn data/schema.json, id không trùng, đáp án / nhóm / tranh có thật
// 3) data/cheat_sheet.json: tối đa 25 chiêu, đủ 7 Part, có căn cứ cho tỷ lệ, mỗi chiêu ≥ 3 câu để thử
// 4) Đọc bồi không chứa ký hiệu phiên âm quốc tế, phủ mọi chữ phần Nghe
// 5) Mọi file đề đã đăng ký ở manifest + config
import Ajv2020 from 'ajv/dist/2020.js'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { root, readText, readJson, listAllJson, listTestFiles, TESTS_DIR } from './lib.mjs'

let bad = 0
const fail = (msg) => { bad++; console.log('✗ ' + msg) }

for (const p of listAllJson()) {
  try { JSON.parse(readText(p)) } catch (e) { fail(`${p}: JSON hỏng ➔ ${e.message}`) }
}
if (bad) process.exit(1)

// Sổ tay chiêu
const { tricks, groups: trickGroups } = readJson('data/cheat_sheet.json')
const byId = new Map(tricks.map((t) => [t.id, t]))
if (byId.size !== tricks.length) fail('cheat_sheet: id chiêu bị trùng')
if (tricks.length > 25) fail(`cheat_sheet: ${tricks.length} chiêu, tối đa 25`)
for (const t of tricks) {
  const at = `cheat_sheet ${t.id}`
  const { kind, hit, total } = t.basis ?? {}
  if (!trickGroups.some((g) => g.id === t.group)) fail(`${at}: group "${t.group}" không có`)
  if (!['nghe', 'thay'].includes(t.sense)) fail(`${at}: sense phải là nghe / thay`)
  if (!t.acts?.length || t.acts.some((a) => !['khoanh', 'gach'].includes(a.do) || !a.text)) fail(`${at}: acts sai`)
  if (!['do', 'mau_nho', 'uoc_luong', 'cuu_gio'].includes(kind)) fail(`${at}: thiếu căn cứ tỷ lệ (basis.kind)`)
  if (kind === 'do' && !total) fail(`${at}: tỷ lệ "đo" phải có total`)
  if (hit && total && kind === 'do' && Math.abs(100 * hit / total - t.rate) > 1) fail(`${at}: ghi ${t.rate}% nhưng ${hit}/${total} = ${Math.round(100 * hit / total)}%`)
  if (t.group === 'keo_chac' && kind !== 'mau_nho' && t.rate < 80) fail(`${at}: ${t.rate}% không được nằm ở Kèo Chắc`)
}
for (let p = 1; p <= 7; p++) if (tricks.filter((t) => t.parts.includes(p)).length < 3) fail(`cheat_sheet: Part ${p} chưa đủ 3 chiêu`)

// Câu luyện
const validate = new Ajv2020({ allErrors: true, strict: false }).compile(readJson('data/schema.json'))
const sounds = readJson('data/viet_sound.json').words
const seen = new Set()
const perTrick = new Map()
const noSound = new Set()
const hear = (text) => {
  for (const w of text.toLowerCase().match(/[a-z][a-z']*/g) ?? []) {
    if (!sounds[w] && !sounds[w.replace(/'s$|es$|s$/, '')] && !sounds[w.replace(/s$/, '')]) noSound.add(w)
  }
}
for (const file of listTestFiles()) {
  const t = readJson(`${TESTS_DIR}/${file}`)
  if (!validate(t)) {
    for (const e of validate.errors.slice(0, 15)) fail(`${file}${e.instancePath}: ${e.message}`)
    continue
  }
  const groups = new Map((t.groups ?? []).map((g) => [g.group_id, g]))
  for (const g of groups.values()) if (g.part <= 4) hear(g.passage.replace(/^[MW]\d?:/gm, ''))
  for (const q of t.questions) {
    const at = `${file} ${q.id}`
    const trick = byId.get(q.trick_id)
    const group = groups.get(q.group_id)
    if (seen.has(q.id)) fail(`${at}: id trùng`)
    seen.add(q.id)
    perTrick.set(q.trick_id, (perTrick.get(q.trick_id) ?? 0) + 1)
    if (!trick) fail(`${at}: trick_id "${q.trick_id}" không có trong cheat_sheet`)
    else if (!trick.parts.includes(q.part)) fail(`${at}: chiêu ${trick.id} không thuộc Part ${q.part}`)
    if (q.group_id && !group) fail(`${at}: group_id "${q.group_id}" không có`)
    if ([3, 4, 6, 7].includes(q.part) && !group) fail(`${at}: Part ${q.part} phải có group_id`)
    if (!(q.correct_answer in q.options)) fail(`${at}: đáp án đúng không nằm trong options`)
    if (Object.keys(q.options).length !== (q.part === 2 ? 3 : 4)) fail(`${at}: sai số đáp án`)
    if (q.gach.includes(q.correct_answer)) fail(`${at}: chiêu gạch trúng đáp án đúng`)
    const shown = [q.question_text, ...Object.values(q.options), group?.passage, ...(group?.table ?? []).flat()].join('\n').toLowerCase()
    for (const s of q.signal) if (!shown.includes(s.toLowerCase())) fail(`${at}: tín hiệu "${s}" không xuất hiện trong câu`)
    if (q.part === 1 && (!q.image_url || !existsSync(join(root, 'public', q.image_url)))) fail(`${at}: Part 1 thiếu tranh`)
    if (q.part <= 2) [q.question_text, ...Object.values(q.options)].forEach(hear)
  }
}
for (const t of tricks) if ((perTrick.get(t.id) ?? 0) < 3) fail(`cheat_sheet ${t.id}: chỉ có ${perTrick.get(t.id) ?? 0} câu để thử, cần ≥ 3`)

const IPA = /[əɪʊɔɑæʌɛʃʒθðŋˈˌːɜɒɐɹɾʔ]/
for (const [w, say] of Object.entries(sounds)) if (IPA.test(say)) fail(`viet_sound "${w}": có ký hiệu phiên âm quốc tế`)
if (noSound.size) console.log(`⚠ Chưa có đọc bồi: ${[...noSound].join(', ')} ➔ chạy scripts/tools/build_viet_sound.py`)

try { execFileSync(process.execPath, [join(root, 'scripts/register_tests.mjs'), '--check'], { stdio: 'pipe' }) } catch (e) { fail(String(e.stdout ?? e.message).trim()) }

console.log(bad ? `\n${bad} lỗi dữ liệu.` : `✓ Dữ liệu sạch: ${tricks.length} chiêu, ${seen.size} câu luyện.`)
process.exit(bad ? 1 : 0)
