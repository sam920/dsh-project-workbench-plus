import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const read = (name) => readFileSync(new URL(name, root), 'utf8')

test('English and Chinese plugin metadata are complete and point to localized detail docs', () => {
  const en = JSON.parse(read('locale/en.json'))
  const zh = JSON.parse(read('locale/zh.json'))
  assert.ok(en.meta.title && en.meta.description)
  assert.ok(zh.meta.title && zh.meta.description)
  assert.equal(en.meta.detail, 'docs/DETAIL.en.md')
  assert.equal(zh.meta.detail, 'docs/DETAIL.md')
  assert.match(en.meta.description, /Project workbench/i)
  assert.match(zh.meta.description, /项目/)
  assert.ok(read('docs/DETAIL.en.md').length > 500)
  assert.ok(read('README.en.md').length > 500)
})

test('client ships bilingual dictionary and locale-service integration', () => {
  const client = read('client.js')
  assert.match(client, /const EN_UI = \{/)
  assert.match(client, /function T\(first, \.\.\.values\)/)
  assert.match(client, /function localizeCatalog\(value\)/)
  assert.match(client, /localeSvc\.subscribe\(applyLocale\)/)
  assert.match(client, /"Project workbench"/)
  assert.match(client, /'Content works'|Content works/)
  // Neither Chinese-only nor English-only: both dictionaries are embedded.
  assert.match(client, /项目工作台/)
  assert.match(client, /Project workbench/)
})
