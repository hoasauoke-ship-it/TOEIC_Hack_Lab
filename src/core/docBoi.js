// Đọc bồi kiểu Việt cho 1 câu tiếng Anh (data/viet_sound.json). Chữ chưa có ➔ giữ nguyên chữ tiếng Anh.
import { sounds } from './data.js'

function sayWord(token) {
  const w = token.toLowerCase().replace(/’/g, "'")
  if (sounds[w]) return sounds[w]
  if (w.includes('-')) return w.split('-').map(sayWord).join(' ')
  for (const [end, tail] of [["'s", '-z'], ['es', '-z'], ['s', '-s']]) {
    const base = w.slice(0, -end.length)
    if (w.endsWith(end) && sounds[base]) return sounds[base] + tail
  }
  return token
}
export const docBoi = (text) => text.replace(/-{3,}/g, '…').replace(/[A-Za-z][A-Za-z'’-]*/g, sayWord)
