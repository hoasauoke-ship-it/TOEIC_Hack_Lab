// Lớp đọc dữ liệu duy nhất. Mọi thứ đóng gói sẵn trong bản build: mỗi lần push là web có dữ liệu mới,
// không còn cache đề cũ trên máy, mất mạng vẫn dùng được.
import config from '../../config/app_config.json'
import sheet from '../../data/cheat_sheet.json'
import vietSound from '../../data/viet_sound.json'

const files = Object.values(import.meta.glob(['../../data/tests/*.json', '!../../data/tests/tests_manifest.json'], { eager: true, import: 'default' }))

export { config, sheet }
export const sounds = vietSound.words
export const tricks = new Map(sheet.tricks.map((t) => [t.id, t]))
const groups = new Map(files.flatMap((f) => (f.groups ?? []).map((g) => [g.group_id, g])))
const questions = files.flatMap((f) => f.questions)

// Chiêu cần cả cụm 3 câu trên cùng 1 băng / 1 bài. Các chiêu khác: mỗi màn 1 câu.
const CLUSTER = new Set(['p34-toa-do', 'p34-lo-bang', 'p7-thu-tu'])
// Đáp án phải giữ thứ tự: hàng trong bảng, số tăng dần, chữ cái đã khoá ở câu trước.
const KEEP_ORDER = new Set(['p34-bang', 'p7-so', 'p6-doi-chu'])

/** Mỗi unit = 1 màn hình luyện: { key, part, trick, group, questions }. */
export const units = (() => {
  const map = new Map()
  for (const q of questions) {
    const key = CLUSTER.has(q.trick_id) ? q.group_id : q.id
    const unit = map.get(key) ?? { key, part: q.part, trick: tricks.get(q.trick_id), group: groups.get(q.group_id) ?? null, questions: [] }
    unit.questions.push(q)
    map.set(key, unit)
  }
  return [...map.values()]
})()

export function shuffle(list) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// Đảo chỗ đáp án để người học không nhớ vẹt chữ cái.
function mixOptions(q) {
  if (KEEP_ORDER.has(q.trick_id)) return q
  const letters = Object.keys(q.options)
  const from = shuffle(letters)
  const moved = (old) => letters[from.indexOf(old)]
  return {
    ...q,
    options: Object.fromEntries(letters.map((l, i) => [l, q.options[from[i]]])),
    correct_answer: moved(q.correct_answer),
    gach: q.gach.map(moved),
  }
}
export const prepare = (unit) => ({ ...unit, questions: unit.questions.map(mixOptions) })

/** Các màn cho nút "Thử ngay 3 câu": đúng 3 câu của chiêu đó. */
export function tryUnits(trickId, part = 0) {
  const all = units.filter((u) => u.trick.id === trickId)
  const same = all.filter((u) => u.part === part)
  const list = [...shuffle(same), ...shuffle(all.filter((u) => u.part !== part))]
  const out = []
  for (let n = 0; n < 3 && out.length < list.length;) {
    const u = list[out.length]
    out.push(prepare(u))
    n += u.questions.length
  }
  return out
}
