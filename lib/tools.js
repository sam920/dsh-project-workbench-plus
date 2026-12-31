export function toJsonSchema(parameters) {
  if (parameters && parameters.type === 'object' && parameters.properties) return parameters
  const properties = {}
  const required = []
  for (const [key, spec] of Object.entries(parameters || {})) {
    if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
      properties[key] = spec
      continue
    }
    const { required: isRequired, ...rest } = spec
    properties[key] = rest
    if (isRequired === true) required.push(key)
  }
  const schema = { type: 'object', properties }
  if (required.length) schema.required = required
  return schema
}

function tool(name, description, parameters, execute) {
  return {
    name,
    description,
    parameters: toJsonSchema(parameters),
    output: {
      schema: { type: 'object' },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
    },
    execute,
  }
}

const str = (required, description) => ({ type: 'string', ...(required ? { required: true } : {}), description })
const bool = (description) => ({ type: 'boolean', description })
const strArray = (description) => ({ type: 'array', items: { type: 'string' }, description })

function parsePatchJson(value) {
  if (value === undefined || value === null || value === '') return {}
  let parsed = value
  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value)
    } catch (error) {
      throw new Error(`patchJson 无法解析：${error.message}`)
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('patchJson 必须是 JSON 对象')
  return parsed
}

function summarizeProject(project) {
  return {
    projectId: project.id,
    code: project.code,
    name: project.name,
    type: project.type,
    status: project.status,
    stage: project.stage,
    currentVersion: project.currentVersion,
    summary: project.summary,
    statusSummary: project.statusSummary,
    autoUpdate: project.autoUpdate,
    scanDirs: Array.isArray(project.scanDirs) ? project.scanDirs.length : 0,
    conversations: project.conversations?.length || 0,
    releases: project.releases?.length || 0,
    productions: project.productions?.length || 0,
    publications: project.publications?.length || 0,
    archivedAt: project.archivedAt || null,
    updatedAt: project.updatedAt,
  }
}

