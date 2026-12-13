// KHUNG TẠM – chỉ để xác nhận dữ liệu đọc được. Giao diện chi tiết sẽ viết sau khi kiến trúc được duyệt.
import { useEffect, useState } from 'react'
import { getConfig, getRules, getManifest, syncFromGitHub } from './core/dataLoader.js'
import { loadPlugins } from './plugins/registry.js'

export default function App() {
  const [state, setState] = useState(null)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    Promise.all([getConfig(), getRules(), getManifest()]).then(([config, rules, manifest]) =>
      setState({ config, rules, manifest, plugins: loadPlugins(config) })
    )
  }, [])

  const sync = async () => {
    setMsg('Đang đồng bộ...')
    try {
      const r = await syncFromGitHub()
      setState((s) => ({ ...s, ...r, plugins: loadPlugins(r.config) }))
      setMsg('Đã đồng bộ ' + new Date(r.syncedAt).toLocaleString('vi-VN'))
    } catch (e) {
      setMsg('Lỗi đồng bộ: ' + e.message)
    }
  }

  if (!state) return <p className="p-6">Đang tải...</p>
  const { config, manifest, plugins } = state

  return (
    <main className="mx-auto max-w-3xl p-4 sm:p-8 space-y-6">
      <header>
        <h1 className="text-2xl sm:text-3xl font-bold">{config.app.slogan}</h1>
        <p className="text-sm text-gray-500">{config.app.name} v{config.app.version}</p>
      </header>

      <section className="grid gap-3 sm:grid-cols-2">
        {Object.entries(config.modes).filter(([, m]) => m.enabled).map(([key, m]) => (
          <div key={key} className="rounded-xl border p-4">
            <h2 className="font-semibold">{m.label}</h2>
            <p className="text-sm text-gray-600">{m.description}</p>
          </div>
        ))}
      </section>

      <section>
        <button onClick={sync} className="rounded-lg bg-blue-600 px-4 py-2 text-white active:scale-95">
          {config.ui.sync_button_label}
        </button>
        {msg && <p className="mt-2 text-sm">{msg}</p>}
      </section>

      <section className="text-sm text-gray-600">
        <p>Bộ đề: {manifest.tests.length} · Plugin đang bật: {Object.keys(plugins).join(', ')}</p>
      </section>
    </main>
  )
}
