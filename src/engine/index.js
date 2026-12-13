// Đăng ký 4 thuật toán lõi. Bật/tắt bằng config.engine.<tên>.enabled – UI chỉ hỏi qua đây.
import * as xray_highlighter from './xrayHighlighter.js'
import * as reflex_timer from './reflexTimer.js'
import * as adaptive_scheduler from './adaptiveScheduler.js'
import * as full_test_assembler from './fullTestAssembler.js'

const ALL = { xray_highlighter, reflex_timer, adaptive_scheduler, full_test_assembler }

export function loadEngine(config) {
  const active = {}
  for (const [name, mod] of Object.entries(ALL)) {
    const cfg = config.engine?.[name]
    if (cfg?.enabled) active[name] = { ...mod, settings: cfg }
  }
  return active
}