export function makeWorkbenchTools(service) {
  const list = tool(
    'project_workbench_list',
    '列出项目工作台中的项目档案（默认不含已归档；可传 status=archived 查看归档项目，或 all 查看全部）。对话中需要了解用户有哪些开发项目、版本和发布状态时使用。',
    {
      status: str(false, "'active' | 'paused' | 'archived' | 'all'，默认 'active'。"),
    },
    async (args = {}) => {
      const state = await service.getPublicState()
      const status = String(args.status || 'active')
      const projects = status === 'all' ? state.projects : state.projects.filter((project) => project.status === status)
      return {
        total: projects.length,
        stats: state.stats,
        projects: projects.map(summarizeProject),
      }
    },
  )

  const get = tool(
    'project_workbench_get',
    '读取一个项目工作台的完整项目档案：开发初衷、场景、痛点、规划、对话分支、开发阶段、版本、内容发布、内容作品、难点与近况。',
    { projectId: str(true, '项目 id（project_workbench_list 返回的 projectId）。') },
    async (args = {}) => {
      const state = await service.getPublicState()
      const project = state.projects.find((item) => item.id === args.projectId || item.code === args.projectId)
      if (!project) throw new Error('项目不存在；请先用 project_workbench_list 查看项目 id。')
      const hub = state.hub && Array.isArray(state.hub.projects)
        ? state.hub.projects.find((item) => item && (
          (item.projectId && String(item.projectId) === project.id)
          || (item.code && project.code && String(item.code).toUpperCase() === String(project.code).toUpperCase())
          || (!item.projectId && !item.code && item.name === project.name)
        )) || null
        : null
      return { ...project, outputs: hub }
    },
  )

  const create = tool(
    'project_workbench_create',
    '在项目工作台手动创建一个项目档案。适用于用户在对话中明确要求登记新的可发布项目。由 Agent 调用时会自动关联当前对话，并立即只读扫描其中的内容作品、版本发布与交付物线索。',
    {
      name: str(true, '项目名称。'),
      type: str(false, '类型：code / plugin / skill / app / workflow / video / article / design / research / other。'),
      summary: str(false, '一句话说明项目是什么。'),
      stage: str(false, '开发阶段：p-1 / p0 / p1 / p2 / released / maintenance，默认 p0。'),
      autoUpdate: bool('是否在用户确认整理时自动更新近况，默认 true。'),
    },
    async (args = {}, exec = null) => service.createProject({
      name: args.name,
      type: args.type,
      summary: args.summary,
      stage: args.stage,
      autoUpdate: args.autoUpdate !== false,
      sessionId: exec?.agent?.id,
    }),
  )

  const update = tool(
    'project_workbench_update',
    '更新一个已登记项目档案。可改名称、开发阶段、近况、开发意图、规划设计等；复杂字段（版本列表、对话分支、内容作品、发布记录）可传 patchJson 覆盖。仅在用户明确要求修改时调用。',
    {
      projectId: str(true, '项目 id 或项目编号。'),
      name: str(false, '新的项目名称。'),
      summary: str(false, '新的项目定义。'),
      statusSummary: str(false, '新的项目近况。'),
      type: str(false, '新类型 id。'),
      status: str(false, 'active / paused / archived。传 archived 会把项目移入「归档项目」类目，完整保留档案。'),
      stage: str(false, 'p-1 / p0 / p1 / p2 / released / maintenance。'),
      currentVersion: str(false, '当前版本，如 v0.2.0。'),
      publishingStage: str(false, 'not_started / text_editing / github_updated / grokbot_workflow / ready_to_publish / published / retrospective。'),
      autoUpdate: bool('是否开启自动内容更新。'),
      intentOrigin: str(false, '开发初衷。'),
      targetAudience: str(false, '目标用户 / 读者。'),
      successCriteria: str(false, '成功标准。'),
      useCases: strArray('使用场景列表。'),
      painPoints: strArray('解决的痛点列表。'),
      design: str(false, '规划与设计说明。'),
      scope: str(false, '规划范围。'),
      outOfScope: str(false, '明确不做 / 范围外。'),
      patchJson: str(false, '可选高级补丁：JSON 对象（或 JSON 对象字符串），可包含 releases、productions、publications、conversations、assets、challenges、nextActions、plan.milestones 等字段；与上面的字段合并，JSON 字段优先。'),
    },
    async (args = {}) => {
      const state = await service.getPublicState()
      const target = state.projects.find((item) => item.id === args.projectId || item.code === args.projectId)
      if (!target) throw new Error('项目不存在；请先用 project_workbench_list 查看项目 id。')
      const extra = parsePatchJson(args.patchJson)
      const patch = { ...extra }
      for (const key of ['name', 'summary', 'statusSummary', 'type', 'status', 'stage', 'currentVersion', 'publishingStage', 'autoUpdate']) {
        if (args[key] !== undefined) patch[key] = args[key]
      }
      if (args.intentOrigin !== undefined || args.targetAudience !== undefined || args.successCriteria !== undefined || args.useCases !== undefined || args.painPoints !== undefined) {
        patch.intent = { ...(extra.intent || {}) }
        if (args.intentOrigin !== undefined) patch.intent.origin = args.intentOrigin
        if (args.targetAudience !== undefined) patch.intent.targetAudience = args.targetAudience
        if (args.successCriteria !== undefined) patch.intent.successCriteria = args.successCriteria
        if (args.useCases !== undefined) patch.intent.useCases = args.useCases
        if (args.painPoints !== undefined) patch.intent.painPoints = args.painPoints
      }
      if (args.design !== undefined || args.scope !== undefined || args.outOfScope !== undefined) {
        patch.plan = { ...(extra.plan || {}) }
        if (args.design !== undefined) patch.plan.design = args.design
        if (args.scope !== undefined) patch.plan.scope = args.scope
        if (args.outOfScope !== undefined) patch.plan.outOfScope = args.outOfScope
      }
      return service.updateProject(target.id, patch)
    },
  )

  const scan = tool(
    'project_workbench_scan',
    '自检 DSH 中的对话历史，识别可能在构建可发布内容的项目候选。只生成候选，不自动登记；登记动作交给用户在弹出对话框里确认。可传 wait=true 等待扫描完成并返回候选摘要。',
    { wait: bool('是否等待扫描完成，默认 false。') },
    async (args = {}) => {
      const started = service.scan({ force: false })
      if (args.wait !== true) {
        return { started: true, message: '对话自检已在后台启动；项目工作台会弹出候选确认对话框。' }
      }
      await started
      const state = await service.getPublicState()
      return {
        scanned: state.sessions.length,
        pendingCandidates: state.candidates.length,
        candidates: state.candidates.slice(0, 12).map((candidate) => ({
          id: candidate.id,
          name: candidate.name,
          kind: candidate.kind,
          confidence: candidate.confidence,
          reasons: candidate.reasons,
          sessions: candidate.sessions.length,
          summary: candidate.summary,
        })),
      }
    },
  )

  const registerCandidate = tool(
    'project_workbench_register_candidate',
    '把一个自检候选登记为项目，并选择是否开启自动内容更新。只能在用户明确确认同意登记该候选后调用；普通自检不要调用本工具，应让用户在弹窗中自己点击。',
    {
      candidateId: str(true, '候选 id（project_workbench_scan 返回）。'),
      autoUpdate: bool('是否开启自动内容更新，默认 true。'),
      name: str(false, '可选：登记时覆盖候选名称。'),
    },
    async (args = {}) => service.registerCandidate(String(args.candidateId || ''), {
      autoUpdate: args.autoUpdate !== false,
      name: args.name,
    }),
  )

  const runReview = tool(
    'project_workbench_run_review',
    '整理项目近况：读取开启自动更新的项目所关联对话中新增的内容，自动更新近况、下一步、难点，归档 DSH 对话中新产生的博文 / 视频 / 动画等作品，并登记检测到的新版本。只在用户明确要求「现在整理 / 整理项目近况」时调用；定时弹窗必须先得到用户确认。可只传 projectIds 整理指定项目。',
    {
      projectIds: strArray('可选：只整理这些项目 id；不传则整理所有开启自动更新的进行中项目。'),
      useModel: bool('是否允许使用当前 DSH 默认模型做摘要；默认 true，失败自动回退本地摘录。'),
      classifyWithModel: bool('可选：本轮是否用当前默认模型复核自动产出里的「待归类」文件；不传则按设置 settings.classifyOutputsWithModel（并在 useModel=false 时跳过）。true/false 可单次覆盖设置；true 可在 useModel=false 时只做分类复核。'),
    },
    async (args = {}) => service.runReview({
      trigger: 'manual',
      projectIds: Array.isArray(args.projectIds) && args.projectIds.length ? args.projectIds : null,
      useModel: args.useModel !== false,
      classifyWithModel: typeof args.classifyWithModel === 'boolean' ? args.classifyWithModel : undefined,
    }),
  )

  const setOutputTaxonomy = tool(
    'project_workbench_set_output_taxonomy',
    '为一个项目设置「环节产出」的阶段分类（taxonomy）：阶段名、说明、关键词、示例。自动生成的阶段产出会立即按新分类重新归类，置信不足的文件进入「待归类」并给出候选；手工整理的阶段产出不会被自动改写。用于按项目自己的研发环节 / 工作流定制分类；不要照搬其他项目的阶段名。',
    {
      projectId: str(true, '项目 id 或项目编号。'),
      taxonomy: {
        type: 'array',
        required: true,
        items: { type: 'object' },
        description: '阶段数组：[{name(必填), description?, keywords?(空格分隔), examples?(字符串数组)}]。建议 2–8 个、互斥；描述这些阶段由什么工作/活动产生，不要把文件格式或初稿/终稿当作阶段。',
      },
    },
    async (args = {}) => {
      const state = await service.getPublicState()
      const target = state.projects.find((item) => item.id === args.projectId || item.code === args.projectId)
      if (!target) throw new Error('项目不存在；请先用 project_workbench_list 查看项目 id。')
      return service.setOutputTaxonomy(target.id, args.taxonomy)
    },
  )

  const refreshLinks = tool(
    'project_workbench_refresh_links',
    '根据项目当前的摘要、标签、意图/规划和手动关联的种子对话，重新计算“自检自动关联”的对话：只替换 label=自检自动关联 的条目，保留项目专属对话与手动关联；项目既没有画像也没有种子对话时不会猜测，原样返回。新增的自动对话将在下一次整理时导入近况与产出。',
    { projectId: str(true, '项目 id 或项目编号。') },
    async (args = {}) => {
      const state = await service.getPublicState()
      const target = state.projects.find((item) => item.id === args.projectId || item.code === args.projectId)
      if (!target) throw new Error('项目不存在；请先用 project_workbench_list 查看项目 id。')
      return service.refreshAutoLinks(target.id)
    },
  )

  const addFolder = tool(
    'project_workbench_add_folder',
    '为指定项目添加一个本地搜索文件夹（绝对路径），立即递归扫描其中与项目相关的文件并归入环节产出。按项目名称/标签匹配文件名或子目录；与项目同名的文件夹内支持文件全部纳入；跳过依赖、缓存与版本库目录。',
    { projectId: str(true, '项目 id 或项目编号。'), path: str(true, '本地文件夹绝对路径。') },
    async (args = {}) => {
      const state = await service.getPublicState()
      const target = state.projects.find((item) => item.id === args.projectId || item.code === args.projectId)
      if (!target) throw new Error('项目不存在；请先用 project_workbench_list 查看项目 id。')
      return service.addProjectFolder(target.id, args.path)
    },
  )

  const removeFolder = tool(
    'project_workbench_remove_folder',
    '从项目的搜索文件夹列表中移除一个文件夹（不删除已归档的文件链接）。',
    { projectId: str(true, '项目 id 或项目编号。'), path: str(true, '要移除的文件夹路径。') },
    async (args = {}) => {
      const state = await service.getPublicState()
      const target = state.projects.find((item) => item.id === args.projectId || item.code === args.projectId)
      if (!target) throw new Error('项目不存在；请先用 project_workbench_list 查看项目 id。')
      return service.removeProjectFolder(target.id, args.path)
    },
  )

  const scanFolders = tool(
    'project_workbench_scan_folders',
    '立即扫描指定项目已添加的搜索文件夹，将匹配项目名称/标签的文件归入环节产出；返回检查数、匹配数、新增数与每个文件夹的状态。手工维护的环节产出配置不会被改写。',
    { projectId: str(true, '项目 id 或项目编号。') },
    async (args = {}) => {
      const state = await service.getPublicState()
      const target = state.projects.find((item) => item.id === args.projectId || item.code === args.projectId)
      if (!target) throw new Error('项目不存在；请先用 project_workbench_list 查看项目 id。')
      return service.scanProjectFolders(target.id)
    },
  )

  const assignOutput = tool(
    'project_workbench_assign_output',
    '把「待归入」里的文件手动归入指定环节（传入文件路径或标题与目标环节名）。只保存到工作台状态，不改写手工 outputs.v1.json；导出时该文件会显示在所选环节。',
    {
      projectId: str(true, '项目 id 或项目编号。'),
      stage: str(true, '目标环节名称（必须是现有环节）。'),
      path: str(false, '待归入文件的本地路径。'),
      title: str(false, '待归入条目标题（无路径时使用）。'),
    },
    async (args = {}) => {
      const state = await service.getPublicState()
      const target = state.projects.find((item) => item.id === args.projectId || item.code === args.projectId)
      if (!target) throw new Error('项目不存在；请先用 project_workbench_list 查看项目 id。')
      return service.assignPendingOutput(target.id, { stage: args.stage, path: args.path, title: args.title })
    },
  )

  const ignoreOutput = tool(
    'project_workbench_ignore_output',
    '从「待归入」或「已归入」中移除一个产出，并记为忽略：后续文件夹扫描、自动发现和导出都不再收入它。只保存到工作台状态，不改写手工 outputs.v1.json，也不会删除磁盘上的原文件。',
    {
      projectId: str(true, '项目 id 或项目编号。'),
      path: str(false, '要移除的文件本地路径。'),
      title: str(false, '要移除的条目标题（无路径时使用）。'),
    },
    async (args = {}) => {
      const state = await service.getPublicState()
      const target = state.projects.find((item) => item.id === args.projectId || item.code === args.projectId)
      if (!target) throw new Error('项目不存在；请先用 project_workbench_list 查看项目 id。')
      return service.ignoreOutput(target.id, { path: args.path, title: args.title })
    },
  )

  const addOutputStage = tool(
    'project_workbench_add_output_stage',
    '给项目新增一个空的产出环节（只保存到工作台状态，不改写手工 outputs.v1.json；环节产出与项目脑图同步显示）。',
    {
      projectId: str(true, '项目 id 或项目编号。'),
      name: str(true, '新环节名称。'),
    },
    async (args = {}) => {
      const state = await service.getPublicState()
      const target = state.projects.find((item) => item.id === args.projectId || item.code === args.projectId)
      if (!target) throw new Error('项目不存在；请先用 project_workbench_list 查看项目 id。')
      return service.addOutputStage(target.id, { name: args.name })
    },
  )

  const renameOutputStage = tool(
    'project_workbench_rename_output_stage',
    '重命名项目的一个产出环节（只保存到工作台状态；环节产出与项目脑图同步更新，不改写手工 outputs.v1.json）。',
    {
      projectId: str(true, '项目 id 或项目编号。'),
      key: str(true, '环节 key（环节列表返回的 key，或当前环节名称）。'),
      name: str(true, '新的环节名称。'),
    },
    async (args = {}) => {
      const state = await service.getPublicState()
      const target = state.projects.find((item) => item.id === args.projectId || item.code === args.projectId)
      if (!target) throw new Error('项目不存在；请先用 project_workbench_list 查看项目 id。')
      return service.renameOutputStage(target.id, { key: args.key, name: args.name })
    },
  )

  const deleteOutputStage = tool(
    'project_workbench_delete_output_stage',
    '删除项目的一个产出环节（只保存到工作台状态；被删环节中的产出会移到「待归入」便于重新归入，不删除文件、不改写手工 outputs.v1.json）。',
    {
      projectId: str(true, '项目 id 或项目编号。'),
      key: str(true, '环节 key（环节列表返回的 key，或当前环节名称）。'),
    },
    async (args = {}) => {
      const state = await service.getPublicState()
      const target = state.projects.find((item) => item.id === args.projectId || item.code === args.projectId)
      if (!target) throw new Error('项目不存在；请先用 project_workbench_list 查看项目 id。')
      return service.deleteOutputStage(target.id, { key: args.key })
    },
  )

  const reorderOutputStages = tool(
    'project_workbench_reorder_output_stages',
    '按给定顺序重新排列项目的产出环节（只保存到工作台状态；环节产出与项目脑图同步更新）。',
    {
      projectId: str(true, '项目 id 或项目编号。'),
      keys: strArray('按目标顺序排列的环节 key 列表（环节列表返回的 key）。'),
    },
    async (args = {}) => {
      const state = await service.getPublicState()
      const target = state.projects.find((item) => item.id === args.projectId || item.code === args.projectId)
      if (!target) throw new Error('项目不存在；请先用 project_workbench_list 查看项目 id。')
      return service.reorderOutputStages(target.id, { keys: Array.isArray(args.keys) ? args.keys : [] })
    },
  )

  const discoverProductions = tool(
    'project_workbench_discover_productions',
    '扫描某项目已关联的 DSH 对话：自动识别内容作品（博文、视频、动画、幻灯片、卡片），以及版本发布和工程交付物线索（npm 包、GitHub Release、本地发布包），分别归档到内容作品、版本、发布记录与资料素材。只读取用户可见的对话文字，不访问 Grok Bot 或其他外部工具。',
    { projectId: str(true, '项目 id 或项目编号。') },
    async (args = {}) => {
      const state = await service.getPublicState()
      const target = state.projects.find((item) => item.id === args.projectId || item.code === args.projectId)
      if (!target) throw new Error('项目不存在；请先用 project_workbench_list 查看项目 id。')
      const result = await service.autoDiscoverProject(target.id, { full: true })
      return { projectId: target.id, ...result }
    },
  )

  const rebuildProductions = tool(
    'project_workbench_rebuild_auto_productions',
    '维护操作：移除之前由旧自动识别规则归档的内容作品（只删除 origin=auto，保留手动登记与手动版本），再用当前规则重新扫描关联的 DSH 对话。用于识别规则升级后的数据修复。',
    { projectIds: strArray('可选：只重建这些项目 id；不传则处理所有项目。') },
    async (args = {}) => service.rebuildAutoProductions({ projectIds: Array.isArray(args.projectIds) ? args.projectIds : null }),
  )

  return [list, get, create, update, scan, registerCandidate, runReview, setOutputTaxonomy, refreshLinks, addFolder, removeFolder, scanFolders, assignOutput, ignoreOutput, addOutputStage, renameOutputStage, deleteOutputStage, reorderOutputStages, discoverProductions, rebuildProductions]
}

