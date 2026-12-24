// Đổi image_url / audio_url trong dữ liệu ra đường dẫn web thật.
// - https://... , data:... ➔ giữ nguyên
// - đường dẫn tương đối (vd "images/part1/X.svg") ➔ bắt đầu từ thư mục public/, gắn tiền tố BASE_URL (/TOEIC_Hack_Lab/)
export function mediaUrl(u) {
  if (!u) return null
  if (/^(https?:|data:|blob:)/.test(u)) return u
  return import.meta.env.BASE_URL + u.replace(/^\.?\//, '')
}
