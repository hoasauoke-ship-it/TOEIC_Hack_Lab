// Đăng ký thuật toán. Bật/tắt bằng config.engine.<tên>.enabled – UI chỉ hỏi qua đây.
// V3.0 Pro: 7 thuật toán cấp cao + 4 thuật toán lõi cũ (vẫn dùng: đồng hồ, radar mẹo, ghép đề 200 câu, quy đổi điểm).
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

const ALL = {
  xray_highlighter, reflex_timer, adaptive_scheduler, full_test_assembler,
  fsrs_reflex_scheduler, mirt_adaptive_engine, trap_profiler, xray_tokenizer,
  dynamic_pacing_controller, neural_voice_engine, bayesian_score_predictor,
}

export function loadEngine(config) {
  const active = {}
  for (const [name, mod] of Object.entries(ALL)) {
    const cfg = config.engine?.[name]
    if (cfg?.enabled) active[name] = { ...mod, settings: cfg }
  }
  return active
}