/**
 * Context-frugal agent entry point. The workbench UI, timers and HTTP API keep
 * working on their own; this gateway only exposes the operations that are
 * useful from a conversation. Its action/input contract lives in the rare
 * `project-workbench` skill, so the always-present tool schema stays tiny.
 */
export function makeWorkbenchGatewayTool(service) {
  const definitions = makeWorkbenchTools(service)
  const byAction = new Map(definitions.map((definition) => [
    definition.name.replace(/^project_workbench_/, ''),
    definition,
  ]))
  const actions = [...byAction.keys()]
  return tool(
    'project_workbench',
    '项目工作台主入口（action + input）。自检、定时弹窗由插件主干自动运行，不需要调用本工具。需要由对话查询/创建/更新项目档案、登记候选、整理近况或维护内容作品时调用：'
      + 'list{status?=active|paused|archived|all}；get{projectId}（返回档案 + outputs 环节产出）；'
      + 'create{name, type?, summary?, stage?, autoUpdate?}；'
      + 'update{projectId, name?, summary?, statusSummary?, type?, status?, stage?, currentVersion?, publishingStage?, autoUpdate?, intentOrigin?, targetAudience?, successCriteria?, useCases?, painPoints?, design?, scope?, outOfScope?, patchJson?}；'
      + 'scan{wait?}；register_candidate{candidateId, autoUpdate?, name?}（须用户明确同意登记）；'
      + 'set_output_taxonomy{projectId, taxonomy[]}（按项目自己的工作流设置阶段分类并重新归类自动产出）；'
      + 'refresh_links{projectId}（按当前画像与手动种子对话重算自动关联，仅替换自动条目）；'
      + 'add_folder{projectId, path}（添加项目搜索文件夹并立即扫描）；remove_folder{projectId, path}；scan_folders{projectId}（递归扫描项目搜索文件夹并归入环节产出）；'
      + 'assign_output{projectId, stage, path?, title?}（将待归入文件归入指定环节，只保存到工作台状态）；'
      + 'ignore_output{projectId, path?, title?}（从待归入或已归入中移除并忽略，后续搜索不再收入，不改写 outputs.v1.json 也不删除磁盘文件）；'
      + 'add_output_stage{projectId, name}；rename_output_stage{projectId, key, name}；delete_output_stage{projectId, key}（环节新增/重命名/删除，只改工作台状态，环节产出与脑图联动；被删环节的产出移到待归入）；'
      + 'reorder_output_stages{projectId, keys[]}（按给定环节 key 顺序重排，环节产出与脑图联动）；'
      + 'run_review{projectIds?, useModel?, classifyWithModel?}（须用户明确要求整理；classifyWithModel 可单次开启/关闭待归类产出的模型复核）；discover_productions{projectId}；rebuild_auto_productions{projectIds?}。'
      + 'projectId 可传项目 id 或编号（PRJ-001）。',
    {
      action: {
        type: 'string',
        required: true,
        enum: actions,
        description: `动作：${actions.join(' / ')}。`,
      },
      input: {
        type: 'object',
        additionalProperties: true,
        description: '动作参数对象（字段见上）。省略时按空对象处理。',
      },
    },
    async (args = {}, exec = null) => {
      const action = String(args.action || '').replace(/^project_workbench_/, '')
      const definition = byAction.get(action)
      if (!definition) throw new Error(`未知 action "${args.action}"；可用：${actions.join(', ')}`)
      const input = args.input === undefined || args.input === null ? {} : args.input
      if (typeof input !== 'object' || Array.isArray(input)) throw new Error('input 必须是参数对象')
      return definition.execute(input, exec)
    },
  )
}

/**
 * Choose the agent-facing surface. `gateway` is the default since a single
 * long-lived workbench should not spend nine tool schemas on every request.
 * `full` preserves the original nine tools; `none` leaves UI/timers only.
 */
export function workbenchToolsForExposure(service, mode = 'gateway') {
  if (mode === 'full') return makeWorkbenchTools(service)
  if (mode === 'none') return []
  return [makeWorkbenchGatewayTool(service)]
}
