// Câu làm sai ➔ hẹn ôn lại sau 1 ➔ 3 ➔ 7 ngày (theo config). Làm đúng ở lần cuối ➔ xoá khỏi danh sách.
const KEY = 'thl_srs'
const read = () => JSON.parse(localStorage.getItem(KEY) || '{}')
const save = (d) => localStorage.setItem(KEY, JSON.stringify(d))

export function record(questionId, isCorrect, intervals = [1, 3, 7]) {
  const data = read()
  const item = data[questionId] ?? { step: -1 }
  if (!isCorrect) item.step = 0
  else if (item.step >= 0) item.step += 1
  else return
  if (item.step >= intervals.length) delete data[questionId]
  else data[questionId] = { step: item.step, due: Date.now() + intervals[item.step] * 86400e3 }
  save(data)
}

export const dueIds = () =>
  Object.entries(read()).filter(([, v]) => v.due <= Date.now()).map(([id]) => id)
