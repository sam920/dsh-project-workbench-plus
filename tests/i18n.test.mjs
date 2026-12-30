import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { catalog } from '../lib/http.js'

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

test('English dictionary covers every Chinese catalog label and assistant presets stay locale-reactive', () => {
  const client = read('client.js')
  const start = client.indexOf('    const EN_UI = {')
  const end = client.indexOf('\n    let ACTIVE_LOCALE', start)
  const en = JSON.parse(client.slice(start + '    const EN_UI = '.length, end).trim())
  const strings = new Set()
  const walk = (value) => {
    if (typeof value === 'string') strings.add(value)
    else if (Array.isArray(value)) value.forEach(walk)
    else if (value && typeof value === 'object') Object.values(value).forEach(walk)
  }
  walk(catalog())
  const missing = [...strings].filter((value) => /\p{Script=Han}/u.test(value) && !Object.hasOwn(en, value))
  assert.deepEqual(missing, [], 'all Chinese catalog strings must have an English translation')
  assert.doesNotMatch(client, /const ASSIST_PRESETS\s*=/)
  assert.match(client, /function assistPresets\(\)/)
  assert.match(client, /assistPresets\(\)\.map/)
})

test('client module loads and returns the expected plugin surface', () => {
  const client = read('client.js')
  let definition = null
  const React = {
    createElement() { return null }, Fragment: 'Fragment', Component: class { constructor(props) { this.props = props } },
    useState(value) { return [value, () => {}] }, useEffect() {}, useRef(value) { return { current: value } },
    useMemo(fn) { return fn() }, useCallback(fn) { return fn },
    useSyncExternalStore(_subscribe, get) { return get() },
  }
  const sandbox = {
    window: { __ModuleLoader__: { load(value) { definition = value } } },
    document: { documentElement: { lang: 'en-US' }, visibilityState: 'visible', addEventListener() {}, removeEventListener() {} },
    navigator: { language: 'en-US' },
    localStorage: { getItem() { return null }, setItem() {}, removeItem() {} },
    fetch: async () => ({ ok: false, status: 0, json: async () => null }),
    setTimeout, clearTimeout, setInterval, clearInterval, URL,
  }
  vm.runInNewContext(client, sandbox, { filename: 'client.js' })
  assert.ok(definition, 'window.__ModuleLoader__.load should be called')
  const mod = definition.factory(() => React)
  assert.deepEqual([...mod.inject], ['slots', 'uiWorkspace'])
  assert.equal(typeof mod.apply, 'function')
})
