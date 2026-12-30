import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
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
    const t0 = Date.parse('2026-12-30T06:00:00Z')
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
