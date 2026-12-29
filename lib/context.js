/**
 * Hidden runtime context for project-workbench dedicated conversations.
 *
 * The dedicated chat used to prefill a visible template into the composer.
 * That polluted every new conversation, so the project identity now travels
 * as model-only system context keyed by the Session bound to the project.
 */

/** Find the project whose dedicated chat is this Session (linked by the workbench client). */
export function projectForSession(state, sessionId) {
  if (!sessionId || !state || !Array.isArray(state.projects)) return null
  for (const project of state.projects) {
    if (!project || !Array.isArray(project.conversations)) continue
    const linked = project.conversations.some(conv => conv
      && conv.sessionId === sessionId
      && (conv.label === '项目专属对话' || String(conv.title || '').startsWith('项目对话 · ')))
    if (linked) return project
  }
  return null
}

/** Compact model-only text: name/code/id plus how to load the project record. */
export function projectContextText(project) {
  const code = project.code || project.id
  return [
    `【项目工作台 · 内部上下文】当前对话是项目「${project.name}」（编号 ${code}，projectId ${project.id}）的专属对话。`,
    `本对话中用户的指令默认针对该项目；开始处理前，按需调用 project_workbench（action="get"，input.projectId="${project.id}"）读取该项目的档案与 outputs 环节产出（含相关文档路径），`,
    '完成后汇报改了什么、还剩什么。本段是系统上下文，无需向用户复述，也不要写进用户消息。',
  ].join('')
}

/** Session ids the workbench owns as project-dedicated conversations. */
export function projectChatSessionIds(state) {
  const ids = new Set()
  if (!state || !Array.isArray(state.projects)) return ids
  for (const project of state.projects) {
    for (const conv of (project && Array.isArray(project.conversations) ? project.conversations : [])) {
      if (!conv || !conv.sessionId) continue
      if (conv.label === '项目专属对话' || String(conv.title || '').startsWith('项目对话 · ')) ids.add(conv.sessionId)
    }
  }
  return ids
}

/**
 * Remove project-dedicated chats from DSH Workspace membership.
 *
 * DSH's own "new conversation" reuses the first blank session listed in the
 * workspace. A project chat created through the normal workspace path is blank
 * until its first turn, so leaving the workbench and starting an unrelated new
 * chat could reopen that project chat (and inherit its project identity).
 * Detaching keeps the session and its history intact (it becomes ungrouped)
 * while excluding it from the workspace's reusable-blank pool.
 */
export async function detachProjectChats(workspaceRegistry, state) {
  const ids = projectChatSessionIds(state)
  if (!ids.size || !workspaceRegistry || typeof workspaceRegistry.list !== 'function') return 0
  let detached = 0
  for (const workspace of workspaceRegistry.list() || []) {
    if (!workspace || typeof workspace.detachSession !== 'function' || !Array.isArray(workspace.sessionIds)) continue
    for (const sessionId of [...workspace.sessionIds]) {
      if (!ids.has(sessionId)) continue
      try {
        await workspace.detachSession(sessionId)
        detached++
      } catch { /* leave it for the next startup if the registry write failed */ }
    }
  }
  return detached
}
