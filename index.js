import { createWorkbenchApi, API_PREFIX } from './lib/http.js'
import { detachProjectChats, projectContextText, projectForSession } from './lib/context.js'
import { WorkbenchStore } from './lib/store.js'
import { workbenchToolsForExposure } from './lib/tools.js'
import { WorkbenchService } from './lib/workbench.js'

export const name = 'project-workbench'
export const inject = ['tools', 'sessionQuery']

/**
 * @param {any} ctx
 * @param {{stateFile?: string}} [config]
 */
export function apply(ctx, config = {}) {
  const store = new WorkbenchStore({ file: config?.stateFile || undefined })
  const service = new WorkbenchService({
    store,
    sessionQuery: ctx.sessionQuery,
    sessionPersistence: ctx.get('sessionPersistence'),
    workspaceRegistry: ctx.get('workspaceRegistry'),
    getLlm: () => ctx.get('llm'),
    getDefaultModel: () => ctx.get('agentDefaultModel'),
  })
  service.getClientInfo = () => {
    try {
      const modules = ctx.get('clientModules')
      if (!modules) return { available: false }
      const id = 'dsh-project-workbench-plus'
      const graph = typeof modules.graph === 'function' ? modules.graph() : null
      const row = graph?.entries?.find((entry) => entry?.id === id) || null
      const baseline = typeof modules.artifactBaseline === 'function' ? modules.artifactBaseline(id) : null
      return {
        available: true,
        graphRevision: graph?.rev || null,
        row,
        clientPath: typeof modules.clientPath === 'function' ? modules.clientPath(id) : null,
        baseline,
      }
    } catch (error) {
      return { available: false, error: String(error?.message || error) }
    }
  }
  const ready = service.init()

  // Agent tools are optional sugar: the sidebar UI, HTTP API, startup scan and
  // scheduled review timer work without them. Default to one small gateway so
  // a rarely used workbench does not occupy nine tool schemas in every chat.
  // Set config.agentToolMode to "full" for the legacy nine tools, or "none"
  // to keep only the main trunk.
  const toolMode = config?.agentToolMode === 'full'
    ? 'full'
    : config?.agentToolMode === 'none' ? 'none' : 'gateway'
  const tools = workbenchToolsForExposure(service, toolMode)
  ctx.effect(() => {
    const disposers = []
    for (const definition of tools) {
      const dispose = ctx.tools.register(definition)
      if (typeof dispose === 'function') disposers.push(dispose)
    }
    return () => {
      for (const dispose of disposers.splice(0)) {
        try { dispose() } catch { /* already disposed */ }
      }
    }
  }, 'project-workbench: agent tools')

  // Event-driven deterministic capture: after an assistant reply or a turn
  // settles in a conversation linked to an active project, debounce a cheap
  // incremental scan. No LLM is called and manual records are never overwritten.
  ctx.effect(() => {
    if (typeof ctx.on !== 'function') return
    let disposed = false
    let off = null
    const timers = new Map()
    const onSessionEvent = (session, event) => {
      if (disposed) return
      const sessionId = session?.id
      const type = event?.type
      if (!sessionId) return
      // Any conversation that gets user/assistant/title/turn activity is marked
      // dirty for the periodic scan. The periodic pass then reads only these
      // conversations instead of enumerating the whole corpus.
      if (type === 'assistant/message' || type === 'turn/end' || type === 'user/message' || type === 'session/title') {
        service.markSessionDirty(String(sessionId))
      }
      if (type !== 'assistant/message' && type !== 'turn/end') return
      const linked = (store.state?.projects || []).some((project) => project.status === 'active'
        && (project.conversations || []).some((conv) => conv && conv.sessionId === sessionId))
      if (!linked) return
      const previous = timers.get(sessionId)
      if (previous) clearTimeout(previous)
      const timer = setTimeout(() => {
        timers.delete(sessionId)
        if (disposed) return
        void service.autoDiscoverSession(sessionId).catch(() => {})
      }, 1800)
      if (typeof timer.unref === 'function') timer.unref()
      timers.set(sessionId, timer)
    }
    ready.then(() => {
      if (disposed) return
      try {
        const dispose = ctx.on('session/event', onSessionEvent)
        if (typeof dispose === 'function') off = dispose
      } catch { /* optional on older hosts */ }
    }).catch(() => {})
    return () => {
      disposed = true
      if (typeof off === 'function') {
        try { off() } catch { /* already disposed */ }
      }
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    }
  }, 'project-workbench: auto capture on session events')

  ctx.inject(['webServer'], (webCtx) => {
    webCtx.effect(
      () => webCtx.webServer.register({
        kind: 'prefix',
        path: API_PREFIX,
        handler: createWorkbenchApi(service),
      }),
      'project-workbench: same-origin JSON API',
    )
  })

  // Dedicated project chats get their project identity as model-only runtime
  // context, never as text prefilled into the user's composer.
  ctx.inject(['systemPrompt'], (scope) => {
    scope.systemPrompt.context({
      name: 'project-workbench:project',
      order: (typeof scope.systemPrompt.getContextOrder === 'function'
        ? scope.systemPrompt.getContextOrder('PLUGIN_CLIS')
        : 220) + 10,
      interpolate: false,
      text: (context) => {
        try {
          const session = context && (context.session || (context.agent && context.agent.session))
          const project = projectForSession(store.state, session && session.id)
          return project ? projectContextText(project) : ''
        } catch { return '' }
      },
    })
  })

  ctx.effect(() => {
    let stopped = false
    let startupTimer = null
    let scanTimer = null
    let reviewTimer = null

    ready.then(() => {
      if (stopped) return
      // DSH's new-conversation button reuses the first blank session listed in the
      // workspace. Project-dedicated chats must not be in that pool: detach existing
      // ones (history untouched, now ungrouped) and new ones are created by cwd only.
      void detachProjectChats(ctx.get('workspaceRegistry'), store.state).catch(() => {})
      // Tick immediately so a due review prompt opens together with the app.
      service.tickSchedule().catch(() => {})
      startupTimer = setTimeout(async () => {
        if (stopped) return
        try {
          if (store.state.settings.autoScanOnStart && store.state.settings.enabled) {
            await service.scan({ force: false })
          }
        } catch { /* scan state carries the user-facing error */ }
      }, 1400)
      if (typeof startupTimer.unref === 'function') startupTimer.unref()
      scanTimer = setInterval(() => {
        if (stopped) return
        service.tickSchedule().catch(() => {})
      }, 20_000)
      if (typeof scanTimer.unref === 'function') scanTimer.unref()
      // Periodic self-check: idle periods do nothing; active ones read only the
      // conversations marked dirty by session events.
      reviewTimer = setInterval(() => {
        if (stopped) return
        if (store.state.settings.enabled && store.state.settings.autoScanOnStart) {
          service.scanDirty().catch(() => {})
        }
      }, 30 * 60 * 1000)
      if (typeof reviewTimer.unref === 'function') reviewTimer.unref()
    }).catch(() => {})

    return () => {
      stopped = true
      if (startupTimer) clearTimeout(startupTimer)
      if (scanTimer) clearInterval(scanTimer)
      if (reviewTimer) clearInterval(reviewTimer)
    }
  }, 'project-workbench: startup scan and review timer')
}
