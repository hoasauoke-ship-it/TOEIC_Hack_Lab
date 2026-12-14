// Tranh SVG tự vẽ (Part 1 + bảng biểu) được đóng gói THẲNG vào app (inline), không phụ thuộc đường dẫn ảnh trên web
// ➔ không bao giờ hiện khung ảnh vỡ [?] dù cache cũ, đường dẫn sai tiền tố hay mạng chập chờn.
// Mỗi file tách 1 phần nhỏ, chỉ tải khi cần.
const files = import.meta.glob('../../public/images/**/*.svg', { query: '?raw', import: 'default' })

/** image_url tương đối ("images/part1/X.svg") ➔ hàm tải chữ SVG; link ngoài / không có ➔ null. */
export function inlineLoader(u) {
  if (!u || /^(https?:|data:|blob:)/.test(u)) return null
  return files[`../../public/${u.replace(/^\.?\//, '')}`] ?? null
}
