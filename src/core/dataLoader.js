// Lớp đọc dữ liệu: UI chỉ gọi các hàm ở đây, không đọc file JSON trực tiếp.
// Thứ tự: GitHub Raw (bản mới nhất) ➔ cache localStorage ➔ bản đóng gói sẵn trong repo.
import localConfig from '../../config/app_config.json'
import localRules from '../../data/rules_index.json'
import localManifest from '../../data/tests/tests_manifest.json'

const localTests = import.meta.glob(['../../data/tests/*.json', '!../../data/tests/tests_manifest.json'])
const CACHE_PREFIX = 'thl_cache:'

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

async function fetchRemote(path, config) {
  const url = `${config.data_source.github_raw_base}/${path}`
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  return res.json()
}

async function load(path, key, fallback, { force = false, config = localConfig } = {}) {
  const hours = config.data_source.cache_hours ?? 12
  if (!force) {
    const cached = readCache(key, hours)
    if (cached) return cached
  }
  try {
    const data = await fetchRemote(path, config)
    writeCache(key, data)
    return data
  } catch (err) {
    if (!config.data_source.fallback_to_local) throw err
    return typeof fallback === 'function' ? fallback() : fallback
  }
}

export const getConfig = (opts) => load(localConfig.data_source.paths.config, 'config', localConfig, opts)

export const getRules = (opts) =>
  load(localConfig.data_source.paths.rules_index, 'rules', localRules, opts)

export const getManifest = (opts) =>
  load(localConfig.data_source.paths.tests_manifest, 'manifest', localManifest, opts)

export const getTest = (file, opts) =>
  load(localConfig.data_source.paths.tests_folder + file, 'test:' + file, async () => {
    const loader = localTests[`../../data/tests/${file}`]
    if (!loader) throw new Error('Không tìm thấy đề ' + file)
    return (await loader()).default
  }, opts)

// Nút "Đồng bộ đề từ GitHub": bỏ qua cache, tải lại toàn bộ.
export async function syncFromGitHub() {
  const opts = { force: true }
  const [config, rules, manifest] = await Promise.all([getConfig(opts), getRules(opts), getManifest(opts)])
  await Promise.all(manifest.tests.map((t) => getTest(t.file, opts)))
  return { config, rules, manifest, syncedAt: new Date().toISOString() }
}
