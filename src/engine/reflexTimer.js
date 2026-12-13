// Reflex Speed-Gate + Trap Eliminator
// Đếm ngược theo từng Part (số giây lấy từ config.engine.reflex_timer.seconds_per_part).
// Hết giờ hoặc chọn sai ➔ bật "Soi Bẫy": làm mờ đáp án sai, nổi đáp án đúng, hiện visual_rule + trap_warning.

export const isActive = (cfg, mode) => !!cfg?.enabled && (cfg.apply_in_modes ?? []).includes(mode)

export const secondsForPart = (cfg, part) => Number(cfg?.seconds_per_part?.[String(part)] ?? 30)

/**
 * Bộ đếm độc lập với giao diện.
 * onTick({ leftMs, totalMs, ratio, warn }) gọi đều theo tick_ms; onTimeout() gọi 1 lần khi về 0.
 */
export function createReflexTimer({ seconds, tickMs = 100, warnAt = 3, onTick, onTimeout } = {}) {
  const totalMs = seconds * 1000
  let startAt = 0
  let handle = null
  let stoppedAt = null

  const elapsed = () => (stoppedAt ?? Date.now()) - startAt
  const snapshot = () => {
    const leftMs = Math.max(0, totalMs - elapsed())
    return { leftMs, totalMs, ratio: totalMs ? leftMs / totalMs : 0, warn: leftMs <= warnAt * 1000 }
  }

  function stop() {
    if (handle) clearInterval(handle)
    handle = null
    if (stoppedAt === null) stoppedAt = Date.now()
    return elapsed()
  }

  function start() {
    stop()
    startAt = Date.now()
    stoppedAt = null
    onTick?.(snapshot())
    handle = setInterval(() => {
      const s = snapshot()
      onTick?.(s)
      if (s.leftMs <= 0) {
        stop()
        onTimeout?.()
      }
    }, tickMs)
  }

  return { start, stop, elapsed, snapshot }
}

/**
 * Trạng thái hiển thị từng đáp án sau khi khoanh / hết giờ.
 * reason: 'answered' | 'timeout'. Trả { verdict, options: { A: 'correct'|'picked-wrong'|'dim'|'normal' }, showRule, showTrap }
 */
export function trapEliminator(question, picked, reason, cfg = {}) {
  const te = cfg.trap_eliminator ?? {}
  const correct = question.correct_answer
  const verdict = reason === 'timeout' ? 'timeout' : picked === correct ? 'right' : 'wrong'
  const triggered = te.enabled !== false && (te.trigger_on ?? ['timeout', 'wrong']).includes(verdict)
  const options = {}
  for (const k of Object.keys(question.options ?? {})) {
    if (k === correct) options[k] = 'correct'
    else if (k === picked) options[k] = 'picked-wrong'
    else options[k] = triggered ? 'dim' : 'normal'
  }
  return {
    verdict,
    triggered,
    dimOpacity: te.dim_opacity ?? 0.3,
    options,
    showRule: verdict === 'right' || (triggered && te.show_visual_rule !== false),
    showTrap: triggered && te.show_trap_warning !== false,
  }
}
