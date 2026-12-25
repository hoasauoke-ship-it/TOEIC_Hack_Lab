// Lớp đọc dữ liệu: UI chỉ gọi các hàm ở đây, không đọc file JSON trực tiếp.
// Mở app: cache localStorage ➔ bản đóng gói (mở ngay, KHÔNG chờ mạng), rồi tải ngầm GitHub Raw cho lần mở sau.
// Nút Đồng bộ (force): chờ GitHub Raw, quá giờ hoặc lỗi thì dùng bản đang có.
import localConfig from '../../config/app_config.json'
import localRules from '../../data/rules_index.json'
import localManifest from '../../data/tests/tests_manifest.json'
import localGlossary from '../../data/survival_glossary.json'
import localSynonyms from '../../data/ets_synonyms.json'
import localPhonetics from '../../data/listen_phonetics.json'
import localVietSound from '../../data/viet_sound.json'
import localSounds100 from '../../data/survival_sounds_100.json'
import localPairs from '../../data/confusable_pairs.json'
import localSuffix from '../../data/suffix_cards.json'
import localCheatsheet from '../../data/cheatsheet.json'

const localTests = import.meta.glob(['../../data/tests/*.json', '!../../data/tests/tests_manifest.json'])
// Gắn số phiên bản app vào khoá cache ➔ lên bản mới là bỏ hết dữ liệu cũ (vd đề cũ trỏ tới tranh đã xoá ➔ ảnh vỡ).
const CACHE_PREFIX = `thl_cache:${localConfig.app.version}:`

function readCache(key, maxHours) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key)
    if (!raw) return null
    const { at, data } = JSON.parse(raw)
    return Date.now() - at < maxHours * 3600e3 ? data : null
  } catch { return null }
}

function writeCache(key, data) {
  try { localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ at: Date.now(), data })) } catch { /* đầy bộ nhớ ➔ bỏ qua */ }
}

// Có nhà mạng chặn / treo raw.githubusercontent.com ➔ luôn cắt sau timeout_seconds.
async function fetchRemote(path, config) {
  const url = `${config.data_source.github_raw_base}/${path}`
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), (config.data_source.timeout_seconds ?? 8) * 1000)
  try {
    const res = await fetch(url, { cache: 'no-store', signal: ctrl.signal })
    if (!res.ok) throw new Error(`${res.status} ${url}`)
    return await res.json()
  } finally { clearTimeout(timer) }
}

async function load(path, key, fallback, { force = false, config = localConfig, accept = () => true } = {}) {
  const hours = config.data_source.cache_hours ?? 12
  const refresh = async () => {
    const data = await fetchRemote(path, config)
    if (!accept(data)) throw new Error('Dữ liệu trên GitHub không khớp bản app: ' + path)
    writeCache(key, data)
    return data
  }
  if (!force) {
    const cached = readCache(key, hours)
    if (cached && accept(cached)) return cached
    if (config.data_source.fallback_to_local) {
      if (config.data_source.auto_sync_on_start) refresh().catch(() => {})
      return typeof fallback === 'function' ? fallback() : fallback
    }
  }
  try {
    return await refresh()
  } catch (err) {
    if (!config.data_source.fallback_to_local) throw err
    return typeof fallback === 'function' ? fallback() : fallback
  }
}

// Config trên GitHub (hoặc cache cũ) có thể thiếu mục mới (vd "engine", "labels") ➔ lấy bản đóng gói lấp chỗ trống.
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v)
function fillMissing(base, over) {
  if (!isObj(base) || !isObj(over)) return over ?? base
  const out = { ...base }
  for (const [k, v] of Object.entries(over)) out[k] = fillMissing(base[k], v)
  return out
}

// GitHub Raw có thể trả file của bản app khác trong vài phút sau khi đẩy ➔ khác cấu trúc thì dùng bản đóng gói.
export const getConfig = async (opts) =>
  fillMissing(localConfig, await load(localConfig.data_source.paths.config, 'config', localConfig, { ...opts, accept: (d) => isObj(d?.data_source) }))

