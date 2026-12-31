import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { WorkbenchStore } from '../lib/store.js'
import {
  WorkbenchService,
  classifyOutput,
  outputTaxonomyFor,
  DEFAULT_OUTPUT_TAXONOMY,
  matchSessionsToProject,
} from '../lib/workbench.js'
import {
  buildOutputVerificationPrompt,
  normalizeOutputVerification,
  verifyOutputStagesWithModel,
} from '../lib/classify-model.js'
import { detectDeliverablesFromMessages } from '../lib/deliverables.js'
import { workbenchToolsForExposure } from '../lib/tools.js'
import { compareVersions } from '../lib/review.js'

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
    assert.equal(entry.taxonomySource, 'default')
    assert.equal(entry.taxonomy.length, DEFAULT_OUTPUT_TAXONOMY.length)
    const linkPath = report.replace(/\\/g, '/').toLowerCase()
    assert.equal(entry.classifications[linkPath].stage, '执行与产出')
    assert.equal(entry.classifications[linkPath].artifactKind, '文档')
    assert.equal(entry.classifications[linkPath].source, 'classifier')
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('output classification separates stage from artifact kind and draft/final status', () => {
  const taxonomy = { source: 'default', stages: DEFAULT_OUTPUT_TAXONOMY }
  const plan = classifyOutput({
    path: 'C:/work/课题论证报告_最终版_V3.pdf',
    sessionTitle: '立项讨论',
    context: '已生成并交付：[课题论证报告]',
  }, taxonomy)
  assert.equal(plan.stage, '规划与立项')
  assert.equal(plan.artifactKind, '文档')
  assert.equal(plan.status, 'final')
  const review = classifyOutput({ path: 'C:/work/文献综述初稿.docx', sessionTitle: '综述写作', context: '' }, taxonomy)
  assert.equal(review.stage, '调研与设计')
  assert.equal(review.status, 'draft')
  const audit = classifyOutput({ path: 'C:/work/待核项核验报告_V2.md', sessionTitle: '', context: '' }, taxonomy)
  assert.equal(audit.stage, '验证与评估')
  const ambiguous = classifyOutput({ path: 'C:/work/会议纪要_20261224.docx', sessionTitle: '课题组周会', context: '' }, taxonomy)
  assert.equal(ambiguous.stage, null)
  assert.equal(ambiguous.artifactKind, '文档')
})

test('configured taxonomy replaces generated stages and can be matched by descriptions and keywords', () => {
  const configured = outputTaxonomyFor({}, {
    taxonomySource: 'configured',
    taxonomy: [
      { name: '流行病学与代表株筛选', keywords: '流行病 代表株 单倍型' },
      { name: '结构预测与抗原性评估', keywords: '结构 抗原 表位' },
      { name: '发表与交付', keywords: '发表 投稿', examples: ['审稿回复信'] },
    ],
  })
  assert.equal(configured.source, 'configured')
  assert.equal(configured.stages.length, 3)
  const epi = classifyOutput({
    path: 'C:/work/中国BFDV与PiCV流行株及Cap代表株筛选报告_V1.md',
    sessionTitle: '代表株筛选',
    context: '',
  }, configured)
  assert.equal(epi.stage, '流行病学与代表株筛选')
  const structure = classifyOutput({ path: 'C:/work/B4_结构预测复核_V2.md', sessionTitle: '', context: '' }, configured)
  assert.equal(structure.stage, '结构预测与抗原性评估')
  const reply = classifyOutput({ path: 'C:/work/审稿回复_v1.docx', sessionTitle: '投稿', context: '' }, configured)
  assert.equal(reply.stage, '发表与交付')
})

