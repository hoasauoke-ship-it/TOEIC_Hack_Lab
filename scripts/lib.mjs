// Hàm dùng chung cho các script kiểm tra / đăng ký đề.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('..', import.meta.url))
export const TESTS_DIR = 'data/tests'
export const MANIFEST = 'data/tests/tests_manifest.json'
export const CONFIG = 'config/app_config.json'

export const readText = (p) => readFileSync(join(root, p), 'utf8').replace(/^﻿/, '')
export const readJson = (p) => JSON.parse(readText(p))
export const writeJson = (p, data) => writeFileSync(join(root, p), JSON.stringify(data, null, 2) + '\n', 'utf8')

// Mọi file đề trong data/tests/ (trừ manifest), xếp theo tên.
export const listTestFiles = () => readdirSync(join(root, TESTS_DIR))
  .filter((f) => f.toLowerCase().endsWith('.json') && f !== 'tests_manifest.json')
  .sort()

// Mọi file .json cần đúng cú pháp.
export function listAllJson() {
  const walk = (dir) => readdirSync(join(root, dir), { withFileTypes: true })
    .flatMap((e) => e.isDirectory() ? walk(`${dir}/${e.name}`) : e.name.endsWith('.json') ? [`${dir}/${e.name}`] : [])
  return [...walk('config'), ...walk('data'), 'package.json', 'public/manifest.webmanifest']
}