// rules_index.json có 2 dạng: bản mới parts = [{ part, title, rules }], bản cũ parts = { "1": { name, rules } }
// (cache cũ trên máy người dùng). Gom về 1 dạng: { ...gốc, parts: [...], list: [mọi mẹo, có sẵn part] }.
export function normalizeRules(raw) {
  const parts = (Array.isArray(raw?.parts) ? raw.parts
    : Object.entries(raw?.parts ?? {}).map(([part, p]) => ({ ...p, part: Number(part), title: p.title ?? p.name })))
    .map((p) => ({
      ...p,
      part: Number(p.part),
      rules: (p.rules ?? []).map((r) => ({ ...r, part: Number(p.part), visual_rule: r.visual_rule ?? r.formula ?? '', trap_warning: r.trap_warning ?? '' })),
    }))
  // Luôn xếp đúng thứ tự tăng dần: Part 1 ➔ 7, trong Part P1-01, P1-02 ... (so số, không so chữ).
  const num = (c) => Number(String(c ?? '').split('-')[1] ?? 0)
  parts.sort((a, b) => a.part - b.part)
  for (const p of parts) p.rules.sort((a, b) => num(a.rule_code) - num(b.rule_code))
  return { ...raw, parts, list: parts.flatMap((p) => p.rules) }
}

export const getRules = async (opts) =>
  normalizeRules(await load(localConfig.data_source.paths.rules_index, 'rules', localRules, opts))

export const getManifest = (opts) =>
  load(localConfig.data_source.paths.tests_manifest, 'manifest', localManifest, {
    ...opts, accept: (d) => !!d?.tests?.some((t) => localManifest.tests.some((l) => l.file === t.file)),
  })

export const getTest = (file, opts) =>
  load(localConfig.data_source.paths.tests_folder + file, 'test:' + file, async () => {
    const loader = localTests[`../../data/tests/${file}`]
    if (!loader) throw new Error('Không tìm thấy đề ' + file)
    return (await loader()).default
  }, opts)

// Từ điển chạm dịch (Top 300+ từ khoá TOEIC). Bản cũ trên GitHub chưa có file ➔ dùng bản đóng gói.
export const getGlossary = (opts) =>
  load(localConfig.data_source.paths.glossary ?? 'data/survival_glossary.json', 'glossary', localGlossary, opts)

// Cặp từ đồng nghĩa ETS (Part 6, 7).
export const getSynonyms = (opts) =>
  load(localConfig.data_source.paths.synonyms ?? 'data/ets_synonyms.json', 'synonyms', localSynonyms, opts)

// Từ khoá bắt âm phần Nghe (chữ ➔ phiên âm kiểu Việt ➔ nghĩa).
export const getPhonetics = (opts) =>
  load(localConfig.data_source.paths.phonetics ?? 'data/listen_phonetics.json', 'phonetics', localPhonetics, opts)

// Viet-Sound: từ điển đọc bồi kiểu Việt cho mọi chữ phần Nghe.
export const getVietSound = (opts) =>
  load(localConfig.data_source.paths.viet_sound ?? 'data/viet_sound.json', 'viet_sound', localVietSound, opts)

// 🔊 100 Âm Thanh Sống Còn (trang chủ).
export const getSounds100 = (opts) =>
  load(localConfig.data_source.paths.survival_sounds ?? 'data/survival_sounds_100.json', 'sounds100', localSounds100, opts)

// 🎧 30 Cặp Từ Dễ Nghe Nhầm (Tab Luyện Tai).
export const getConfusablePairs = (opts) =>
  load(localConfig.data_source.paths.confusable_pairs ?? 'data/confusable_pairs.json', 'pairs', localPairs, opts)

// Thẻ lật đuôi từ sống còn.
export const getSuffixCards = (opts) =>
  load(localConfig.data_source.paths.suffix_cards ?? 'data/suffix_cards.json', 'suffix', localSuffix, opts)

// ⚡ Phao Thi Bỏ Túi: ~30 chiêu tủ cho Sổ Tay + Thẻ lật.
export const getCheatsheet = (opts) =>
  load(localConfig.data_source.paths.cheatsheet, 'cheatsheet', localCheatsheet, opts)

// Nút "Đồng bộ đề từ GitHub": bỏ qua cache, tải lại toàn bộ.
export async function syncFromGitHub() {
  const opts = { force: true }
  const [config, rules, manifest] = await Promise.all([getConfig(opts), getRules(opts), getManifest(opts)])
  await Promise.all([
    ...manifest.tests.map((t) => getTest(t.file, opts)),
    getGlossary(opts).catch(() => null),
    getSynonyms(opts).catch(() => null),
    getPhonetics(opts).catch(() => null),
    getSuffixCards(opts).catch(() => null),
    getVietSound(opts).catch(() => null),
    getSounds100(opts).catch(() => null),
    getConfusablePairs(opts).catch(() => null),
    getCheatsheet(opts).catch(() => null),
  ])
  return { config, rules, manifest, syncedAt: new Date().toISOString() }
}
