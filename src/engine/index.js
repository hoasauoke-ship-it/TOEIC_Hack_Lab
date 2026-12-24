// Đăng ký 12 mô-đun cốt lõi phục vụ người mất gốc (V8.0 Tối Giản Cực Độ).
// Bật/tắt bằng config.engine.<tên>.enabled – UI chỉ gọi qua đây.
import * as full_test_assembler from './fullTestAssembler.js'
import * as trap_profiler from './trapProfiler.js'
import * as xray_tokenizer from './xrayTokenizer.js'
import * as neural_voice_engine from './neuralVoiceEngine.js'
import * as question_mutator from './questionMutator.js'
import * as endless_drill_stream from './endlessDrillStream.js'
import * as survival_glossary from './survivalGlossary.js'
import * as synonym_lens from './synonymLens.js'
import * as roi600_priority from './roi600PriorityEngine.js'
import * as viet_sound from './vietSoundEngine.js'
import * as rescue_hint from './rescueHint.js'
import * as anti_frustration from './antiFrustrationEngine.js'

const ALL = {
  full_test_assembler,
  trap_profiler,
  xray_tokenizer,
  neural_voice_engine,
  question_mutator,
  endless_drill_stream,
  survival_glossary,
  synonym_lens,
  roi600_priority,
  viet_sound,
  rescue_hint,
  anti_frustration,
}

export function loadEngine(config) {
  const active = {}
  for (const [name, mod] of Object.entries(ALL)) {
    const cfg = config.engine?.[name]
    if (cfg?.enabled) active[name] = { ...mod, settings: cfg }
  }
  return active
}
