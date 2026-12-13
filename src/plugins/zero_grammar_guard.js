// Kiểm tra lời giải có chứa từ cấm (config.zero_grammar.blacklist) hay không.
export function findViolations(text = '', blacklist = []) {
  const lower = text.toLowerCase()
  return blacklist.filter((w) => new RegExp(`(^|[^\\p{L}])${w.toLowerCase()}($|[^\\p{L}])`, 'u').test(lower))
}

export function guardQuestion(q, config) {
  const zg = config.zero_grammar
  if (!zg?.enforce) return []
  return zg.apply_to_fields.flatMap((f) => findViolations(q[f], zg.blacklist).map((w) => ({ field: f, word: w })))
}
