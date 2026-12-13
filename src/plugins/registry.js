// Đăng ký plugin. Bật/tắt bằng config.plugins.<tên>.enabled – không sửa code UI.
import * as xray_engine from './xray_engine.js'
import * as spaced_repetition from './spaced_repetition.js'
import * as speech_reader from './speech_reader.js'
import * as zero_grammar_guard from './zero_grammar_guard.js'

const ALL = { xray_engine, spaced_repetition, speech_reader, zero_grammar_guard }

export function loadPlugins(config) {
  const active = {}
  for (const [name, mod] of Object.entries(ALL)) {
    const cfg = config.plugins?.[name]
    if (cfg?.enabled) active[name] = { ...mod, settings: cfg }
  }
  return active
}
