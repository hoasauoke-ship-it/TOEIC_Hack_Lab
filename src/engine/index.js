// Đăng ký thuật toán. Bật/tắt bằng config.engine.<tên>.enabled – UI chỉ hỏi qua đây.
// V3.0 Pro: 7 thuật toán cấp cao + 4 thuật toán lõi cũ (vẫn dùng: đồng hồ, radar mẹo, ghép đề 200 câu, quy đổi điểm).
// V6.0 600+ Sprint: + roi600_priority (thứ tự P5 ➔ P1 ➔ P2 ➔ P6 ➔ P3/4 ➔ P7, mục tiêu 600 từng Part).
// V7.0 Zero-Base Survival: + viet_sound (đọc bồi kiểu Việt) + rescue_hint (🆘 Cứu tôi 3 nấc) + anti_frustration (Chống Nản).
// Grandmaster (V5.0): + Soi Từ Đồng Nghĩa ETS (synonym_lens) + Bắn Tỉa Tử Huyệt (sniper_mode).
// V4.0 Nước Rút: + 4 thuật toán cày liên tục (nhân bản biến thể, băng chuyền vô hạn, từ điển chạm dịch, lộ trình cứu điểm).
import * as xray_highlighter from './xrayHighlighter.js'
import * as reflex_timer from './reflexTimer.js'
import * as adaptive_scheduler from './adaptiveScheduler.js'
import * as full_test_assembler from './fullTestAssembler.js'
import * as fsrs_reflex_scheduler from './fsrsReflexScheduler.js'
import * as mirt_adaptive_engine from './mirtAdaptiveEngine.js'
import * as trap_profiler from './trapProfiler.js'
import * as xray_tokenizer from './xrayTokenizer.js'
import * as dynamic_pacing_controller from './dynamicPacingController.js'
import * as neural_voice_engine from './neuralVoiceEngine.js'
import * as bayesian_score_predictor from './bayesianScorePredictor.js'
import * as question_mutator from './questionMutator.js'
import * as endless_drill_stream from './endlessDrillStream.js'
import * as survival_glossary from './survivalGlossary.js'
import * as emergency_triage from './emergencyTriage.js'
import * as synonym_lens from './synonymLens.js'
import * as sniper_mode from './sniperMode.js'
import * as roi600_priority from './roi600PriorityEngine.js'
import * as viet_sound from './vietSoundEngine.js'
import * as rescue_hint from './rescueHint.js'
import * as anti_frustration from './antiFrustrationEngine.js'

const ALL = {
  xray_highlighter, reflex_timer, adaptive_scheduler, full_test_assembler,
  fsrs_reflex_scheduler, mirt_adaptive_engine, trap_profiler, xray_tokenizer,
  dynamic_pacing_controller, neural_voice_engine, bayesian_score_predictor,
  question_mutator, endless_drill_stream, survival_glossary, emergency_triage,
  synonym_lens, sniper_mode, roi600_priority,
  viet_sound, rescue_hint, anti_frustration,
}

export function loadEngine(config) {
  const active = {}
  for (const [name, mod] of Object.entries(ALL)) {
    const cfg = config.engine?.[name]
    if (cfg?.enabled) active[name] = { ...mod, settings: cfg }
  }
  return active
}
