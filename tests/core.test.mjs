import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { WorkbenchStore } from '../lib/store.js'
import { WorkbenchService } from '../lib/workbench.js'
import { detectDeliverablesFromMessages } from '../lib/deliverables.js'

function tempEnv(eventsRef) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-test-'))
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const sessionQuery = {
    async observeSession() {
      return { events: [...eventsRef.events], revision: 1, [Symbol.dispose]() {} }
    },
  }
  const service = new WorkbenchService({ store, sessionQuery })
  return { tmp, store, service, cleanup: () => rmSync(tmp, { recursive: true, force: true }) }
}

test('detects npm/GitHub release deliverables and rejects plans', () => {
  const time = Date.parse('2026-12-30T06:00:00Z')
  const msg = {
    role: 'assistant', seq: 3, time,
    text: [
      '发布成功了 ✅',
      '- 包：`demo-pkg@0.3.0`',
      '- 链接：https://www.npmjs.com/package/demo-pkg',
      'GitHub Release: https://github.com/acme/demo/releases/tag/v0.3.0',
    ].join('\n'),
  }
  const found = detectDeliverablesFromMessages('s1', 'work', [msg])
  assert.equal(found.releases.length, 1)
  assert.equal(found.releases[0].version, 'v0.3.0')
  assert.equal(found.publications.length, 2)
  assert.deepEqual(found.publications.map((item) => item.platform).sort(), ['github', 'npm'])
  assert.ok(found.assets.some((item) => item.url === 'https://github.com/acme/demo'))

  const negative = detectDeliverablesFromMessages('s1', 'work', [{
    role: 'assistant', seq: 1, time,
    text: '计划发布 npm 包 demo-pkg@0.4.0，尚未发布；https://www.npmjs.com/package/demo-pkg',
  }])
  assert.equal(negative.releases.length, 0)
  assert.equal(negative.publications.length, 0)
})

test('Agent-created project links source conversation and captures deliverables idempotently', async () => {
  const eventsRef = { events: [] }
  const env = tempEnv(eventsRef)
  try {
    const time = Date.parse('2026-12-30T06:00:00Z')
    const archive = path.join(env.tmp, 'demo-pkg-0.3.0.tgz')
    writeFileSync(archive, 'dummy')
    eventsRef.events = [
      { type: 'session/title', data: { title: 'Release work' }, time },
      { type: 'assistant/message', seq: 3, time, data: { message: { content: [{ type: 'text', text: `发布成功了：demo-pkg@0.3.0 https://www.npmjs.com/package/demo-pkg\n本地发布包：[demo-pkg-0.3.0.tgz](${archive})` }] } } },
    ]
    const project = await env.service.createProject({ name: 'Demo plugin', type: 'plugin', summary: 'test', sessionId: 's-release' })
    assert.equal(project.conversations.length, 1)
    assert.equal(project.conversations[0].sessionId, 's-release')
    assert.equal(project.conversations[0].autoDiscoveryThrough, 3)
    assert.equal(project.releases.length, 1)
    assert.equal(project.releases[0].origin, 'auto-capture')
    assert.equal(project.currentVersion, 'v0.3.0')
    assert.ok(project.publications.some((item) => item.platform === 'npm'))
    assert.ok(project.assets.some((item) => item.kind === 'file' && item.path === archive))
    assert.equal(project.productions.length, 0)

    const again = await env.service.autoDiscoverProject(project.id, { full: true })
    assert.equal(again.releasesAdded, 0)
    assert.equal(again.publicationsAdded, 0)
    assert.equal(again.assetsAdded, 0)
  } finally { env.cleanup() }
})

test('incremental auto capture preserves manual records and undo review keeps auto records', async () => {
  const eventsRef = { events: [] }
  const env = tempEnv(eventsRef)
  try {
    // Use a time just after "now" so the test does not break as the wall clock
    // advances past a hard-coded timestamp (review cutoff is project.createdAt).
    const t0 = Date.now() + 1000
    const project = await env.service.createProject({ name: 'Manual first', type: 'plugin', stage: 'p1' })
    await env.service.updateProject(project.id, {
      conversations: [{ sessionId: 's-mixed', title: 'work', role: 'main' }],
      releases: [{ id: 'rel-manual', version: 'v0.3.0', name: 'Manual release', status: 'in_progress', devStage: 'p2', publishStage: 'text_editing', notes: 'manual', link: 'https://example.com/manual', date: '2026-12-01', origin: 'manual' }],
    })
    eventsRef.events = [{ type: 'assistant/message', seq: 1, time: t0, data: { message: { content: [{ type: 'text', text: '已完成登录模块，下一步继续写文档。' }] } } }]
    const report = await env.service.runReview({ projectIds: [project.id], useModel: false })
    eventsRef.events.push({ type: 'assistant/message', seq: 2, time: t0 + 2000, data: { message: { content: [{ type: 'text', text: '发布成功了：demo-pkg@1.2.3 https://www.npmjs.com/package/demo-pkg' }] } } })
    await env.service.autoDiscoverProject(project.id, { full: false })
    let current = env.store.state.projects.find((item) => item.id === project.id)
    const manual = current.releases.find((item) => item.id === 'rel-manual')
    assert.equal(manual.name, 'Manual release')
    assert.equal(manual.status, 'in_progress')
    assert.equal(current.releases.filter((item) => item.origin === 'auto-capture').length, 1)
    assert.equal(current.publications.length, 1)

    const undone = await env.service.undoReview(report.id)
    current = env.store.state.projects.find((item) => item.id === project.id)
    assert.equal(undone.restored, 1)
    assert.equal(current.releases.length, 2)
    assert.equal(current.publications.length, 1)
    assert.equal(current.releases.find((item) => item.id === 'rel-manual').name, 'Manual release')
  } finally { env.cleanup() }
})

