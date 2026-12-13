// Chạy tự động sau npm install: bật thư mục .githooks/ (pre-commit chạy npm run verify).
// Không có git (vd máy build) ➔ bỏ qua êm.
import { execFileSync } from 'node:child_process'
try {
  execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' })
  console.log('✓ Đã bật git hook pre-commit (.githooks/)')
} catch {
  console.log('… Bỏ qua bật git hook (không thấy git)')
}
