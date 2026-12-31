import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

test('exporter resolves legacy @family links from workspace ledger when store ledger is absent', () => {
  const tmp = mkdtempSync(path.join(tmpdir(), 'pw-exporter-'))
  try {
    const store = path.join(tmp, '.dsh', 'storages', 'project-workbench')
    const downloads = path.join(tmp, 'Downloads')
    const docs = path.join(tmp, 'docs')
    mkdirSync(store, { recursive: true })
    mkdirSync(downloads, { recursive: true })
    mkdirSync(docs, { recursive: true })
    const doc = path.join(docs, 'demo_report_V1.md')
    writeFileSync(doc, '# demo report\n', 'utf8')
    writeFileSync(path.join(store, 'outputs.v1.json'), JSON.stringify({
      version: 1,
      projects: [{
        projectId: 'p1',
        code: 'PRJ-X',
        name: 'Demo',
        match: '',
        auto: false,
        ignored: [],
        stages: [{ name: '交付', status: '完成', note: '', keywords: '', links: ['@demo_report'], versions: {} }],
      }],
    }), 'utf8')
    writeFileSync(path.join(store, 'state.v1.json'), JSON.stringify({
      projects: [{ id: 'p1', code: 'PRJ-X', name: 'Demo' }],
    }), 'utf8')
    writeFileSync(path.join(tmp, 'AI产出交付台账.json'), JSON.stringify({
      records: [{ output_path: doc, src_paths: [], workspace: '', task: 'demo' }],
    }), 'utf8')
    const python = process.env.WORKBENCH_OUTPUTS_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
    const result = spawnSync(python, ['-B', '-X', 'utf8', path.join(repoRoot, 'lib', 'outputs_hub.py')], {
      cwd: path.join(repoRoot, 'lib'),
      env: {
        ...process.env,
        DSH_HOME: path.join(tmp, '.dsh'),
        WORKBENCH_STORE: store,
        WORKBENCH_DOWNLOADS_DIR: downloads,
        WORKBENCH_LEDGER: '',
      },
      encoding: 'utf8',
    })
    assert.equal(result.status, 0, result.stderr)
    const hub = JSON.parse(result.stdout)
    const stage = hub.projects[0].stages[0]
    assert.equal(stage.items.length, 1)
    const item = stage.items[0]
    assert.equal(item.name, 'demo_report')
    assert.equal(item.files.length, 1)
    assert.equal(item.files[0].path, doc)
    assert.equal(item.files[0].name, 'demo_report_V1.md')
    assert.equal(item.missingLatest, false)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('exporter keeps scientific structure and sequence outputs discovered by the plugin', () => {
  const tmp = mkdtempSync(path.join(tmpdir(), 'pw-exporter-sci-'))
  try {
    const store = path.join(tmp, '.dsh', 'storages', 'project-workbench')
    const downloads = path.join(tmp, 'Downloads')
    const docs = path.join(tmp, 'docs')
    mkdirSync(store, { recursive: true })
    mkdirSync(downloads, { recursive: true })
    mkdirSync(docs, { recursive: true })
    const pdb = path.join(docs, 'demo_model.pdb')
    const fasta = path.join(docs, 'demo_sequence.fasta')
    writeFileSync(pdb, 'ATOM\n')
    writeFileSync(fasta, '>demo\nMK\n')
    writeFileSync(path.join(store, 'outputs.v1.json'), JSON.stringify({
      version: 1,
      projects: [{
        projectId: 'p1', code: 'PRJ-X', name: 'Demo', match: '', auto: false, ignored: [],
        stages: [{ name: '交付', status: '完成', note: '', keywords: '', links: [pdb, fasta], versions: {} }],
      }],
    }), 'utf8')
    writeFileSync(path.join(store, 'state.v1.json'), JSON.stringify({
      projects: [{ id: 'p1', code: 'PRJ-X', name: 'Demo' }],
    }), 'utf8')
    const python = process.env.WORKBENCH_OUTPUTS_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
    const result = spawnSync(python, ['-B', '-X', 'utf8', path.join(repoRoot, 'lib', 'outputs_hub.py')], {
      cwd: path.join(repoRoot, 'lib'),
      env: { ...process.env, DSH_HOME: path.join(tmp, '.dsh'), WORKBENCH_STORE: store, WORKBENCH_DOWNLOADS_DIR: downloads, WORKBENCH_LEDGER: '' },
      encoding: 'utf8',
    })
    assert.equal(result.status, 0, result.stderr)
    const hub = JSON.parse(result.stdout)
    const items = hub.projects[0].stages[0].items
    assert.deepEqual(items.map((item) => item.name).sort(), ['demo_model', 'demo_sequence'])
    assert.equal(items.reduce((sum, item) => sum + item.files.length, 0), 2)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('exporter discovers project folders from state using the configured match rule', () => {
  const tmp = mkdtempSync(path.join(tmpdir(), 'pw-exporter-folders-'))
  try {
    const store = path.join(tmp, '.dsh', 'storages', 'project-workbench')
    const downloads = path.join(tmp, 'Downloads')
    const docs = path.join(tmp, 'project-docs')
    mkdirSync(store, { recursive: true })
    mkdirSync(downloads, { recursive: true })
    mkdirSync(docs, { recursive: true })
    const report = path.join(docs, 'Demo_report.md')
    const tagged = path.join(docs, 'bLF_notes.md')
    const unrelated = path.join(docs, 'unrelated.md')
    for (const [file, body] of [[report, '# report'], [tagged, '# notes'], [unrelated, '# other']]) writeFileSync(file, body, 'utf8')
    writeFileSync(path.join(store, 'outputs.v1.json'), JSON.stringify({
      version: 1,
      projects: [{
        projectId: 'p1', code: 'PRJ-X', name: 'Demo', match: 'Demo', auto: false, ignored: [],
        autoGenerated: true, taxonomySource: 'default', sources: {}, classifications: {}, stages: [],
      }],
    }), 'utf8')
    writeFileSync(path.join(store, 'state.v1.json'), JSON.stringify({
      projects: [{ id: 'p1', code: 'PRJ-X', name: 'Demo', tags: ['bLF'], scanDirs: [docs] }],
    }), 'utf8')
    const python = process.env.WORKBENCH_OUTPUTS_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
    const result = spawnSync(python, ['-B', '-X', 'utf8', path.join(repoRoot, 'lib', 'outputs_hub.py')], {
      cwd: path.join(repoRoot, 'lib'),
      env: { ...process.env, DSH_HOME: path.join(tmp, '.dsh'), WORKBENCH_STORE: store, WORKBENCH_DOWNLOADS_DIR: downloads, WORKBENCH_LEDGER: '' },
      encoding: 'utf8',
    })
    assert.equal(result.status, 0, result.stderr)
    const hub = JSON.parse(result.stdout)
    const pendingNames = hub.projects[0].pending.flatMap((item) => item.files.map((file) => file.name)).sort()
    assert.deepEqual(pendingNames, ['Demo_report.md'])
    assert.ok(!pendingNames.includes('bLF_notes.md'), 'broad project tags must not expand exporter match rules')
    assert.ok(!pendingNames.includes('unrelated.md'))
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('exporter surfaces state folderFiles for manually curated entries without duplicates', () => {
  const tmp = mkdtempSync(path.join(tmpdir(), 'pw-exporter-folderfiles-'))
  try {
    const store = path.join(tmp, '.dsh', 'storages', 'project-workbench')
    const downloads = path.join(tmp, 'Downloads')
    const docs = path.join(tmp, 'project-docs')
    mkdirSync(store, { recursive: true })
    mkdirSync(downloads, { recursive: true })
    mkdirSync(docs, { recursive: true })
    const manual = path.join(docs, 'existing_report_V1.md')
    const discovered = path.join(docs, 'new_finding_V2.md')
    writeFileSync(manual, '# existing')
    writeFileSync(discovered, '# new')
    writeFileSync(path.join(store, 'outputs.v1.json'), JSON.stringify({
      version: 1,
      projects: [{
        projectId: 'p1', code: 'PRJ-X', name: 'Demo', match: 'Demo', auto: true, ignored: [],
        stages: [{ name: '交付', status: '完成', note: '', keywords: '', links: [manual], versions: {} }],
      }],
    }), 'utf8')
    writeFileSync(path.join(store, 'state.v1.json'), JSON.stringify({
      projects: [{
        id: 'p1', code: 'PRJ-X', name: 'Demo', scanDirs: [docs],
        folderFiles: [
          { path: manual, folder: docs },
          { path: discovered, folder: docs },
        ],
      }],
    }), 'utf8')
    const python = process.env.WORKBENCH_OUTPUTS_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
    const result = spawnSync(python, ['-B', '-X', 'utf8', path.join(repoRoot, 'lib', 'outputs_hub.py')], {
      cwd: path.join(repoRoot, 'lib'),
      env: { ...process.env, DSH_HOME: path.join(tmp, '.dsh'), WORKBENCH_STORE: store, WORKBENCH_DOWNLOADS_DIR: downloads, WORKBENCH_LEDGER: '' },
      encoding: 'utf8',
    })
    assert.equal(result.status, 0, result.stderr)
    const hub = JSON.parse(result.stdout)
    const pending = hub.projects[0].pending
    assert.equal(pending.length, 1)
    assert.equal(pending[0].name, 'new_finding')
    assert.equal(pending[0].files[0].name, 'new_finding_V2.md')
    assert.ok(!pending.some((item) => item.files.some((file) => file.path === manual)))
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('exporter auto-files folderFiles into a unique keyword stage and keeps ambiguous ones pending', () => {
  const tmp = mkdtempSync(path.join(tmpdir(), 'pw-exporter-autofile-'))
  try {
    const store = path.join(tmp, '.dsh', 'storages', 'project-workbench')
    const downloads = path.join(tmp, 'Downloads')
    const docs = path.join(tmp, 'project-docs')
    mkdirSync(store, { recursive: true })
    mkdirSync(downloads, { recursive: true })
    mkdirSync(docs, { recursive: true })
    const unique = path.join(docs, 'new_finding_report_V2.md')
    const ambiguous = path.join(docs, 'report_design.md')
    writeFileSync(unique, '# unique')
    writeFileSync(ambiguous, '# ambiguous')
    const outputsPath = path.join(store, 'outputs.v1.json')
    const outputsText = JSON.stringify({
      version: 1,
      projects: [{
        projectId: 'p1', code: 'PRJ-X', name: 'Demo', match: 'Demo', auto: true, ignored: [],
        stages: [
          { name: '交付', status: '', note: '', keywords: 'report', links: [], versions: {} },
          { name: '设计', status: '', note: '', keywords: 'design', links: [], versions: {} },
        ],
      }],
    })
    writeFileSync(outputsPath, outputsText, 'utf8')
    writeFileSync(path.join(store, 'state.v1.json'), JSON.stringify({
      projects: [{ id: 'p1', code: 'PRJ-X', name: 'Demo', folderFiles: [{ path: unique }, { path: ambiguous }] }],
    }), 'utf8')
    const python = process.env.WORKBENCH_OUTPUTS_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
    const result = spawnSync(python, ['-B', '-X', 'utf8', path.join(repoRoot, 'lib', 'outputs_hub.py')], {
      cwd: path.join(repoRoot, 'lib'),
      env: { ...process.env, DSH_HOME: path.join(tmp, '.dsh'), WORKBENCH_STORE: store, WORKBENCH_DOWNLOADS_DIR: downloads, WORKBENCH_LEDGER: '' },
      encoding: 'utf8',
    })
    assert.equal(result.status, 0, result.stderr)
    const hub = JSON.parse(result.stdout)
    const stages = hub.projects[0].stages
    const delivery = stages.find((stage) => stage.name === '交付')
    assert.ok(delivery.items.some((item) => item.name === 'new_finding_report'))
    assert.equal(hub.projects[0].pending.length, 1)
    assert.equal(hub.projects[0].pending[0].name, 'report_design')
    assert.equal(readFileSync(outputsPath, 'utf8'), outputsText, 'exporter must stay read-only')
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('exporter applies user stage assignments to pending and folder-discovered outputs', () => {
  const tmp = mkdtempSync(path.join(tmpdir(), 'pw-exporter-assign-'))
  try {
    const store = path.join(tmp, '.dsh', 'storages', 'project-workbench')
    const downloads = path.join(tmp, 'Downloads')
    const docs = path.join(tmp, 'project-docs')
    mkdirSync(store, { recursive: true })
    mkdirSync(downloads, { recursive: true })
    mkdirSync(docs, { recursive: true })
    const pendingByRule = path.join(docs, 'Demo_报告_设计_V1.md')
    const folderFile = path.join(docs, '混合报告设计_V1.md')
    writeFileSync(pendingByRule, '# pending')
    writeFileSync(folderFile, '# folder')
    const outputsPath = path.join(store, 'outputs.v1.json')
    const outputsText = JSON.stringify({
      version: 1,
      projects: [{
        projectId: 'p1', code: 'PRJ-X', name: 'Demo', match: 'Demo', auto: true, ignored: [],
        stages: [
          { name: '交付', status: '', note: '', keywords: '报告', links: [], versions: {} },
          { name: '设计', status: '', note: '', keywords: '设计', links: [], versions: {} },
        ],
      }],
    })
    writeFileSync(outputsPath, outputsText, 'utf8')
    writeFileSync(path.join(store, 'state.v1.json'), JSON.stringify({
      projects: [{
        id: 'p1', code: 'PRJ-X', name: 'Demo', scanDirs: [docs],
        folderFiles: [{ path: folderFile }],
        outputAssignments: {
          'Demo_报告_设计': { stage: '交付', path: pendingByRule },
          '混合报告设计': { stage: '设计', path: folderFile },
        },
      }],
    }), 'utf8')
    const python = process.env.WORKBENCH_OUTPUTS_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
    const result = spawnSync(python, ['-B', '-X', 'utf8', path.join(repoRoot, 'lib', 'outputs_hub.py')], {
      cwd: path.join(repoRoot, 'lib'),
      env: { ...process.env, DSH_HOME: path.join(tmp, '.dsh'), WORKBENCH_STORE: store, WORKBENCH_DOWNLOADS_DIR: downloads, WORKBENCH_LEDGER: '' },
      encoding: 'utf8',
    })
    assert.equal(result.status, 0, result.stderr)
    const hub = JSON.parse(result.stdout)
    const stages = hub.projects[0].stages
    const delivery = stages.find((stage) => stage.name === '交付')
    const design = stages.find((stage) => stage.name === '设计')
    assert.ok(delivery.items.some((item) => item.name === 'Demo_报告_设计'))
    assert.ok(design.items.some((item) => item.name === '混合报告设计'))
    assert.equal(hub.projects[0].pending.length, 0)
    assert.equal(readFileSync(outputsPath, 'utf8'), outputsText, 'assignments must not rewrite outputs.v1.json')
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('exporter hides ignored outputs from stages, pending and folder discovery without rewriting files', () => {
  const tmp = mkdtempSync(path.join(tmpdir(), 'pw-exporter-ignore-'))
  try {
    const store = path.join(tmp, '.dsh', 'storages', 'project-workbench')
    const downloads = path.join(tmp, 'Downloads')
    const docs = path.join(tmp, 'project-docs')
    mkdirSync(store, { recursive: true })
    mkdirSync(downloads, { recursive: true })
    mkdirSync(docs, { recursive: true })
    const stagedIgnored = path.join(docs, 'ignored_stage_V1.md')
    const stagedKeep = path.join(docs, 'keep_stage_V1.md')
    const pendingIgnored = path.join(docs, 'ignored_pending.md')
    const pendingKeep = path.join(docs, 'keep_pending_V1.md')
    const autoIgnored = path.join(docs, 'auto_ignored_V1.md')
    const autoKeep = path.join(docs, 'auto_keep_V1.md')
    for (const file of [stagedIgnored, stagedKeep, pendingIgnored, pendingKeep, autoIgnored, autoKeep]) {
      writeFileSync(file, '# doc', 'utf8')
    }
    const outputsPath = path.join(store, 'outputs.v1.json')
    const outputsText = JSON.stringify({
      version: 1,
      projects: [
        {
          projectId: 'p1', code: 'PRJ-X', name: 'Demo', match: 'Demo', auto: false, ignored: [],
          stages: [{ name: '交付', status: '', note: '', keywords: '', links: [stagedIgnored, stagedKeep], versions: {} }],
        },
        {
          projectId: 'p2', code: 'PRJ-Y', name: 'AutoDemo', match: 'AutoDemo', auto: true, ignored: [], autoGenerated: true,
          sources: {
            [autoIgnored]: { path: autoIgnored, sessionTitle: '', context: '' },
            [autoKeep]: { path: autoKeep, sessionTitle: '', context: '' },
          },
          stages: [{ name: '交付', status: '', note: '', keywords: '', links: [autoIgnored, autoKeep], versions: {} }],
        },
      ],
    })
    writeFileSync(outputsPath, outputsText, 'utf8')
    writeFileSync(path.join(store, 'state.v1.json'), JSON.stringify({
      projects: [
        {
          id: 'p1', code: 'PRJ-X', name: 'Demo', scanDirs: [docs],
          folderFiles: [{ path: pendingIgnored }, { path: pendingKeep }],
          ignoredOutputs: {
            ignored_stage: { title: 'ignored_stage', familyKey: 'ignored_stage', path: stagedIgnored },
            ignored_pending: { title: 'ignored_pending', familyKey: 'ignored_pending', path: pendingIgnored },
          },
        },
        {
          id: 'p2', code: 'PRJ-Y', name: 'AutoDemo',
          ignoredOutputs: {
            auto_ignored: { title: 'auto_ignored', familyKey: 'auto_ignored', path: autoIgnored },
          },
        },
      ],
    }), 'utf8')
    const python = process.env.WORKBENCH_OUTPUTS_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
    const result = spawnSync(python, ['-B', '-X', 'utf8', path.join(repoRoot, 'lib', 'outputs_hub.py')], {
      cwd: path.join(repoRoot, 'lib'),
      env: { ...process.env, DSH_HOME: path.join(tmp, '.dsh'), WORKBENCH_STORE: store, WORKBENCH_DOWNLOADS_DIR: downloads, WORKBENCH_LEDGER: '' },
      encoding: 'utf8',
    })
    assert.equal(result.status, 0, result.stderr)
    const hub = JSON.parse(result.stdout)
    const manual = hub.projects.find((project) => project.projectId === 'p1')
    const stageNames = manual.stages.flatMap((stage) => stage.items.map((item) => item.name)).sort()
    assert.deepEqual(stageNames, ['keep_stage'])
    const pendingNames = manual.pending.flatMap((item) => item.files.map((file) => file.name)).sort()
    assert.deepEqual(pendingNames, ['keep_pending_V1.md'])
    const auto = hub.projects.find((project) => project.projectId === 'p2')
    const autoStageNames = auto.stages.flatMap((stage) => stage.items.map((item) => item.name)).sort()
    assert.deepEqual(autoStageNames, ['auto_keep'])
    assert.equal(auto.pending.length, 0)
    assert.equal(readFileSync(outputsPath, 'utf8'), outputsText, 'ignored filtering must stay in memory')
    assert.equal(readFileSync(stagedIgnored, 'utf8'), '# doc', 'ignored files stay on disk')
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('exporter moves already-filed items to their reassigned stage without rewriting outputs', () => {
  const tmp = mkdtempSync(path.join(tmpdir(), 'pw-exporter-reassign-'))
  try {
    const store = path.join(tmp, '.dsh', 'storages', 'project-workbench')
    const downloads = path.join(tmp, 'Downloads')
    const docs = path.join(tmp, 'project-docs')
    mkdirSync(store, { recursive: true })
    mkdirSync(downloads, { recursive: true })
    mkdirSync(docs, { recursive: true })
    const reportV1 = path.join(docs, 'report_a_V1.md')
    const reportV2 = path.join(docs, 'report_a_V2.md')
    const keep = path.join(docs, 'keep_b_V1.md')
    const unclassified = path.join(docs, 'misc_c_V1.md')
    for (const file of [reportV1, reportV2, keep, unclassified]) writeFileSync(file, '# doc', 'utf8')
    const outputsPath = path.join(store, 'outputs.v1.json')
    const outputsText = JSON.stringify({
      version: 1,
      projects: [{
        projectId: 'p1', code: 'PRJ-X', name: 'Demo', match: 'Demo', auto: false, ignored: [],
        stages: [
          { name: '交付', status: '', note: '', keywords: '', links: [reportV1, reportV2, keep], versions: {} },
          { name: '设计', status: '', note: '', keywords: '', links: [], versions: {} },
          { name: '待归类', status: '', note: '', keywords: '', links: [unclassified], versions: {} },
        ],
      }],
    })
    writeFileSync(outputsPath, outputsText, 'utf8')
    writeFileSync(path.join(store, 'state.v1.json'), JSON.stringify({
      projects: [{
        id: 'p1', code: 'PRJ-X', name: 'Demo',
        outputAssignments: {
          report_a: { stage: '设计', title: 'report_a', path: reportV1 },
          misc_c: { stage: '交付', title: 'misc_c', path: unclassified },
        },
      }],
    }), 'utf8')
    const python = process.env.WORKBENCH_OUTPUTS_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
    const result = spawnSync(python, ['-B', '-X', 'utf8', path.join(repoRoot, 'lib', 'outputs_hub.py')], {
      cwd: path.join(repoRoot, 'lib'),
      env: { ...process.env, DSH_HOME: path.join(tmp, '.dsh'), WORKBENCH_STORE: store, WORKBENCH_DOWNLOADS_DIR: downloads, WORKBENCH_LEDGER: '' },
      encoding: 'utf8',
    })
    assert.equal(result.status, 0, result.stderr)
    const hub = JSON.parse(result.stdout)
    const stages = hub.projects[0].stages
    const delivery = stages.find((stage) => stage.name === '交付')
    const design = stages.find((stage) => stage.name === '设计')
    const unclassifiedStage = stages.find((stage) => stage.name === '待归类')
    assert.deepEqual(delivery.items.map((item) => item.name).sort(), ['keep_b', 'misc_c'])
    assert.deepEqual(design.items.map((item) => item.name), ['report_a'])
    assert.equal(design.items[0].files.length, 2)
    assert.equal(unclassifiedStage.items.length, 0)
    assert.equal(hub.projects[0].pending.length, 0)
    assert.equal(readFileSync(outputsPath, 'utf8'), outputsText, 'reassignment must not rewrite outputs.v1.json')
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('exporter applies stage renames, additions and deletions from state without rewriting outputs', () => {
  const tmp = mkdtempSync(path.join(tmpdir(), 'pw-exporter-stage-layout-'))
  try {
    const store = path.join(tmp, '.dsh', 'storages', 'project-workbench')
    const downloads = path.join(tmp, 'Downloads')
    const docs = path.join(tmp, 'project-docs')
    mkdirSync(store, { recursive: true })
    mkdirSync(downloads, { recursive: true })
    mkdirSync(docs, { recursive: true })
    const reportA = path.join(docs, 'report_a_V1.md')
    const reportB = path.join(docs, 'report_b_V1.md')
    const reportC = path.join(docs, 'report_c_V1.md')
    for (const file of [reportA, reportB, reportC]) writeFileSync(file, '# doc', 'utf8')
    const outputsPath = path.join(store, 'outputs.v1.json')
    const outputsText = JSON.stringify({
      version: 1,
      projects: [{
        projectId: 'p1', code: 'PRJ-X', name: 'Demo', match: 'Demo', auto: false, ignored: [],
        stages: [
          { name: '原阶段A', status: '', note: '', keywords: '', links: [reportA], versions: {} },
          { name: '原阶段B', status: '', note: '', keywords: '', links: [reportB], versions: {} },
          { name: '保留阶段', status: '', note: '', keywords: '', links: [reportC], versions: {} },
        ],
      }],
    })
    writeFileSync(outputsPath, outputsText, 'utf8')
    writeFileSync(path.join(store, 'state.v1.json'), JSON.stringify({
      projects: [{
        id: 'p1', code: 'PRJ-X', name: 'Demo',
        outputStageRenames: { 原阶段A: '改后阶段A' },
        outputHiddenStages: ['原阶段B'],
        outputAddedStages: [{ id: 'stage-new', name: '新阶段' }],
        outputStageOrder: ['stage-new', '原阶段A', '保留阶段'],
        outputAssignments: {
          report_a: { stage: '新阶段', title: 'report_a', path: reportA },
        },
      }],
    }), 'utf8')
    const python = process.env.WORKBENCH_OUTPUTS_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
    const result = spawnSync(python, ['-B', '-X', 'utf8', path.join(repoRoot, 'lib', 'outputs_hub.py')], {
      cwd: path.join(repoRoot, 'lib'),
      env: { ...process.env, DSH_HOME: path.join(tmp, '.dsh'), WORKBENCH_STORE: store, WORKBENCH_DOWNLOADS_DIR: downloads, WORKBENCH_LEDGER: '' },
      encoding: 'utf8',
    })
    assert.equal(result.status, 0, result.stderr)
    const hub = JSON.parse(result.stdout)
    const stages = hub.projects[0].stages
    assert.deepEqual(stages.map((stage) => stage.name), ['新阶段', '改后阶段A', '保留阶段'])
    assert.equal(stages[0].key, 'stage-new')
    assert.equal(stages[1].key, '原阶段A')
    assert.equal(stages[1].items.length, 0)
    assert.deepEqual(stages[2].items.map((item) => item.name), ['report_c'])
    assert.deepEqual(stages[0].items.map((item) => item.name), ['report_a'])
    assert.deepEqual(hub.projects[0].pending.map((item) => item.name), ['report_b'])
    assert.equal(readFileSync(outputsPath, 'utf8'), outputsText, 'stage layout overrides must stay in memory')
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})