test('repeated scans skip unchanged sessions and periodic scanDirty reads only dirty ones', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-scan-'))
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const revisions = { s1: 'rev-1', s2: 'rev-2' }
  const eventCounts = { s1: 1, s2: 1 }
  const events = {
    s1: [{ type: 'assistant/message', seq: 1, time: 1000, data: { message: { content: [{ type: 'text', text: '开发一个项目工作台插件' }] } } }],
    s2: [{ type: 'assistant/message', seq: 1, time: 2000, data: { message: { content: [{ type: 'text', text: '继续完善插件并发布' }] } } }],
  }
  const headers = Object.fromEntries(['s1', 's2'].map((id, i) => [id, { id, cwd: 'C:\\work', createdAt: i + 1, origin: null }]))
  const calls = { list: 0, observe: [] }
  const sessionQuery = {
    async listSessions() {
      calls.list += 1
      return Object.keys(headers).map((id) => ({ header: headers[id], live: false, persisted: true, formatStatus: 'current' }))
    },
    async observeSession(id) {
      calls.observe.push(id)
      return { header: headers[id], events: [...events[id]], revision: revisions[id], [Symbol.dispose]() {} }
    },
  }
  const sessionPersistence = {
    async list() {
      return Object.keys(headers).map((id) => ({ header: headers[id], revision: revisions[id], eventCount: eventCounts[id] }))
    },
  }
  const service = new WorkbenchService({ store, sessionQuery, sessionPersistence })
  try {
    await service.scan({ force: false })
    assert.deepEqual([...calls.observe].sort(), ['s1', 's2'])
    assert.equal(service.scanState.total, 2)

    await service.scan({ force: false })
    assert.equal(calls.observe.length, 2, 'unchanged sessions must not be re-read')
    assert.equal(service.scanState.total, 0)
    assert.equal(service.scanState.skipped, 2)

    const listBefore = calls.list
    await service.scanDirty()
    assert.equal(calls.list, listBefore, 'an idle periodic pass must not enumerate the corpus')
    assert.equal(calls.observe.length, 2)

    events.s2.push({ type: 'assistant/message', seq: 2, time: 3000, data: { message: { content: [{ type: 'text', text: '已发布 npm 包 demo@1.0.0' }] } } })
    revisions.s2 = 'rev-2b'
    eventCounts.s2 = 2
    service.markSessionDirty('s2')
    await service.scanDirty()
    assert.equal(calls.list, listBefore, 'a dirty pass must not enumerate the whole corpus')
    assert.deepEqual(calls.observe, ['s1', 's2', 's2'])
    assert.equal(service.scanState.total, 1)

    await service.scanDirty()
    assert.equal(calls.list, listBefore)
    assert.equal(calls.observe.length, 3)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('self-check links related historical conversations and files AI outputs into stage outputs', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-enrich-'))
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const report = path.join(tmp, '圆环病毒Cap疫苗_课题论证报告_V1.pdf')
  writeFileSync(report, 'dummy')
  const header = { id: 's-vaccine-old', cwd: tmp, createdAt: 1, origin: null }
  const events = [
    { type: 'user/message', seq: 1, time: 1000, data: { content: [{ type: 'text', text: '继续推进手上的任务' }] } },
    { type: 'assistant/message', seq: 2, time: 1500, data: { message: { content: [{ type: 'text', text: '好的，明白。' }] } } },
    { type: 'user/message', seq: 3, time: 1800, data: { content: [{ type: 'text', text: '按之前方案：用酵母表达鹦鹉圆环病毒、鸽圆环病毒 Cap 蛋白，构建类病毒粒子疫苗。' }] } },
    { type: 'assistant/message', seq: 4, time: 2000, data: { message: { content: [{ type: 'text', text: `已生成并交付：[圆环病毒Cap疫苗_课题论证报告](${report.replace(/\\/g, '/')})` }] } } },
    { type: 'user/message', seq: 5, time: 2100, data: { content: [{ type: 'text', text: '收到' }] } },
    { type: 'assistant/message', seq: 6, time: 2200, data: { message: { content: [{ type: 'text', text: '好的，已记录。' }] } } },
  ]
  const sessionQuery = {
    async listSessions() { return [{ header, live: false, persisted: true, formatStatus: 'current' }] },
    async observeSession() { return { header, events: [...events], revision: 'rev-1', [Symbol.dispose]() {} } },
  }
  const sessionPersistence = {
    async list() { return [{ header, revision: 'rev-1', eventCount: events.length }] },
  }
  const service = new WorkbenchService({ store, sessionQuery, sessionPersistence })
  try {
    const project = await service.createProject({
      name: '鹦鹉圆环病毒、鸽圆环病毒 Cap 蛋白类病毒粒子疫苗',
      summary: '用酵母表达鹦鹉圆环病毒、鸽圆环病毒 Cap 蛋白，构建类病毒粒子疫苗',
      type: 'research',
    })
    await service.scan({ force: false })
    const current = store.state.projects.find((item) => item.id === project.id)
    assert.ok(current.conversations.some((conv) => conv.sessionId === 's-vaccine-old' && conv.label === '自检自动关联'))
    assert.ok(current.conversations.some((conv) => conv.sessionId === 's-vaccine-old' && conv.role === 'main'))
    assert.equal(current.conversations.find((conv) => conv.sessionId === 's-vaccine-old').historical, true)
    assert.ok(current.conversations.find((conv) => conv.sessionId === 's-vaccine-old').reviewedThrough > 0)
    assert.ok(current.statusSummary.length > 0, 'the linked historical conversation should be reviewed immediately')
    assert.ok(current.history.some((entry) => entry.kind === 'review'))
    const outputs = JSON.parse(readFileSync(path.join(tmp, 'outputs.v1.json'), 'utf8'))
    const entry = outputs.projects.find((item) => item.projectId === project.id)
    assert.equal(entry.autoGenerated, true)
    assert.ok(entry.stages.flatMap((stage) => stage.links).some((link) => link.endsWith('圆环病毒Cap疫苗_课题论证报告_V1.pdf')))
    assert.ok(entry.stages.every((stage) => stage.name !== 'AI 产出'))

    await service.scan({ force: false })
    const again = store.state.projects.find((item) => item.id === project.id)
    assert.equal(again.conversations.filter((conv) => conv.sessionId === 's-vaccine-old').length, 1)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('enrichment is domain-agnostic for an unrelated project topic', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-generic-'))
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const report = path.join(tmp, '绿地降温模拟分析报告_V2.md')
  writeFileSync(report, 'dummy')
  const header = { id: 's-urban-green', cwd: tmp, createdAt: 1, origin: null }
  const events = [
    { type: 'user/message', seq: 1, time: 1000, data: { content: [{ type: 'text', text: '继续推进手上的任务' }] } },
    { type: 'assistant/message', seq: 2, time: 1500, data: { message: { content: [{ type: 'text', text: '好的。' }] } } },
    { type: 'user/message', seq: 3, time: 1800, data: { content: [{ type: 'text', text: '按之前方案继续城市绿地降温效应研究，用 ENVI-met 做情景模拟。' }] } },
    { type: 'assistant/message', seq: 4, time: 2000, data: { message: { content: [{ type: 'text', text: `已生成并交付：[绿地降温模拟分析报告](${report.replace(/\\/g, '/')})` }] } } },
  ]
  const sessionQuery = {
    async listSessions() { return [{ header, live: false, persisted: true, formatStatus: 'current' }] },
    async observeSession() { return { header, events: [...events], revision: 'rev-1', [Symbol.dispose]() {} } },
  }
  const sessionPersistence = { async list() { return [{ header, revision: 'rev-1', eventCount: events.length }] } }
  const service = new WorkbenchService({ store, sessionQuery, sessionPersistence })
  try {
    const project = await service.createProject({ name: '城市绿地降温效应研究', summary: '评估城市绿地布局对地表温度的降温效应', type: 'research' })
    await service.scan({ force: false })
    const current = store.state.projects.find((item) => item.id === project.id)
    assert.ok(current.conversations.some((conv) => conv.sessionId === 's-urban-green' && conv.historical === true))
    assert.ok(current.statusSummary.length > 0)
    const outputs = JSON.parse(readFileSync(path.join(tmp, 'outputs.v1.json'), 'utf8'))
    const entry = outputs.projects.find((item) => item.projectId === project.id)
    assert.ok(entry.stages.length >= 1)
    assert.ok(entry.stages.every((stage) => stage.name !== 'AI 产出'))
    assert.ok(entry.stages.some((stage) => stage.links.some((link) => link.endsWith('绿地降温模拟分析报告_V2.md'))))
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})