test('auto output classification queues ambiguous files, applies corrections, and keeps the configured taxonomy', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-taxonomy-'))
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const design = path.join(tmp, '城市噪声治理方案设计_V1.md')
  const cost = path.join(tmp, '城市噪声治理成本核查报告_V1.md')
  const minutes = path.join(tmp, '城市噪声治理会议纪要.docx')
  for (const file of [design, cost, minutes]) writeFileSync(file, 'dummy')
  const header = { id: 's-noise', cwd: tmp, createdAt: 1, origin: null }
  const links = [design, cost, minutes].map((file) => `[${path.basename(file)}](${file.replace(/\\/g, '/')})`).join('、')
  const events = [
    { type: 'user/message', seq: 1, time: 1000, data: { content: [{ type: 'text', text: '继续推进手上的任务' }] } },
    { type: 'user/message', seq: 2, time: 1800, data: { content: [{ type: 'text', text: '按之前方案继续城市噪声治理项目，完成监测、降噪设计和成本核查。' }] } },
    { type: 'assistant/message', seq: 3, time: 2000, data: { message: { content: [{ type: 'text', text: `已生成并交付：${links}` }] } } },
  ]
  const sessionQuery = {
    async listSessions() { return [{ header, live: false, persisted: true, formatStatus: 'current' }] },
    async observeSession() { return { header, events: [...events], revision: 'rev-1', [Symbol.dispose]() {} } },
  }
  const sessionPersistence = { async list() { return [{ header, revision: 'rev-1', eventCount: events.length }] } }
  const service = new WorkbenchService({ store, sessionQuery, sessionPersistence })
  try {
    const project = await service.createProject({ name: '城市噪声治理项目', summary: '监测城市噪声并制定降噪方案', type: 'research' })
    writeFileSync(path.join(tmp, 'outputs.v1.json'), JSON.stringify({
      version: 1,
      projects: [{
        projectId: project.id,
        code: project.code,
        name: project.name,
        autoGenerated: true,
        taxonomySource: 'configured',
        taxonomy: [
          { name: '噪声监测与方案设计', keywords: '监测 噪声 方案 设计' },
          { name: '成本与效果核查', keywords: '成本 核查 效果 评估' },
          { name: '交付发布', keywords: '交付 发布' },
        ],
        corrections: { '城市噪声治理方案设计': '交付发布' },
      }],
    }, null, 2))
    await service.scan({ force: false })
    const outputs = JSON.parse(readFileSync(path.join(tmp, 'outputs.v1.json'), 'utf8'))
    const entry = outputs.projects.find((item) => item.projectId === project.id)
    assert.equal(entry.taxonomySource, 'configured')
    assert.deepEqual(entry.taxonomy.map((stage) => stage.name), ['噪声监测与方案设计', '成本与效果核查', '交付发布'])
    const stageOf = (suffix) => entry.stages.find((stage) => stage.links.some((link) => link.endsWith(suffix)))
    assert.equal(stageOf('城市噪声治理方案设计_V1.md').name, '交付发布', 'a correction must override the classifier')
    assert.equal(stageOf('城市噪声治理成本核查报告_V1.md').name, '成本与效果核查')
    assert.equal(stageOf('城市噪声治理会议纪要.docx').name, '待归类')
    const key = (file) => file.replace(/\\/g, '/').toLowerCase()
    assert.equal(entry.classifications[key(design)].source, 'correction')
    assert.equal(entry.classifications[key(design)].confidence, 1)
    assert.equal(entry.classifications[key(minutes)].stage, null)
    assert.ok(entry.stages.every((stage) => stage.name !== 'AI 产出'))

    const changed = await service.setOutputTaxonomy(project.id, [
      { name: '环境监测', keywords: '监测' },
      { name: '降噪设计', keywords: '设计 方案' },
      { name: '成本核算', keywords: '成本' },
      { name: '发布', keywords: '交付 发布' },
    ])
    assert.equal(changed.reclassified, true)
    const after = JSON.parse(readFileSync(path.join(tmp, 'outputs.v1.json'), 'utf8')).projects.find((item) => item.projectId === project.id)
    assert.equal(after.taxonomySource, 'configured')
    assert.deepEqual(after.taxonomy.map((stage) => stage.name), ['环境监测', '降噪设计', '成本核算', '发布'])
    const stageAfter = (suffix) => after.stages.find((stage) => stage.links.some((link) => link.endsWith(suffix)))
    assert.equal(stageAfter('城市噪声治理成本核查报告_V1.md').name, '成本核算')
    assert.equal(stageAfter('城市噪声治理方案设计_V1.md').name, '降噪设计', 'a correction naming a removed stage falls back to the classifier')
    assert.equal(stageAfter('城市噪声治理会议纪要.docx').name, '待归类')
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('review appends newly delivered outputs to an auto entry and classifies them', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-incremental-outputs-'))
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const first = path.join(tmp, '城市绿地降温效应研究报告_V1.md')
  const second = path.join(tmp, '城市绿地养护手册_V1.md')
  for (const file of [first, second]) writeFileSync(file, 'dummy')
  let clock = 10000
  const header = { id: 's-green-2', cwd: tmp, createdAt: 1, origin: null }
  const events = [
    { type: 'user/message', seq: 1, time: 1000, data: { content: [{ type: 'text', text: '继续推进手上的任务' }] } },
    { type: 'user/message', seq: 2, time: 1500, data: { content: [{ type: 'text', text: '继续城市绿地降温效应研究，完成情景模拟。' }] } },
    { type: 'assistant/message', seq: 3, time: 2000, data: { message: { content: [{ type: 'text', text: `已生成并交付：[城市绿地降温效应研究报告](${first.replace(/\\/g, '/')})` }] } } },
  ]
  const sessionQuery = {
    async listSessions() { return [{ header, live: false, persisted: true, formatStatus: 'current' }] },
    async observeSession() { return { header, events: [...events], revision: `rev-${events.length}`, [Symbol.dispose]() {} } },
  }
  const sessionPersistence = { async list() { return [{ header, revision: `rev-${events.length}`, eventCount: events.length }] } }
  const service = new WorkbenchService({ store, sessionQuery, sessionPersistence, now: () => clock })
  try {
    const project = await service.createProject({ name: '城市绿地降温效应研究', summary: '评估城市绿地布局对地表温度的降温效应', type: 'research' })
    await service.scan({ force: false })
    let entry = JSON.parse(readFileSync(path.join(tmp, 'outputs.v1.json'), 'utf8')).projects.find((item) => item.projectId === project.id)
    assert.ok(entry.stages.flatMap((stage) => stage.links).some((link) => link.endsWith('城市绿地降温效应研究报告_V1.md')))

    events.push({
      type: 'assistant/message',
      seq: 4,
      time: 11000,
      data: { message: { content: [{ type: 'text', text: `已生成并交付：[城市绿地养护手册](${second.replace(/\\/g, '/')})` }] } },
    })
    clock = 12000
    await service.runReview({ projectIds: [project.id], useModel: false })
    entry = JSON.parse(readFileSync(path.join(tmp, 'outputs.v1.json'), 'utf8')).projects.find((item) => item.projectId === project.id)
    const links = entry.stages.flatMap((stage) => stage.links)
    assert.ok(links.some((link) => link.endsWith('城市绿地降温效应研究报告_V1.md')), 'existing outputs stay')
    assert.ok(links.some((link) => link.endsWith('城市绿地养护手册_V1.md')), 'new outputs are appended by review')
    const key = second.replace(/\\/g, '/').toLowerCase()
    assert.ok(entry.sources[key] && entry.sources[key].context.length > 0)
    assert.ok(entry.classifications[key])
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('legacy autoGenerated entries without plugin bookkeeping are treated as user-owned', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-legacy-outputs-'))
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const report = path.join(tmp, '报告_V1.md')
  writeFileSync(report, 'dummy')
  const service = new WorkbenchService({ store, sessionQuery: { async listSessions() { return [] } } })
  try {
    const project = await service.createProject({ name: '自定义阶段保护测试', type: 'research' })
    const outputsFile = path.join(tmp, 'outputs.v1.json')
    writeFileSync(outputsFile, JSON.stringify({
      version: 1,
      projects: [{
        projectId: project.id,
        code: project.code,
        name: project.name,
        autoGenerated: true,
        stages: [{ name: '我手工整理的阶段', links: [report], keywords: '' }],
      }],
    }, null, 2))
    const before = readFileSync(outputsFile, 'utf8')
    assert.equal(await service.refreshAutoOutputs(project.id), false)
    assert.equal(readFileSync(outputsFile, 'utf8'), before)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('LLM output verifier validates stages, ignores invented or low-confidence answers, and batches the call', async () => {
  const stages = [
    { name: '规划与立项', description: '立项论证', keywords: '立项 论证' },
    { name: '复盘与归档', description: '归档复盘', keywords: '归档 复盘' },
  ]
  const items = [
    { key: 'k1', name: '项目复盘.md', path: 'C:/work/项目复盘.md', sessionTitle: '周会', context: '归档', candidates: [{ name: '复盘与归档' }] },
    { key: 'k2', name: '草稿.docx', path: 'C:/work/草稿.docx', sessionTitle: '', context: '', candidates: [] },
  ]
  const prompt = buildOutputVerificationPrompt({
    project: { name: '示例项目', summary: '摘要', tags: ['标签'] },
    taxonomy: { stages },
    items,
  })
  assert.match(prompt.system, /只输出一个 JSON 对象/)
  assert.match(prompt.user, /复盘与归档/)
  assert.match(prompt.user, /"id":"1"/)

  const parsed = normalizeOutputVerification(JSON.stringify({
    decisions: [
      { id: '1', stage: '复盘与归档', confidence: 0.9, reason: '文件名与上下文都指向复盘' },
      { id: '2', stage: '不存在的阶段', confidence: 0.99 },
    ],
  }), items, stages)
  assert.equal(parsed.k1.stage, '复盘与归档')
  assert.equal(parsed.k2.stage, null)
  const low = normalizeOutputVerification(JSON.stringify({
    decisions: [{ id: '1', stage: '复盘与归档', confidence: 0.2 }],
  }), items, stages)
  assert.equal(low.k1.stage, null)
  assert.throws(() => normalizeOutputVerification('{"decisions":[]}', items, stages))

  let calls = 0
  const llm = {
    async prepareCall() {
      return {
        config: {},
        async *stream(args) {
          calls += 1
          const payload = JSON.parse(args.messages[0].content[0].text)
          const decisions = payload.files.map((file) => ({
            id: file.id,
            stage: '复盘与归档',
            confidence: 0.85,
            reason: '测试',
          }))
          yield { type: 'text-delta', text: JSON.stringify({ decisions }) }
          yield { type: 'finish', reason: { kind: 'stop' } }
        },
      }
    },
  }
  const result = await verifyOutputStagesWithModel({
    llm,
    selection: { provider: 'mock', model: 'mock-1' },
    project: { name: '示例项目' },
    taxonomy: { stages },
    items,
  })
  assert.equal(calls, 1)
  assert.equal(result.decisions.k1.stage, '复盘与归档')
  assert.equal(result.decisions.k2.stage, '复盘与归档')
  assert.equal(result.warnings.length, 0)
})

test('optional model verification classifies pending outputs, caches decisions, and stays off by default', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-llm-'))
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const manual = path.join(tmp, '城市绿地养护手册_V1.md')
  const second = path.join(tmp, '城市绿地养护记录_V1.md')
  for (const file of [manual, second]) writeFileSync(file, 'dummy')
  let clock = 10000
  const header = { id: 's-green-llm', cwd: tmp, createdAt: 1, origin: null }
  const events = [
    { type: 'user/message', seq: 1, time: 1000, data: { content: [{ type: 'text', text: '继续推进手上的任务' }] } },
    { type: 'user/message', seq: 2, time: 1500, data: { content: [{ type: 'text', text: '继续城市绿地降温效应研究，整理一份养护手册。' }] } },
    { type: 'assistant/message', seq: 3, time: 2000, data: { message: { content: [{ type: 'text', text: `已生成并交付：[城市绿地养护手册](${manual.replace(/\\/g, '/')})` }] } } },
  ]
  const sessionQuery = {
    async listSessions() { return [{ header, live: false, persisted: true, formatStatus: 'current' }] },
    async observeSession() { return { header, events: [...events], revision: 'rev-1', [Symbol.dispose]() {} } },
  }
  const sessionPersistence = { async list() { return [{ header, revision: 'rev-1', eventCount: events.length }] } }
  let classifyCalls = 0
  const llm = {
    async prepareCall() {
      return {
        config: {},
        async *stream(args) {
          if (String(args.system || '').includes('产出阶段复核员')) {
            classifyCalls += 1
            const payload = JSON.parse(args.messages[0].content[0].text)
            const decisions = payload.files.map((file) => ({
              id: file.id,
              stage: '复盘与归档',
              confidence: 0.82,
              reason: '养护手册用于归档复用',
            }))
            yield { type: 'text-delta', text: JSON.stringify({ decisions }) }
          } else {
            yield {
              type: 'text-delta',
              text: JSON.stringify({
                currentState: '已完成绿地降温研究并生成养护手册',
                progress: ['生成了养护手册'],
                challenges: [],
                nextActions: [],
                versionSuggestion: null,
                stageSuggestion: null,
              }),
            }
          }
          yield { type: 'finish', reason: { kind: 'stop' } }
        },
      }
    },
  }
  const selection = { provider: 'mock', model: 'mock-1' }
  const service = new WorkbenchService({
    store,
    sessionQuery,
    sessionPersistence,
    getLlm: () => llm,
    getDefaultModel: () => ({ currentSelection: () => selection }),
    now: () => clock,
  })
  try {
    const project = await service.createProject({ name: '城市绿地降温效应研究', summary: '评估城市绿地布局对地表温度的降温效应', type: 'research' })
    await service.scan({ force: false })
    const key = manual.replace(/\\/g, '/').toLowerCase()
    const readEntry = () => JSON.parse(readFileSync(path.join(tmp, 'outputs.v1.json'), 'utf8')).projects.find((item) => item.projectId === project.id)
    let entry = readEntry()
    assert.equal(entry.classifications[key].stage, null)
    assert.ok(entry.stages.some((stage) => stage.name === '待归类'))
    assert.equal(classifyCalls, 0, 'model verification must stay off by default')
    assert.equal(store.state.settings.classifyOutputsWithModel, false)

    // One-run override works while the global setting remains off.
    clock = 11000
    await service.runReview({ projectIds: [project.id], useModel: false, classifyWithModel: true })
    entry = readEntry()
    assert.equal(entry.classifications[key].stage, '复盘与归档')
    assert.equal(entry.classifications[key].source, 'llm')
    assert.ok(entry.stages.some((stage) => stage.name === '复盘与归档' && stage.links.some((link) => link.endsWith('城市绿地养护手册_V1.md'))))
    assert.ok(!entry.stages.some((stage) => stage.name === '待归类'))
    assert.equal(entry.llmVerification[key].stage, '复盘与归档')
    assert.equal(entry.llmClassification.accepted, 1)
    assert.equal(entry.llmClassification.provider, 'mock')
    assert.equal(classifyCalls, 1)
    assert.equal(store.state.settings.classifyOutputsWithModel, false, 'a one-run override must not change the global setting')

    await service.runReview({ projectIds: [project.id], useModel: true })
    entry = readEntry()
    assert.equal(entry.classifications[key].stage, '复盘与归档', 'cached model decision survives reclassification')
    assert.equal(classifyCalls, 1, 'unchanged decisions are not re-sent to the model')

    // Global opt-in handles a newly delivered pending file on the next review.
    events.push({
      type: 'assistant/message',
      seq: 4,
      time: 12000,
      data: { message: { content: [{ type: 'text', text: `已生成并交付：[城市绿地养护记录](${second.replace(/\\/g, '/')})` }] } },
    })
    clock = 13000
    await service.updateSettings({ classifyOutputsWithModel: true })
    assert.equal(store.state.settings.classifyOutputsWithModel, true)
    await service.runReview({ projectIds: [project.id], useModel: true })
    entry = readEntry()
    const secondKey = second.replace(/\\/g, '/').toLowerCase()
    assert.equal(entry.classifications[secondKey].stage, '复盘与归档')
    assert.equal(entry.classifications[secondKey].source, 'llm')
    assert.ok(entry.stages.some((stage) => stage.name === '复盘与归档' && stage.links.some((link) => link.endsWith('城市绿地养护记录_V1.md'))))
    assert.equal(classifyCalls, 2)
    await service.runReview({ projectIds: [project.id], useModel: true })
    assert.equal(classifyCalls, 2, 'no pending files means no model calls')
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('project matching uses profile and manual seeds instead of falling back to a generic name', () => {
  const sessions = {
    's-cap': {
      id: 's-cap',
      title: '酵母表达圆环病毒Cap蛋白结构预测核实',
      searchTerms: ['圆环病毒', 'cap', '结构预测', 'alphafold', 'boltz', 'symprofold', 'esmfold'],
      userTerms: ['圆环病毒', 'cap', '结构预测', 'alphafold', 'boltz', '微信文章'],
    },
    's-blf': {
      id: 's-blf',
      title: '乳铁蛋白 bLF Boltz-2 结构预测',
      searchTerms: ['乳铁蛋白', 'blf', 'boltz', '结构预测', 'alphafold'],
      userTerms: ['乳铁蛋白', 'blf', 'boltz', '结构预测'],
    },
    's-week': {
      id: 's-week',
      title: '人工智能生物领域周报生成',
      searchTerms: ['人工智能', '生物', '周报'],
      userTerms: ['人工智能', '生物', '周报'],
    },
    's-books': {
      id: 's-books',
      title: 'AI辅助生物医学研究新书推荐',
      searchTerms: ['人工智能', '生物医学', '新书', '推荐'],
      userTerms: ['人工智能', '生物医学', '新书', '推荐'],
    },
    's-wechat': {
      id: 's-wechat',
      title: '微信文章经验借鉴分析',
      searchTerms: ['微信文章', '经验', '借鉴'],
      userTerms: ['微信文章', '经验'],
    },
    's-capacity': {
      id: 's-capacity',
      title: '机房容量与电容负载评估',
      searchTerms: ['cap', '容量', '电容', '负载'],
      userTerms: ['cap', '容量'],
    },
  }
  const generic = {
    name: '人工智能在蛋白质预测领域的应用',
    summary: '',
    tags: [],
    intent: {},
    plan: {},
    conversations: [],
  }
  assert.deepEqual(matchSessionsToProject(generic, sessions, new Set()), [], 'name-only generic projects must not auto-link')
  const profiled = {
    ...generic,
    summary: '用 AlphaFold、Boltz-2 等软件预测圆环病毒 Cap 蛋白与乳铁蛋白结构',
    tags: ['Cap', '结构预测', 'AlphaFold', 'Boltz-2', '乳铁蛋白'],
  }
  const matched = matchSessionsToProject(profiled, sessions, new Set())
  assert.ok(matched.includes('s-cap'))
  assert.ok(matched.includes('s-blf'))
  assert.ok(!matched.includes('s-week'))
  assert.ok(!matched.includes('s-books'))
  assert.ok(!matched.includes('s-wechat'))
  assert.ok(!matched.includes('s-capacity'), 'a single ambiguous 3-letter tag hit must not be enough')

  const withSeed = {
    ...profiled,
    conversations: [{ sessionId: 's-cap', title: '酵母表达圆环病毒Cap蛋白结构预测核实', label: '手动关联', historical: true }],
  }
  const seededByTags = matchSessionsToProject(withSeed, sessions, new Set(['s-cap']))
  assert.ok(seededByTags.includes('s-blf'))
  assert.ok(!seededByTags.includes('s-week'))
  assert.ok(!seededByTags.includes('s-books'))
  assert.ok(!seededByTags.includes('s-wechat'), 'seed workflow words must not bypass the tag gate')

  sessions['s-seed'] = {
    id: 's-seed',
    title: '酵母表达圆环病毒Cap蛋白结构预测核实',
    searchTerms: ['圆环病毒', 'cap', '结构预测', 'alphafold', 'boltz'],
    userTerms: ['圆环病毒', 'cap', '结构预测', 'alphafold', 'boltz'],
  }
  sessions['s-cap-2'] = {
    id: 's-cap-2',
    title: '圆环病毒 Cap 结构预测图件整理',
    searchTerms: ['圆环病毒', 'cap', '结构预测', '结构图', '图件'],
    userTerms: ['圆环病毒', 'cap', '结构预测', '结构图'],
  }
  const seeded = {
    name: '新项目',
    summary: '',
    tags: [],
    intent: {},
    plan: {},
    conversations: [{ sessionId: 's-seed', title: '酵母表达圆环病毒Cap蛋白结构预测核实', label: '手动关联', historical: true }],
  }
  const seedMatches = matchSessionsToProject(seeded, sessions, new Set(['s-seed']))
  assert.ok(seedMatches.includes('s-cap-2'))
  assert.ok(!seedMatches.includes('s-week'))
})

test('a manually linked historical conversation is scanned in full and imports outputs without an anchor filename', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-manual-link-'))
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const report = path.join(tmp, 'result_T1.csv')
  writeFileSync(report, 'dummy')
  const header = { id: 's-manual', cwd: tmp, createdAt: 1, origin: null }
  const events = [
    { type: 'user/message', seq: 1, time: 1000, data: { content: [{ type: 'text', text: '继续推进手上的任务' }] } },
    { type: 'assistant/message', seq: 2, time: 1500, data: { message: { content: [{ type: 'text', text: `已交付：[result_T1.csv](${report.replace(/\\/g, '/')})` }] } } },
  ]
  const sessionQuery = {
    async listSessions() { return [{ header, live: false, persisted: true, formatStatus: 'current' }] },
    async observeSession() { return { header, events: [...events], revision: 'rev-1', [Symbol.dispose]() {} } },
  }
  const sessionPersistence = { async list() { return [{ header, revision: 'rev-1', eventCount: events.length }] } }
  const service = new WorkbenchService({ store, sessionQuery, sessionPersistence })
  try {
    const project = await service.createProject({ name: '人工智能在蛋白质预测领域的应用', summary: '蛋白质结构预测项目', type: 'research' })
    await service.scan({ force: false })
    await service.updateProject(project.id, {
      conversations: [{
        sessionId: 's-manual',
        title: '某预测对话',
        role: 'main',
        label: '手动关联',
        historical: true,
        addedAt: Date.now(),
        archived: false,
      }],
    })
    await service.runReview({ projectIds: [project.id], useModel: false })
    const outputs = JSON.parse(readFileSync(path.join(tmp, 'outputs.v1.json'), 'utf8'))
    const entry = outputs.projects.find((item) => item.projectId === project.id)
    assert.ok(entry, 'review should create an auto-generated outputs entry for a manually linked source')
    assert.ok(entry.stages.flatMap((stage) => stage.links).some((link) => link.endsWith('result_T1.csv')))
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('auto-enrich can link one conversation to two projects while only attaching its best match', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-cross-project-'))
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const header = { id: 's-shared', cwd: tmp, createdAt: 1, origin: null }
  const events = [
    { type: 'user/message', seq: 1, time: 1000, data: { content: [{ type: 'text', text: '我们做了圆环病毒 Cap 蛋白结构预测，用了 AlphaFold、Boltz 和 SymProFold。' }] } },
    { type: 'assistant/message', seq: 2, time: 1500, data: { message: { content: [{ type: 'text', text: '已整理圆环病毒 Cap 结构预测结果与图件。' }] } } },
  ]
  const sessionQuery = {
    async listSessions() { return [{ header, live: false, persisted: true, formatStatus: 'current' }] },
    async observeSession() { return { header, events: [...events], revision: 'rev-1', [Symbol.dispose]() {} } },
  }
  const sessionPersistence = { async list() { return [{ header, revision: 'rev-1', eventCount: events.length }] } }
  const service = new WorkbenchService({ store, sessionQuery, sessionPersistence })
  try {
    const a = await service.createProject({ name: '圆环病毒 Cap 蛋白结构预测', summary: '用 AlphaFold、Boltz、SymProFold 预测圆环病毒 Cap 蛋白结构', type: 'research' })
    const b = await service.createProject({ name: '人工智能在蛋白质预测领域的应用', summary: 'AI 预测蛋白结构', tags: ['Cap', '结构预测', 'AlphaFold', 'Boltz'], type: 'research' })
    await service.scan({ force: false })
    const state = store.state
    const pa = state.projects.find((item) => item.id === a.id)
    const pb = state.projects.find((item) => item.id === b.id)
    assert.ok(pa.conversations.some((conv) => conv.sessionId === 's-shared' && conv.label === '自检自动关联'))
    assert.ok(pb.conversations.some((conv) => conv.sessionId === 's-shared' && conv.label === '自检自动关联'), 'a session linked elsewhere must remain eligible')
    assert.equal(pb.conversations.filter((conv) => !String(conv.title || '').startsWith('项目对话 · ')).length, 1)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('refreshAutoLinks replaces only auto-linked conversations and preserves manual seeds', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-refresh-links-'))
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const service = new WorkbenchService({ store, sessionQuery: { async listSessions() { return [] } } })
  try {
    const project = await service.createProject({
      name: '人工智能在蛋白质预测领域的应用',
      summary: 'AI 预测蛋白结构',
      tags: ['Cap', '结构预测', 'AlphaFold', 'Boltz'],
      type: 'research',
    })
    await service.updateProject(project.id, {
      conversations: [
        { sessionId: 's-seed', title: '酵母表达圆环病毒Cap蛋白结构预测核实', role: 'main', label: '手动关联', historical: true, addedAt: Date.now(), archived: false },
        { sessionId: 's-old', title: '人工智能生物领域周报生成', role: 'branch', label: '自检自动关联', historical: true, addedAt: Date.now(), archived: false },
      ],
    })
    await store.mutate((draft) => {
      draft.sessions['s-seed'] = { id: 's-seed', title: '酵母表达圆环病毒Cap蛋白结构预测核实', searchTerms: ['圆环病毒', 'cap', '结构预测', 'alphafold', 'boltz'], userTerms: ['圆环病毒', 'cap', '结构预测', 'alphafold', 'boltz'] }
      draft.sessions['s-new'] = { id: 's-new', title: '圆环病毒 Cap 结构预测图件整理', searchTerms: ['圆环病毒', 'cap', '结构预测', 'alphafold', 'boltz', '结构图'], userTerms: ['圆环病毒', 'cap', '结构预测', '结构图'] }
      draft.sessions['s-old'] = { id: 's-old', title: '人工智能生物领域周报生成', searchTerms: ['人工智能', '生物', '周报'], userTerms: ['人工智能', '生物', '周报'] }
    })
    const result = await service.refreshAutoLinks(project.id)
    assert.equal(result.skipped, false)
    assert.ok(result.added.some((conv) => conv.sessionId === 's-new'))
    assert.ok(result.removed.some((conv) => conv.sessionId === 's-old'))
    const current = store.state.projects.find((item) => item.id === project.id)
    assert.ok(current.conversations.some((conv) => conv.sessionId === 's-seed' && conv.label === '手动关联'))
    assert.ok(current.conversations.some((conv) => conv.sessionId === 's-new' && conv.label === '自检自动关联'))
    assert.ok(!current.conversations.some((conv) => conv.sessionId === 's-old'))
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('deliverable detector handles negation, mixed versions, markdown wrappers and local package punctuation', () => {
  const time = Date.parse('2026-12-30T06:00:00Z')
  const detect = (text) => detectDeliverablesFromMessages('s', 'work', [{ role: 'assistant', seq: 1, time, text }])

  const englishNegative = detect('v0.4.0 is not yet published: https://www.npmjs.com/package/demo-pkg/v/0.4.0')
  assert.equal(englishNegative.releases.length, 0)
  assert.equal(englishNegative.publications.length, 0)
  assert.equal(englishNegative.assets.length, 0)

  const mixedNegative = detect('v0.3.1 已发布；v0.4.0 尚未发布：https://github.com/acme/demo/releases/tag/v0.4.0')
  assert.equal(mixedNegative.releases.length, 0)
  assert.equal(mixedNegative.publications.length, 0)

  const neutralNegative = detect('v0.3.1 已发布。尚未发布下一版。链接：https://github.com/acme/demo/releases/tag/v0.4.0')
  assert.equal(neutralNegative.releases.length, 0)
  assert.equal(neutralNegative.publications.length, 0)

  const mixedPositive = detect('v0.4.0 尚未发布；v0.3.1 已发布：https://github.com/acme/demo/releases/tag/v0.3.1')
  assert.equal(mixedPositive.releases.length, 1)
  assert.equal(mixedPositive.releases[0].version, 'v0.3.1')

  const wrapped = detect('已发布：`https://github.com/acme/demo/releases/tag/v0.3.0` 与 `https://www.npmjs.com/package/demo-pkg/v/0.3.0`')
  assert.equal(wrapped.releases.length, 1, 'npm and GitHub release for the same version merge into one release')
  assert.equal(wrapped.releases[0].version, 'v0.3.0')
  assert.deepEqual(wrapped.releases[0].links.sort(), [
    'https://github.com/acme/demo/releases/tag/v0.3.0',
    'https://www.npmjs.com/package/demo-pkg/v/0.3.0',
  ])
  assert.ok(wrapped.publications.every((item) => !item.url.endsWith('`')))

  const packaged = detect('打包完成：dist\\demo-0.3.0.tgz')
  assert.equal(packaged.assets.length, 1)
  assert.equal(packaged.assets[0].path, 'dist\\demo-0.3.0.tgz')
  assert.equal(packaged.productions, undefined)
  const absolutePackage = detect('发布完成：C:\\tmp\\demo-0.3.0.tgz')
  assert.equal(absolutePackage.assets.length, 1)
  assert.equal(absolutePackage.assets[0].path, 'C:\\tmp\\demo-0.3.0.tgz')
  const plannedPackage = detect('计划打包：dist\\demo-0.4.0.tgz')
  assert.equal(plannedPackage.assets.length, 0)

  const notSucceeded = detect('并未发布成功：https://www.npmjs.com/package/demo-pkg/v/0.4.0')
  assert.equal(notSucceeded.releases.length, 0)
})

test('auto discovery resolves relative local archives from the observed header cwd', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-relative-'))
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const archiveRel = path.join('dist', 'demo-0.3.0.tgz')
  const archiveAbs = path.join(tmp, archiveRel)
  mkdirSync(path.dirname(archiveAbs), { recursive: true })
  writeFileSync(archiveAbs, 'dummy')
  const header = { id: 's-release-rel', cwd: tmp, createdAt: 1, origin: null }
  const events = [{
    type: 'assistant/message', seq: 1, time: Date.now() + 1000,
    data: { message: { content: [{ type: 'text', text: '发布完成：dist\\demo-0.3.0.tgz' }] } },
  }]
  const sessionQuery = {
    async observeSession() {
      return { header, events: [...events], revision: 1, [Symbol.dispose]() {} }
    },
  }
  const service = new WorkbenchService({ store, sessionQuery })
  try {
    const project = await service.createProject({ name: 'Relative archive', type: 'plugin', summary: 'test', sessionId: 's-release-rel' })
    assert.deepEqual(store.state.sessions, {}, 'the test intentionally starts without a cached session cwd')
    const asset = project.assets.find((item) => item.kind === 'file')
    assert.ok(asset, 'relative local release archive should be captured')
    assert.equal(asset.path, archiveAbs)
    assert.equal(asset.origin, 'auto-capture')
    assert.match(asset.evidence, /发布完成/)
    assert.equal(project.releases.length, 0)
    assert.equal(project.productions.length, 0)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('auto discovery never rewrites a manually curated content work with the same title and path', async () => {
  const eventsRef = { events: [] }
  const env = tempEnv(eventsRef)
  try {
    const artifact = path.join(env.tmp, '测试博文.md')
    writeFileSync(artifact, 'dummy')
    const project = await env.service.createProject({ name: 'Manual production', type: 'article' })
    await env.service.updateProject(project.id, {
      conversations: [{ sessionId: 's-production', title: 'work', role: 'main' }],
      productions: [{
        id: 'prd-manual', title: '测试博文', type: 'article', version: 'v0.1.0', stage: 'text_editing',
        artifactPath: artifact, notes: 'manual', origin: 'manual',
      }],
    })
    eventsRef.events = [{
      type: 'assistant/message', seq: 1, time: Date.now() + 1000,
      data: { message: { content: [{ type: 'text', text: `已生成博文：\n标题：测试博文\n终稿：[测试博文](${artifact.replace(/\\/g, '/')})` }] } },
    }]
    await env.service.autoDiscoverProject(project.id, { full: true })
    const current = env.store.state.projects.find((item) => item.id === project.id)
    assert.equal(current.productions.length, 1)
    assert.equal(current.productions[0].origin, 'manual')
    assert.equal(current.productions[0].stage, 'text_editing')
    assert.equal(current.productions[0].notes, 'manual')
    assert.equal(current.productions[0].version, 'v0.1.0')
  } finally { env.cleanup() }
})

test('undo after a no-new-messages review keeps later auto-capture records', async () => {
  const eventsRef = { events: [] }
  const env = tempEnv(eventsRef)
  try {
    const project = await env.service.createProject({ name: 'Undo empty review', type: 'plugin' })
    await env.service.updateProject(project.id, {
      conversations: [{ sessionId: 's-empty-review', title: 'work', role: 'main' }],
    })
    // This message predates the project creation, so the first review sees no new messages.
    eventsRef.events = [{
      type: 'assistant/message', seq: 1, time: 1000,
      data: { message: { content: [{ type: 'text', text: '旧消息：已完成登录模块。' }] } },
    }]
    const report = await env.service.runReview({ projectIds: [project.id], useModel: false })
    assert.equal(report.items[0].analysisMode, 'none')
    eventsRef.events.push({
      type: 'assistant/message', seq: 2, time: Date.now() + 5000,
      data: { message: { content: [{ type: 'text', text: '发布成功：demo-pkg@1.2.3 https://www.npmjs.com/package/demo-pkg' }] } },
    })
    await env.service.autoDiscoverProject(project.id, { full: false })
    const undone = await env.service.undoReview(report.id)
    const current = env.store.state.projects.find((item) => item.id === project.id)
    assert.equal(undone.restored, 1)
    assert.equal(current.releases.filter((item) => item.origin === 'auto-capture').length, 1)
    assert.equal(current.currentVersion, 'v1.2.3')
    assert.equal(current.productions.length, 0)
  } finally { env.cleanup() }
})

test('publication and asset provenance evidence survives normalization', async () => {
  const eventsRef = { events: [] }
  const env = tempEnv(eventsRef)
  try {
    const project = await env.service.createProject({ name: 'Provenance', type: 'plugin' })
    const updated = await env.service.updateProject(project.id, {
      publications: [{
        id: 'pub-manual', platform: 'npm', title: 'demo@1.0.0', status: 'published',
        url: 'https://www.npmjs.com/package/demo', origin: 'manual', evidence: 'manual evidence',
      }],
      assets: [{
        id: 'ast-manual', label: 'archive', kind: 'file', path: 'C:\\tmp\\demo.tgz',
        origin: 'manual', evidence: 'asset evidence',
      }],
    })
    assert.equal(updated.publications[0].evidence, 'manual evidence')
    assert.equal(updated.assets[0].evidence, 'asset evidence')
  } finally { env.cleanup() }
})

test('gateway passes ToolRunContext so create links the calling conversation', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-gateway-'))
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const events = [{ type: 'session/title', data: { title: 'Gateway session' }, time: Date.now() }]
  const sessionQuery = { async observeSession() { return { events, revision: 1, [Symbol.dispose]() {} } } }
  const service = new WorkbenchService({ store, sessionQuery })
  try {
    const gateway = workbenchToolsForExposure(service, 'gateway')[0]
    const project = await gateway.execute(
      { action: 'create', input: { name: 'Gateway test', type: 'plugin' } },
      { agent: { id: 's-agent-1' } },
    )
    assert.equal(project.conversations[0].sessionId, 's-agent-1')
    assert.equal(project.conversations[0].label, '来源对话')
    assert.equal(project.conversations[0].title, 'Gateway session')
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('version ordering follows semver prerelease precedence', () => {
  assert.ok(compareVersions('v1.0.0', 'v1.0.0-beta') > 0)
  assert.ok(compareVersions('v1.0.0-beta.10', 'v1.0.0-beta.2') > 0)
  assert.ok(compareVersions('v1.0.0-beta.1', 'v1.0.0-alpha.9') > 0)
  assert.equal(compareVersions('v1.0.0+build1', 'v1.0.0+build2'), 0)
  assert.equal(compareVersions('v1.2', 'v1.2.0'), 0)
  assert.equal(compareVersions('v1.0.0-beta.1', 'v1.0.0-beta.1'), 0)
  assert.ok(compareVersions('v1.0.0-alpha.Beta', 'v1.0.0-alpha.beta') < 0)
})

test('background auto-enrich links history but does not auto-review a project with autoUpdate off', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-autoupdate-'))
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const header = { id: 's-related-history', cwd: tmp, createdAt: 1, origin: null }
  const events = [
    { type: 'user/message', seq: 1, time: 1000, data: { content: [{ type: 'text', text: '继续推进圆环病毒Cap疫苗研究，用酵母表达Cap蛋白并验证类病毒粒子。' }] } },
    { type: 'assistant/message', seq: 2, time: 1500, data: { message: { content: [{ type: 'text', text: '已完成圆环病毒Cap疫苗研究阶段总结，下一步验证类病毒粒子。' }] } } },
  ]
  const sessionQuery = {
    async listSessions() { return [{ header, live: false, persisted: true, formatStatus: 'current' }] },
    async observeSession() { return { header, events: [...events], revision: 'rev-1', [Symbol.dispose]() {} } },
  }
  const sessionPersistence = { async list() { return [{ header, revision: 'rev-1', eventCount: events.length }] } }
  const service = new WorkbenchService({ store, sessionQuery, sessionPersistence })
  try {
    const project = await service.createProject({
      name: '圆环病毒 Cap 蛋白类病毒粒子疫苗',
      summary: '用酵母表达圆环病毒 Cap 蛋白，构建类病毒粒子疫苗',
      type: 'research',
      autoUpdate: false,
    })
    await service.scan({ force: false })
    const current = store.state.projects.find((item) => item.id === project.id)
    assert.ok(current.conversations.some((conv) => conv.sessionId === 's-related-history' && conv.label === '自检自动关联'))
    assert.equal(current.statusSummary, '')
    assert.ok(!current.nextActions.some((item) => item.title.includes('验证类病毒粒子')))
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('short distinctive project names auto-link while generic long names stay empty', () => {
  const sessions = {
    's-blf': {
      id: 's-blf',
      title: '牛乳铁蛋白结构预测与对接准备',
      searchTerms: ['乳铁蛋白', '乳铁蛋', '铁蛋白', '乳铁', '铁蛋', 'blf', 'alphafold', 'boltz'],
      userTerms: ['乳铁蛋白', 'bLF', '结构预测'],
    },
    's-week': {
      id: 's-week',
      title: '人工智能生物领域周报生成',
      searchTerms: ['人工智能', '蛋白质', '预测', '周报'],
      userTerms: ['人工智能', '周报'],
    },
    's-books': {
      id: 's-books',
      title: 'AI辅助生物医学研究新书推荐',
      searchTerms: ['人工智能', '蛋白质', '应用', '新书'],
      userTerms: ['人工智能', '新书'],
    },
  }
  const blfMatches = matchSessionsToProject({ name: '乳铁蛋白', summary: '', tags: [], conversations: [] }, sessions, new Set())
  assert.ok(blfMatches.includes('s-blf'))
  assert.ok(!blfMatches.includes('s-week'))
  const genericMatches = matchSessionsToProject({ name: '人工智能在蛋白质预测领域的应用', summary: '', tags: [], conversations: [] }, sessions, new Set())
  assert.deepEqual(genericMatches, [])
})

test('auto-discovery imports files whose names match the project name or tags', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-autofiles-'))
  const scanRoot = path.join(tmp, 'exports')
  mkdirSync(scanRoot, { recursive: true })
  writeFileSync(path.join(scanRoot, '乳铁蛋白表达方案.md'), '# plan')
  writeFileSync(path.join(scanRoot, '乳铁蛋白成本表.csv'), 'a,b\n1,2')
  writeFileSync(path.join(scanRoot, '无关项目文档.md'), '# other')
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const sessionQuery = { async listSessions() { return [] } }
  const service = new WorkbenchService({ store, sessionQuery })
  const previous = process.env.WORKBENCH_SCAN_DIRS
  process.env.WORKBENCH_SCAN_DIRS = scanRoot
  try {
    const project = await service.createProject({ name: '乳铁蛋白', type: 'research' })
    await service.scan({ force: false })
    const outputs = JSON.parse(readFileSync(path.join(tmp, 'outputs.v1.json'), 'utf8'))
    const entry = outputs.projects.find((item) => item.projectId === project.id)
    assert.ok(entry, 'an auto outputs entry should be created')
    const links = entry.stages.flatMap((stage) => stage.links).map((p) => path.basename(p))
    assert.ok(links.includes('乳铁蛋白表达方案.md'))
    assert.ok(links.includes('乳铁蛋白成本表.csv'))
    assert.ok(!links.includes('无关项目文档.md'))
  } finally {
    if (previous === undefined) delete process.env.WORKBENCH_SCAN_DIRS
    else process.env.WORKBENCH_SCAN_DIRS = previous
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('single-word distinctive project names auto-link without n-gram padding', () => {
  const sessions = {
    's-af': {
      id: 's-af',
      title: 'AlphaFold structure prediction',
      searchTerms: ['alphafold', 'structure', 'prediction'],
      userTerms: ['alphafold'],
    },
    's-other': {
      id: 's-other',
      title: 'Unrelated report',
      searchTerms: ['unrelated', 'report'],
      userTerms: ['unrelated'],
    },
  }
  const matches = matchSessionsToProject({ name: 'AlphaFold', summary: '', tags: [], conversations: [] }, sessions, new Set())
  assert.deepEqual(matches, ['s-af'])
})

test('auto-discovery matches mixed names and avoids short ASCII substring false positives', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-autofiles-mixed-'))
  const scanRoot = path.join(tmp, 'exports')
  mkdirSync(scanRoot, { recursive: true })
  for (const name of ['AI_notes.md', 'training_notes.md', '乳铁蛋白_方案.md', 'bLF_model.pdb', '无关项目文档.md']) {
    writeFileSync(path.join(scanRoot, name), 'x')
  }
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const service = new WorkbenchService({ store, sessionQuery: { async listSessions() { return [] } } })
  const previous = process.env.WORKBENCH_SCAN_DIRS
  process.env.WORKBENCH_SCAN_DIRS = scanRoot
  try {
    const ai = await service.createProject({ name: 'AI', type: 'research' })
    const blf = await service.createProject({ name: '乳铁蛋白_bLF', type: 'research' })
    await service.scan({ force: false })
    const outputs = JSON.parse(readFileSync(path.join(tmp, 'outputs.v1.json'), 'utf8'))
    const linksFor = (id) => {
      const entry = outputs.projects.find((item) => item.projectId === id)
      return (entry?.stages || []).flatMap((stage) => stage.links).map((p) => path.basename(p))
    }
    const aiLinks = linksFor(ai.id)
    assert.ok(aiLinks.includes('AI_notes.md'))
    assert.ok(!aiLinks.includes('training_notes.md'))
    const blfLinks = linksFor(blf.id)
    assert.ok(blfLinks.includes('乳铁蛋白_方案.md'))
    assert.ok(blfLinks.includes('bLF_model.pdb'))
    assert.ok(!blfLinks.includes('无关项目文档.md'))
  } finally {
    if (previous === undefined) delete process.env.WORKBENCH_SCAN_DIRS
    else process.env.WORKBENCH_SCAN_DIRS = previous
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('user-designated project folders scan recursively, import related files, and can be removed', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-project-folders-'))
  const root = path.join(tmp, '资料')
  const projectDir = path.join(root, '乳铁蛋白项目')
  const experimentDir = path.join(projectDir, '实验')
  const archiveDir = path.join(projectDir, 'archive')
  const unrelatedDir = path.join(root, '其他资料')
  const nodeModules = path.join(projectDir, 'node_modules')
  for (const dir of [projectDir, experimentDir, archiveDir, unrelatedDir, nodeModules]) mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(root, '乳铁蛋白_方案.md'), '# plan')
  writeFileSync(path.join(root, '乳铁蛋白同源_workflow.py'), 'print("x")\n')
  writeFileSync(path.join(experimentDir, '原始记录.xlsx'), 'x')
  writeFileSync(path.join(archiveDir, '旧版说明.pdf'), 'x')
  writeFileSync(path.join(projectDir, 'bLF_summary.csv'), 'a,b\n1,2')
  writeFileSync(path.join(projectDir, 'AGENTS.md'), 'skip')
  writeFileSync(path.join(projectDir, 'README.md'), 'skip')
  writeFileSync(path.join(projectDir, 'notes.bin'), 'skip')
  writeFileSync(path.join(nodeModules, '乳铁蛋白_ignored.md'), 'skip')
  writeFileSync(path.join(unrelatedDir, '计划.docx'), 'skip')

  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const service = new WorkbenchService({ store, sessionQuery: { async listSessions() { return [] } } })
  try {
    const project = await service.createProject({ name: '乳铁蛋白', tags: ['bLF'], type: 'research' })
    await assert.rejects(() => service.addProjectFolder(project.id, 'relative/path'), /绝对路径/)
    await assert.rejects(() => service.addProjectFolder(project.id, path.join(tmp, 'missing-dir')), /文件夹不存在/)

    const added = await service.addProjectFolder(project.id, root)
    assert.equal(added.added, true)
    assert.equal(added.scan.added, 5)
    assert.equal(added.scan.matched, 5)
    assert.ok(added.project.scanDirs.includes(root))
    assert.equal(added.project.folderScan.added, 5)
    assert.equal(added.project.folderScan.folders[0].error, '')
    assert.ok(service.getAllowedRoots().includes(added.project.scanDirs[0]), 'user folder is openable')

    const duplicate = await service.addProjectFolder(project.id, root)
    assert.equal(duplicate.added, false)

    const outputs = JSON.parse(readFileSync(path.join(tmp, 'outputs.v1.json'), 'utf8'))
    const entry = outputs.projects.find((item) => item.projectId === project.id)
    assert.ok(entry)
    const names = entry.stages.flatMap((stage) => stage.links).map((file) => path.basename(file)).sort()
    assert.deepEqual(names, ['bLF_summary.csv', '乳铁蛋白同源_workflow.py', '乳铁蛋白_方案.md', '原始记录.xlsx', '旧版说明.pdf'].sort())
    assert.ok(entry.scanDirs.includes(root))
    assert.ok(Object.keys(entry.classifications).length >= 5)

    const again = await service.scanProjectFolders(project.id)
    assert.equal(again.added, 0)
    assert.equal(again.matched, 5)
    assert.equal(again.scanned, 9)

    const removed = await service.removeProjectFolder(project.id, root)
    assert.equal(removed.removed, true)
    assert.deepEqual(removed.project.scanDirs, [])
    writeFileSync(path.join(root, '乳铁蛋白_新增.md'), 'new')
    const afterRemove = await service.scanProjectFolders(project.id)
    assert.equal(afterRemove.added, 0)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('project folder scans keep manually curated outputs untouched and surface matches via state', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-project-folders-manual-'))
  const folder = path.join(tmp, 'project-docs')
  mkdirSync(folder, { recursive: true })
  writeFileSync(path.join(folder, '受保护项目_报告.md'), '# report')
  writeFileSync(path.join(folder, '受保护项目_其他.md'), '# other')
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const service = new WorkbenchService({ store, sessionQuery: { async listSessions() { return [] } } })
  try {
    const project = await service.createProject({ name: '受保护项目', type: 'research' })
    const outputsFile = path.join(tmp, 'outputs.v1.json')
    const manual = {
      version: 1,
      projects: [{
        projectId: project.id,
        code: project.code,
        name: project.name,
        match: '受保护项目+报告',
        stages: [{ name: '手工阶段', links: ['C:/manual/keep.md'], keywords: '' }],
      }],
    }
    writeFileSync(outputsFile, JSON.stringify(manual, null, 2))
    const before = readFileSync(outputsFile, 'utf8')
    const added = await service.addProjectFolder(project.id, folder)
    assert.equal(added.added, true)
    assert.equal(added.scan.protected, false)
    assert.equal(added.scan.added, 1)
    assert.equal(readFileSync(outputsFile, 'utf8'), before)
    const current = store.state.projects.find((item) => item.id === project.id)
    assert.equal(current.folderScan.protected, false)
    assert.deepEqual(current.folderFiles.map((item) => path.basename(item.path)), ['受保护项目_报告.md'])
    const removed = await service.removeProjectFolder(project.id, folder)
    assert.equal(removed.removed, true)
    assert.deepEqual(store.state.projects.find((item) => item.id === project.id).folderFiles, [])
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('settings.scanDirs stores normalized folders and feeds automatic file discovery', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-settings-folders-'))
  const scanRoot = path.join(tmp, 'global-exports')
  mkdirSync(scanRoot, { recursive: true })
  writeFileSync(path.join(scanRoot, '设置项目_计划.md'), '# plan')
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const service = new WorkbenchService({ store, sessionQuery: { async listSessions() { return [] } } })
  try {
    await service.updateSettings({ scanDirs: ['relative/path', scanRoot, scanRoot.replace(/\\/g, '/'), ''] })
    assert.equal(store.state.settings.scanDirs.length, 1)
    assert.equal(path.basename(store.state.settings.scanDirs[0]), 'global-exports')
    assert.ok(service.getAllowedRoots().includes(store.state.settings.scanDirs[0]))
    const project = await service.createProject({ name: '设置项目', type: 'research' })
    await service.scan({ force: false })
    const outputs = JSON.parse(readFileSync(path.join(tmp, 'outputs.v1.json'), 'utf8'))
    const entry = outputs.projects.find((item) => item.projectId === project.id)
    assert.ok(entry.stages.flatMap((stage) => stage.links).some((file) => file.endsWith('设置项目_计划.md')))
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('assigning a pending output stores a stage override without rewriting outputs', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-assign-output-'))
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const service = new WorkbenchService({ store, sessionQuery: { async listSessions() { return [] } } })
  try {
    const project = await service.createProject({ name: '归入测试项目', type: 'research' })
    const outputsFile = path.join(tmp, 'outputs.v1.json')
    const manual = {
      version: 1,
      projects: [{
        projectId: project.id,
        code: project.code,
        name: project.name,
        match: '归入测试项目',
        auto: true,
        ignored: [],
        stages: [
          { name: '立项与目标', links: [], keywords: '课题论证' },
          { name: '营养证据', links: [], keywords: '综述' },
        ],
      }],
    }
    writeFileSync(outputsFile, JSON.stringify(manual, null, 2))
    const before = readFileSync(outputsFile, 'utf8')
    await assert.rejects(
      () => service.assignPendingOutput(project.id, { path: 'C:/tmp/测试文件_V2.pdf', title: '测试文件', stage: '不存在的环节' }),
      /环节不存在/,
    )
    const result = await service.assignPendingOutput(project.id, {
      path: 'C:/tmp/测试文件_V2.pdf',
      title: '测试文件',
      stage: '营养证据',
    })
    assert.equal(result.stage, '营养证据')
    assert.equal(result.key, '测试文件')
    assert.equal(readFileSync(outputsFile, 'utf8'), before)
    const fresh = store.state.projects.find((item) => item.id === project.id)
    assert.equal(fresh.outputAssignments['测试文件'].stage, '营养证据')
    assert.equal(fresh.outputAssignments['测试文件'].path, 'C:/tmp/测试文件_V2.pdf')
    assert.ok((fresh.journal || []).some((entry) => entry.summary.includes('归入环节') && entry.summary.includes('营养证据')))
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('removing a pending or staged output records an ignore rule and keeps it out of later folder scans', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-ignore-output-'))
  const docs = path.join(tmp, 'docs')
  mkdirSync(docs, { recursive: true })
  const stagedV1 = path.join(docs, '忽略测试项目_误入_V1.md')
  const stagedV2 = path.join(docs, '忽略测试项目_误入_V2.md')
  const stagedKeep = path.join(docs, '忽略测试项目_保留_V1.md')
  const pendingDrop = path.join(docs, '忽略测试项目_待删_V1.md')
  const pendingKeep = path.join(docs, '忽略测试项目_留存_V1.md')
  for (const file of [stagedV1, stagedV2, stagedKeep, pendingDrop, pendingKeep]) writeFileSync(file, '# doc')
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const service = new WorkbenchService({ store, sessionQuery: { async listSessions() { return [] } } })
  try {
    const project = await service.createProject({ name: '忽略测试项目', type: 'research' })
    const outputsFile = path.join(tmp, 'outputs.v1.json')
    const manual = {
      version: 1,
      projects: [{
        projectId: project.id,
        code: project.code,
        name: project.name,
        match: '忽略测试项目',
        auto: true,
        ignored: [],
        stages: [{ name: '立项', keywords: '', links: [stagedV1, stagedV2, stagedKeep] }],
      }],
    }
    writeFileSync(outputsFile, JSON.stringify(manual, null, 2))
    const before = readFileSync(outputsFile, 'utf8')
    const scan1 = await service.addProjectFolder(project.id, docs)
    assert.equal(scan1.added, true)
    assert.equal(scan1.scan.added, 2)
    let fresh = store.state.projects.find((item) => item.id === project.id)
    assert.deepEqual(
      fresh.folderFiles.map((file) => path.basename(file.path)).sort(),
      ['忽略测试项目_待删_V1.md', '忽略测试项目_留存_V1.md'].sort(),
    )
    await service.assignPendingOutput(project.id, {
      path: pendingDrop,
      title: '忽略测试项目_待删',
      stage: '立项',
    })
    await assert.rejects(() => service.ignoreOutput(project.id, {}), /缺少要移除的文件/)

    const staged = await service.ignoreOutput(project.id, {
      path: stagedV1,
      title: '忽略测试项目_误入',
    })
    assert.deepEqual(staged.keys, ['忽略测试项目_误入'])
    const pending = await service.ignoreOutput(project.id, {
      path: pendingDrop,
      title: '忽略测试项目_待删',
    })
    assert.ok(pending.keys.includes('忽略测试项目_待删'))

    fresh = store.state.projects.find((item) => item.id === project.id)
    assert.ok(fresh.ignoredOutputs['忽略测试项目_误入'])
    assert.ok(fresh.ignoredOutputs['忽略测试项目_待删'])
    assert.equal(fresh.outputAssignments['忽略测试项目_待删'], undefined)
    assert.ok(!fresh.folderFiles.some((file) => path.basename(file.path).includes('待删')))
    assert.ok((fresh.journal || []).some((entry) => entry.summary.includes('移除并忽略产出') && entry.summary.includes('后续搜索不再收入')))
    assert.ok((fresh.history || []).some((entry) => String(entry.summary || '').includes('移除产出并忽略')))
    assert.equal(readFileSync(stagedV1, 'utf8'), '# doc', 'ignoring must not delete the file on disk')
    assert.equal(readFileSync(outputsFile, 'utf8'), before, 'ignoring must not rewrite outputs.v1.json')

    const again = await service.scanProjectFolders(project.id)
    assert.equal(again.added, 0)
    assert.equal(again.matched, 1)
    fresh = store.state.projects.find((item) => item.id === project.id)
    assert.deepEqual(
      fresh.folderFiles.map((file) => path.basename(file.path)),
      ['忽略测试项目_留存_V1.md'],
    )
    assert.equal(readFileSync(outputsFile, 'utf8'), before, 'rescans must not rewrite outputs.v1.json')
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('output stages can be added, renamed and deleted in state without rewriting outputs', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'pw-plus-stage-crud-'))
  const store = new WorkbenchStore({ file: path.join(tmp, 'state.v1.json') })
  const service = new WorkbenchService({ store, sessionQuery: { async listSessions() { return [] } } })
  try {
    const project = await service.createProject({ name: '环节管理测试', type: 'research' })
    const outputsFile = path.join(tmp, 'outputs.v1.json')
    const manual = {
      version: 1,
      projects: [{
        projectId: project.id,
        code: project.code,
        name: project.name,
        match: '环节管理测试',
        auto: true,
        ignored: [],
        stages: [
          { name: '阶段A', links: [], keywords: '' },
          { name: '阶段B', links: [], keywords: '' },
        ],
      }],
    }
    writeFileSync(outputsFile, JSON.stringify(manual, null, 2))
    const before = readFileSync(outputsFile, 'utf8')

    await assert.rejects(() => service.addOutputStage(project.id, { name: '   ' }), /不能为空/)
    await assert.rejects(() => service.addOutputStage(project.id, { name: '待归入' }), /保留名称/)
    const added = await service.addOutputStage(project.id, { name: '新环节' })
    assert.equal(added.restored, false)
    assert.ok(added.stageKey.startsWith('stage-'))
    await assert.rejects(() => service.addOutputStage(project.id, { name: '新环节' }), /环节已存在/)
    let created = store.state.projects.find((item) => item.id === project.id)
    assert.ok(created.outputAddedStages.some((item) => item.name === '新环节'))
    assert.deepEqual(created.outputStageOrder, ['阶段A', '阶段B', added.stageKey], 'new stages append at the end')

    await service.assignPendingOutput(project.id, { path: 'C:/tmp/报告_V1.pdf', title: '报告', stage: '新环节' })
    const renamed = await service.renameOutputStage(project.id, { key: '阶段A', name: '阶段甲' })
    assert.equal(renamed.from, '阶段A')
    await assert.rejects(() => service.renameOutputStage(project.id, { key: '阶段B', name: '阶段甲' }), /环节已存在/)
    await service.renameOutputStage(project.id, { key: added.stageKey, name: '新环节改名' })
    await service.assignPendingOutput(project.id, { path: 'C:/tmp/报告2_V1.pdf', title: '报告2', stage: '阶段甲' })
    await service.renameOutputStage(project.id, { key: '阶段A', name: '阶段甲2' })

    let fresh = store.state.projects.find((item) => item.id === project.id)
    assert.equal(fresh.outputStageRenames['阶段A'], '阶段甲2')
    assert.ok(fresh.outputAddedStages.some((item) => item.id === added.stageKey && item.name === '新环节改名'))
    assert.equal(fresh.outputAssignments['报告'].stage, '新环节改名')
    assert.equal(fresh.outputAssignments['报告2'].stage, '阶段甲2')

    await service.deleteOutputStage(project.id, { key: '阶段B' })
    await service.deleteOutputStage(project.id, { key: added.stageKey })
    fresh = store.state.projects.find((item) => item.id === project.id)
    assert.deepEqual(fresh.outputHiddenStages, ['阶段B'])
    assert.equal(fresh.outputAddedStages.length, 0)
    assert.equal(fresh.outputAssignments['报告'], undefined)
    assert.equal(fresh.outputAssignments['报告2'].stage, '阶段甲2')

    const restored = await service.addOutputStage(project.id, { name: '阶段B' })
    assert.equal(restored.restored, true)
    assert.equal(restored.stageKey, '阶段B')
    await assert.rejects(() => service.reorderOutputStages(project.id, { keys: ['不存在'] }), /缺少可排序的环节/)
    const reordered = await service.reorderOutputStages(project.id, { keys: ['阶段B', '阶段A'] })
    assert.deepEqual(reordered.keys, ['阶段B', '阶段A'])
    fresh = store.state.projects.find((item) => item.id === project.id)
    assert.deepEqual(fresh.outputHiddenStages, [])
    assert.deepEqual(fresh.outputStageOrder, ['阶段B', '阶段A'])
    assert.ok((fresh.journal || []).some((entry) => entry.summary.includes('重命名环节')))
    assert.ok((fresh.journal || []).some((entry) => entry.summary.includes('删除环节')))
    assert.ok((fresh.journal || []).some((entry) => entry.summary.includes('添加环节')))
    assert.equal(readFileSync(outputsFile, 'utf8'), before, 'stage edits must not rewrite outputs.v1.json')
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})
