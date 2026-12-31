/* global window, document, fetch, localStorage, sessionStorage, setTimeout, clearTimeout */
/**
 * dsh-project-workbench-plus — Web client.
 *
 * One self-contained browser module. Layout language follows guizang-page-skill's
 * Swiss editorial system: one anchor colour, flat blocks, hard corners, mono
 * metadata, large pale section numbers, and content-first hierarchy. Surfaces
 * and text inherit DSH's --dsw-alias-* theme tokens so light/dark remains native.
 */
window.__ModuleLoader__.load({
  id: 'dsh-project-workbench-plus',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useMemo, useCallback } = React

    const API = '/project-workbench/api'
    const PANEL = 'project-workbench'
    const PROMPT_STORAGE_KEY = 'dsh.projectWorkbench.promptedCandidates.v1'

    const EN_UI = {
    "打开文档失败（{0}）": "Failed to open document ({0})",
    "无法连接项目工作台服务": "Unable to connect to the Project workbench service",
    "未知错误": "Unknown error",
    "无法打开文档：{0}": "Unable to open document: {0}",
    "读取工作台失败（{0}）": "Failed to load workbench ({0})",
    "读取工作台超时（9 秒）。请确认本地工作台服务仍在运行，再点「重新读取」。": "Loading the workbench timed out (9 seconds). Make sure the local workbench service is still running, then click \"Reload\".",
    "读取工作台超时（30 秒）。请确认本地工作台服务仍在运行，再点「重新读取」。": "Loading the workbench timed out (30 seconds). Make sure the local workbench service is still running, then click \"Reload\".",
    "无法连接项目工作台": "Unable to connect to Project workbench",
    "请求失败（{0}）": "Request failed ({0})",
    "自定义渠道": "Custom channel",
    "其他": "Other",
    "会话打开服务不可用": "Session opening service unavailable",
    "该对话已在 DSH 工作区中归档。要从归档恢复并打开吗？": "This conversation is archived in the DSH workspace. Restore it from the archive and open it?",
    "该对话已归档，请先在左侧工作区取消归档。": "This conversation is archived. Unarchive it in the left workspace first.",
    "已从归档恢复对话": "Conversation restored from archive",
    "无法打开该对话": "Unable to open this conversation",
    "关闭": "Close",
    "对话自检已启动，正在阅读历史对话…": "Conversation scan started; reading conversation history…",
    "整理失败": "Review failed",
    "已改到 1 小时后再提醒": "Reminder moved to 1 hour from now",
    "已跳过本轮，下次按设定周期提醒": "Skipped this round; next reminder follows the set interval",
    "已触发收工提醒预览": "Wrap-up reminder preview triggered",
    "导出失败": "Export failed",
    "已导出项目档案 JSON": "Project record JSON exported",
    "全部": "All",
    "推进中": "In progress",
    "已暂停": "Paused",
    "已归档": "Archived",
    "项目索引": "Project index",
    "档案索引 / INDEX": "Record index / INDEX",
    "按状态筛选项目": "Filter projects by status",
    "筛选项目名称、标签…": "Filter by project name or tag…",
    "筛选项目": "Filter projects",
    "还没有档案。先新建一个项目，或让工作台自检对话。": "No records yet. Create a project first, or let the workbench scan conversations.",
    "当前筛选下没有项目。试试切换到「全部」或「已归档」。": "No projects match the current filter. Try switching to \"All\" or \"Archived\".",
    " / 已归档": " / Archived",
    "自动内容更新已开启": "Automatic content updates on",
    "对话自检 / INBOX": "Conversation scan / INBOX",
    "有待确认的项目候选": "Project candidates awaiting confirmation",
    "点开逐项确认是否登记，以及是否自动更新。": "Open to confirm each item for registration and automatic updates.",
    "等待确认": "Awaiting confirmation",
    "已关闭": "Closed",
    "{0} 下次整理": "{0} Next review",
    "未安排": "Not scheduled",
    "收工整理 · 每 {0} 日 · {1}": "Wrap-up review · every {0} days · {1}",
    "项目": "Projects",
    "工作台": "Workbench",
    "把每一段正在推进的对话，收成可追踪、可发布、可归档的项目档案。从 P-1 到发布，开发版本与内容版本各归其位。": "Turn each active conversation into a project record you can track, publish, and archive. From P-1 to release, development and content versions each have their place.",
    "项目概览": "Project overview",
    "TOTAL / 项目总数": "TOTAL / Total projects",
    "IN FLIGHT / 推进中": "IN FLIGHT / In progress",
    "ARCHIVED / 归档项目": "ARCHIVED / Archived projects",
    "CANDIDATES / 待确认": "CANDIDATES / Pending confirmation",
    "新建项目": "New project",
    "自检中 {0}/{1}": "Scanning {0}/{1}",
    "自检对话": "Scan conversations",
    "正在整理近况…": "Reviewing status…",
    "整理近况": "Review status",
    "提醒设置": "Reminder settings",
    "上次自检 {0}": "Last scan {0}",
    "整理时优先用当前 DSH 默认模型总结；失败自动回退本地摘录": "Reviews use the current DSH default model when available; falls back to local excerpts on failure",
    "模型整理可用": "Model review available",
    "本地摘录模式": "Local excerpt mode",
    "导出项目档案 JSON": "Export project record JSON",
    "ARCHIVED PROJECTS / 归档项目": "ARCHIVED PROJECTS / Archived projects",
    "PROJECT LEDGER / 开始建立档案": "PROJECT LEDGER / Start a record",
    "归档项目，也值得被好好记住。": "Archived projects deserve to be remembered, too.",
    "这一类目还没有项目。": "No projects in this category yet.",
    "把做过的事，变成有迹可循的项目。": "Turn what you've done into projects with a clear history.",
    "对话归档后看不见了，但工作台会保留项目档案、版本、发布记录和关联对话标题。把已完成或暂停的项目移到这里，它们不会被自动整理覆盖。": "Archived conversations disappear from view, but the workbench keeps project records, versions, publications, and linked conversation titles. Move completed or paused projects here so automatic reviews won't overwrite them.",
    "你可以手动新建，也可以让工作台自检所有 DSH 对话。自检只会生成候选与依据，登记与否由你在弹窗里决定。": "You can create a project manually or have the workbench scan all DSH conversations. Scans only produce candidates and evidence; you decide whether to register each one in the dialog.",
    "正在自检对话…": "Scanning conversations…",
    "自检我的对话": "Scan my conversations",
    "查看 {0} 个待确认候选": "View {0} pending candidates",
    "回到全部项目": "Back to all projects",
    "内嵌对话暂时无法显示": "Embedded conversation unavailable right now",
    "可以用右上角「独立打开」在完整对话页继续这个项目的主对话。": "Use \"Open standalone\" in the top right to continue this project's main conversation on the full conversation page.",
    "项目对话 · ": "Project chat · ",
    "项目专属对话": "Project chat",
    "会话服务不可用": "Session service unavailable",
    "无法创建项目专属对话": "Unable to create project chat",
    "正在准备项目专属对话…": "Preparing project chat…",
    "当前界面没有提供内嵌对话能力": "This interface does not support embedded conversations",
    "请用右上角「独立打开」，在完整对话页继续这个项目专属对话。": "Use \"Open standalone\" in the top right to continue this project chat on the full conversation page.",
    "项目专属对话（已收起）": "Project chat (collapsed)",
    "展开项目专属对话": "Expand project chat",
    "项目对话": "Project chat",
    "PROJECT CHAT / 项目专属对话": "PROJECT CHAT / Project chat",
    "新对话 · 独立于项目主对话": "New chat · separate from the project's main conversation",
    "为这个项目新建一个专属对话": "Start a new dedicated chat for this project",
    "新对话": "New chat",
    "在完整对话页打开当前项目专属对话": "Open the current project chat on the full conversation page",
    "独立打开": "Open standalone",
    "收起项目专属对话": "Collapse project chat",
    "收起": "Collapse",
    "这是该项目的专属新对话（不是项目主对话）。直接输入命令并发送，助手在项目工作区执行，进度与结果实时显示在这里；每个项目记住自己的对话，也可随时点「新对话」。": "This is a dedicated new chat for this project (not the project's main conversation). Type a command and send it; the assistant runs it in the project workspace and shows progress and results here in real time. Each project remembers its own chat, and you can start a \"New chat\" at any time.",
    "暂时连不上工作台。": "Can't reach the workbench right now.",
    "正在打开项目索引…": "Opening project index…",
    "第一次打开时会先读取本地档案和对话自检状态。": "On first open, it reads the local records and conversation scan status.",
    "重新读取": "Reload",
    "项目详情": "Project details",
    "同步暂时中断：": "Sync temporarily interrupted:",
    "登记": "Register",
    "手记": "Notes",
    "手动整理": "Manual review",
    "收工整理": "Wrap-up review",
    "作品归档": "Work archive",
    "博文": "Blog posts",
    "视频": "Videos",
    "动画": "Animations",
    "幻灯片": "Slides",
    "卡片": "Cards",
    "DSH 对话": "DSH conversations",
    "外部工具": "External tools",
    "这个项目还没有环节产出。在项目对话里让助手扫描资料、建立环节并归入文档后，会显示在这里和「项目脑图」。": "This project has no stage outputs yet. Ask the assistant in project chat to scan assets, create stages, and file documents; they will appear here and in the \"Project mind map\".",
    "环节": "Stages",
    "产出条目": "Output items",
    "文件及目录": "Files and folders",
    "暂无材料的环节": "Stages without materials",
    "文档链接来自工作台环节产出": "Document links come from workbench stage outputs",
    "快照 {0}": "Snapshot {0}",
    "待归入": "Unfiled",
    "待确认": "Pending confirmation",
    "{0} 项新资料": "{0} new assets",
    "已自动发现、但尚未唯一匹配到环节的新文档；可直接打开查看。在项目对话里让助手把它归入某个环节或忽略。": "New documents discovered automatically but not yet uniquely matched to a stage; open them directly to view. Ask the assistant in project chat to file a document under a stage or ignore it.",
    "无可用文件": "No files available",
    "打开 ": "Open ",
    "待梳理": "To review",
    "{0} 条更新": "{0} updates",
    "{0} 项产出": "{0} outputs",
    "这个环节尚未关联产出。": "No outputs linked to this stage yet.",
    "历史最高 V{0} · 原件缺失": "Highest ever V{0} · Original missing",
    "最新 V{0}": "Latest V{0}",
    "{0} 个文件": "{0} files",
    "关联失效": "Link broken",
    "不可打开": "Cannot open",
    "建议：{0}（{1}%）": "Suggested: {0} ({1}%)",
    "自动发现但尚未归入环节": "Auto-discovered but not yet filed under a stage",
    "原件缺失 / 关联失效": "Original missing / link broken",
    "文档": "Document",
    " · 最新 V": " · Latest V",
    " 个版本": " versions",
    " · {0} 条更新": " · {0} updates",
    "{0} · {1} 项产出{2}": "{0} · {1} outputs{2}",
    "未命名作品": "Untitled work",
    "作品": "Work",
    " 版": " version",
    "未命名发布": "Untitled publication",
    "发布{0}{1}": "Publication {0}{1}",
    "版本记录": "Releases",
    "版本{0}{1}{2}": "Version {0}{1}{2}",
    "内容作品": "Content works",
    "{0} 项产出与版本": "{0} outputs and versions",
    "链接": "Link",
    "资料": "Assets",
    "未命名资料": "Untitled asset",
    "资料与素材": "Assets & materials",
    "{0} 份资料": "{0} assets",
    "项目定义": "Project definition",
    "当前近况": "Current status",
    "成功标准": "Success criteria",
    "面向对象": "Target audience",
    "范围之外": "Out of scope",
    "定义 · 目标 · 边界": "Definition · Goals · Boundaries",
    "已完成": "Done",
    "待办": "To do",
    "进行中": "In progress",
    "阻塞": "Blocked",
    "已放弃": "Dropped",
    "未命名里程碑": "Untitled milestone",
    "里程碑": "Milestones",
    "{0} 项": "{0} items",
    "未命名待办": "Untitled to-do",
    "下一步": "Next steps",
    "{0} 项未完成": "{0} unfinished",
    "高": "High",
    "中": "Medium",
    "低": "Low",
    "未命名风险": "Untitled risk",
    "风险": "Risks",
    "难点与风险": "Challenges & risks",
    "未命名对话": "Untitled chat",
    "主对话": "Main chat",
    "分支": "Branch",
    " · 已归档": " · Archived",
    "对话分支": "Conversation branches",
    "{0} 个对话": "{0} chats",
    "由项目档案、环节产出、内容作品、资料与素材自动生成；点击分支展开 / 收起，点击文档节点用本机默认程序打开。双击环节名称可编辑，拖动左侧把手调整环节顺序，环节右侧可删除。": "Generated automatically from the project record, stage outputs, content works, and assets; click a branch to expand/collapse, or click a document node to open it with your default app. Double-click a stage name to edit it, drag the handle on the left to reorder stages, or use the trash button on the right to delete a stage.",
    "全部展开": "Expand all",
    "全部收起": "Collapse all",
    " · 含环节产出": " · incl. stage outputs",
    "{0} 个分支 · {1} 项内容{2}": "{0} branches · {1} items{2}",
    "（点击展开）": "(click to expand)",
    "（点击收起）": "(click to collapse)",
    "工作区": "Workspace",
    "汇总近况": "Summarize status",
    "请根据这个项目的环节产出和最近对话，写一份简洁的项目近况摘要：已完成什么、正在做什么、接下来 3 件最优先的事。": "Based on this project's stage outputs and recent conversations, write a concise project status summary: what's done, what's in progress, and the top 3 priorities next.",
    "检查缺口": "Check gaps",
    "请检查这个项目各环节目前还缺哪些材料、证据或数据，按优先级列出最需要补的 3 项，并说明原因。": "Review what materials, evidence, or data each stage of this project is still missing. List the top 3 most urgent gaps by priority and explain why.",
    "归位新资料": "File new assets",
    "请扫描今天新产出的资料，把尚未归入环节的文档归到合适的环节；无法确定的列出来问我。": "Scan the assets produced today and file any documents not yet assigned to a stage into the right stage; list anything you're unsure about and ask me.",
    "更新项目说明": "Update project brief",
    "请根据最新进展更新这个项目在工作台里的项目说明与下一步行动，改掉过时或含糊的表述。": "Based on the latest progress, update this project's description and next steps in the workbench, replacing outdated or vague wording.",
    "【项目工作台 · 项目指令】": "[Project workbench · Project instruction]",
    "项目：{0}（{1}）": "Project: {0} ({1})",
    "项目说明：{0}": "Project brief: {0}",
    " · 待归入 {0} 项": " · {0} items to file",
    "项目环节：{0} 个 · 产出条目 {1} 项 · 文件及目录 {2} 个{3}": "Project stages: {0} · output items: {1} · files and folders: {2}{3}",
    "工作区：{0}": "Workspace: {0}",
    "请围绕该项目完成下面这条指令。先读取项目现状（工作台档案、环节产出与相关文档），完成后汇报你改了什么、还有什么没做：": "Carry out the following instruction for this project. First read the current project state (workbench record, stage outputs, and related documents), then report what you changed and what remains undone:",
    "先写下要对该项目下达的指令": "Write an instruction for this project first",
    "已打开新对话并带入指令；检查后按发送即可执行": "Opened a new chat with the instruction filled in; review it and press Send to run",
    "无法创建项目对话": "Could not create a project chat",
    "PROJECT ASSISTANT / 项目对话": "PROJECT ASSISTANT / Project chat",
    "直接对这个项目下达指令": "Give this project an instruction directly",
    "写下你要助手对这个项目做的完善或修改；点击「发送到新对话」后，DSH 会打开一个新对话，并把项目身份、现状摘要和你的指令填入输入框。你可在确认内容后按发送键执行，随后就在对话里继续与助手沟通。": "Describe what you want the assistant to improve or change in this project. After you click “Send to new chat”, DSH opens a new chat and fills in the project identity, status summary, and your instruction. Review the content, press Send to run it, then keep talking with the assistant in that chat.",
    "项目 ": "Project ",
    "环节 ": "Stage ",
    " · 产出 ": " · Outputs ",
    " · 待归入 {0}": " · {0} to file",
    "工作区 ": "Workspace ",
    "主对话 ": "Main chat ",
    "给你的指令": "Your instruction",
    "例如：把今天新生成的两份报告归入对应环节，并检查预试验准备还缺什么。": "e.g. File the two reports generated today under the right stages, and check what's still missing for pilot preparation.",
    "Ctrl/⌘ + Enter 发送 · 指令会先填入新对话输入框，不会自动执行": "Ctrl/⌘ + Enter to send · The instruction is filled into a new chat for review, not run automatically",
    "打开当前项目主对话，继续原有上下文": "Open this project's main chat to continue with its existing context",
    "打开项目主对话": "Open main chat",
    "发送到新对话": "Send to new chat",
    "查看将带入新对话的内容": "View what will be carried into the new chat",
    "想直接延续项目长期上下文，可点「打开项目主对话」在原有对话里输入；「发送到新对话」会新开一个对话，并把项目、环节和当前指令一起带过去。": "To continue the project's long-running context, click “Open main chat” and type there; “Send to new chat” starts a new chat and carries over the project, stages, and current instruction.",
    "项目档案": "Project record",
    "环节产出": "Stage outputs",
    "项目脑图": "Project mind map",
    "版本与发布": "Releases & publications",
    "开发阶段已设为 {0}": "Development stage set to {0}",
    "已开启自动内容更新": "Automatic content updates on",
    "已关闭自动内容更新；已归档数据不受影响": "Automatic content updates off; archived data is unaffected",
    "最近更新 {0}": "Last updated {0}",
    "编辑档案": "Edit record",
    "双击编辑": "Double-click to edit",
    "保存失败": "Save failed",
    "已保存修改": "Changes saved",
    "双击档案中的标题、简介、近况、初衷或规划可直接编辑": "Double-click the title, summary, status, intent or plan text to edit in place; Enter saves and Esc cancels.",
    "整理此项目": "Review this project",
    "项目已恢复为「推进中」": "Project restored to “Active”",
    "恢复项目": "Restore project",
    "归档": "Archive",
    "还没有写下项目定义。用「编辑档案」补充初衷、成功标准和边界。": "No project definition yet. Use “Edit record” to add the origin, success criteria, and scope.",
    "归档项目": "Archive project",
    " · 已于 {0} 归档。对话可能在 DSH 里已经隐藏，但项目档案、版本、作品与对话快照都保存在这里。": " · Archived on {0}. The chat may be hidden in DSH, but the project record, releases, works, and chat snapshots are still saved here.",
    "不计入自动整理": "Excluded from automatic review",
    "尚未整理近况。点击「整理此项目」读取关联对话中的新增内容，或先在「编辑档案」补充。": "Status not reviewed yet. Click “Review this project” to read new content from linked chats, or add it first via “Edit record”.",
    "上次整理 {0} · 自动更新起点 {1}": "Last reviewed {0} · auto-update start {1}",
    "自动内容更新已关闭": "Automatic content updates are off",
    "尚未整理 · 自动更新起点 {0} · {1}": "Not reviewed yet · auto-update start {0} · {1}",
    "开发阶段": "Development stage",
    "按你的 ai-dev-flow 阶段推进。": "Advance through your ai-dev-flow stages.",
    "项目档案分区": "Project record sections",
    "正在读取关联对话并整理项目近况…你可以继续浏览，但暂时不要重复提交。": "Reading linked chats and reviewing project status… You can keep browsing, but please don't submit again for now.",
    "已移除里程碑": "Milestone removed",
    "已移除难点记录": "Challenge removed",
    "开发初衷": "Origin",
    "还没有登记开发初衷。写清楚「为什么是这件事、凭什么是这个形态」，后面的取舍才有依据。": "No origin registered yet. Write down why this matters and why this form, so later trade-offs have a basis.",
    "服务对象 / ICP": "Audience / ICP",
    "待补充：做给谁用 / 给谁读。": "To add: who it's for / who will read it.",
    "一句话成功标准": "One-line success criteria",
    "待补充：怎么算成？标准改了就回到 P-1。": "To add: what counts as success? If the criteria change, return to P-1.",
    "阶段 ": "Stage ",
    "当前版本 ": "Current version ",
    "自动更新 ": "Auto-update ",
    "登记 ": "Registered ",
    "标签 ": "Tags ",
    "使用场景与痛点": "Use cases & pain points",
    "编辑": "Edit",
    "使用场景 / SCENARIOS": "Use cases / SCENARIOS",
    "还没有登记使用场景。": "No use cases registered yet.",
    "解决痛点 / PAIN": "Pain points solved / PAIN",
    "还没有登记痛点。": "No pain points registered yet.",
    "规划与设计": "Planning & design",
    "还没有规划设计。把范围、架构、路径和关键取舍写在这里。": "No plan or design yet. Write the scope, architecture, approach, and key trade-offs here.",
    "本阶段范围 / IN": "Current stage scope / IN",
    "待补充": "To add",
    "明确不做 / OUT": "Explicitly out / OUT",
    "里程碑 / MILESTONES": "Milestones / MILESTONES",
    "＋ 添加": "+ Add",
    "还没有里程碑。": "No milestones yet.",
    "已完成（点击改回待办）": "Done (click to mark as to-do)",
    "进行中（点击标为完成）": "In progress (click to mark done)",
    "待办（点击标为进行中）": "To do (click to start)",
    "编辑里程碑": "Edit milestone",
    "删除里程碑": "Delete milestone",
    "还没有难点记录。整理近况时，明确出现的卡点、风险与限制会补充到这里。": "No challenges recorded yet. Clear blockers, risks, and constraints found during status reviews will be added here.",
    "{0}风险": "{0} risk",
    "待解决": "Open",
    "编辑难点": "Edit challenge",
    "移除难点": "Remove challenge",
    "写下一个明确的下一步，回车添加…": "Write a clear next step and press Enter to add…",
    "新的下一步": "New next step",
    "还没有下一步。确认后的收工整理会把对话里明确的待办补充到这里。": "No next steps yet. Confirmed wrap-up reviews add clear to-dos from chats here.",
    "标记{0}": "Mark as {0}",
    "移除下一步": "Remove next step",
    "近况记录": "Status history",
    "还没有近况记录。登记、手动整理、收工整理和内容作品归档都会留下时间线。": "No status history yet. Registrations, manual reviews, wrap-up reviews, and content-work archives all add to the timeline.",
    "记录": "Record",
    "更新了项目档案。": "Updated the project record.",
    "已移除版本 {0}": "Removed version {0}",
    "CURRENT RELEASE / 当前版本": "CURRENT RELEASE",
    "{0} {1} · {2} · 更新于 {3}": "{0} {1} · {2} · Updated {3}",
    "{0} 个版本": "{0} releases",
    "登记版本": "Register release",
    "版本线 / RELEASE LEDGER": "RELEASE LEDGER",
    "每次可交付的变化都留一个版本号，并同时记录开发阶段、内容发布阶段与链接。自动整理检测到的新版本会先以「开发中」登记，等你确认或更新。": "Give every deliverable change a release number, and record its development stage, publication stage, and link together. New releases detected by automatic review are first registered as “In development” for you to confirm or update.",
    "还没有版本记录。点击「登记版本」写下第一个可追踪的版本；或者先运行一次「整理近况」。": "No releases yet. Click “Register release” to create your first trackable release, or run “Review status” first.",
    "登记第一个版本": "Register first release",
    "{0} 版本": "Release {0}",
    "自动检测": "Auto-detected",
    "暂无版本说明。": "No release notes yet.",
    "未填": "Not set",
    "开发阶段 {0}{1} · 内容阶段 {2} · 日期 {3}": "Development stage {0}{1} · Content stage {2} · Date {3}",
    "编辑 {0}": "Edit {0}",
    "移除 {0}": "Remove {0}",
    "档案变更记录 / AUDIT TRAIL": "AUDIT TRAIL",
    "阶段调整、手动编辑、收工整理与撤销操作都会记录在此。最多保留最近 240 条。": "Stage changes, manual edits, wrap-up reviews, and undo actions are recorded here. The latest 240 entries are kept.",
    "暂无变更记录。": "No change history yet.",
    "更新项目档案": "Update project record",
    "内容发布阶段：{0}": "Content publication stage: {0}",
    "新增 {0} 个作品": "Added {0} works",
    "更新 {0} 个作品版本": "Updated {0} content work version(s)",
    "已从 DSH 对话中归档：{0}": "Archived from DSH conversations: {0}",
    "没有发现新的 DSH 内容作品": "No new DSH content works found",
    "已移除作品「{0}」": "Removed work “{0}”",
    "已移除发布记录": "Publication removed",
    "内容发布路线 / DISTRIBUTION": "DISTRIBUTION",
    "从文本整理、GitHub 更新到 Grok Bot 工作流与平台发布。点击阶段即可更新整体进度；每个作品还有自己的版本与阶段。": "From text editing and GitHub updates to Grok Bot workflows and platform publishing. Click a stage to update overall progress; each work also has its own versions and stages.",
    "内容发布阶段": "Content publication stage",
    "内容作品 / PRODUCTIONS": "CONTENT WORKS",
    "归纳在 DSH 对话里产出的博文、视频、动画、幻灯片与卡片，并按版本记录。Grok Bot 或其他工具的作品可手动登记，工作台不猜测外部结果。": "Collect blog posts, videos, animations, slides, and cards produced in DSH conversations, and track versions. Works from Grok Bot or other tools can be registered manually; the workbench does not guess external results.",
    "正在扫描产物…": "Scanning outputs…",
    "扫描 DSH 对话产物": "Scan DSH conversation outputs",
    "登记作品": "Register work",
    "还没有内容作品。若这个项目在 DSH 对话里生成过博文或动画，点击「扫描 DSH 对话产物」；也可以手动登记来自 Grok Bot 或其他工具的作品。": "No content works yet. If this project has produced blog posts or animations in DSH conversations, click “Scan DSH conversation outputs”; you can also manually register works from Grok Bot or other tools.",
    "对话自动归档": "Auto-archived from conversation",
    "来源：{0}": "Source: {0}",
    "产物：{0}": "Output: {0}",
    "版本历史": "Version history",
    "打开来源对话": "Open source conversation",
    "编辑 / 新版本": "Edit / New version",
    "移除作品": "Remove work",
    "已发布到什么平台 / PUBLICATIONS": "PUBLICATIONS",
    "每条记录保存平台、发布名称、内容形态、状态、链接与对应作品。平台分层参考你提供的《发布平台.docx》。": "Each entry stores the platform, publication title, content format, status, link, and related work. Platform tiers follow the Publishing platforms.docx you provided.",
    "登记发布": "Register publication",
    "还没有平台发布记录。发布后把平台、发布的名称和链接记在这里，之后的版本迭代就能追溯到渠道表现。": "No platform publications yet. After publishing, record the platform, publication title, and link here so future release iterations can be traced to channel performance.",
    "账号 {0}": "Account {0}",
    "日期 {0}": "Date {0}",
    "作品 {0}": "Work {0}",
    "尚未填写账号、日期或关联作品": "No account, date, or related work yet",
    "编辑发布记录": "Edit publication",
    "移除发布记录": "Remove publication",
    "发布平台分层与优先级（来自你的发布平台设置）": "Publishing platform tiers and priorities (from your publishing platform settings)",
    "已将「{0}」设为主对话": "Set “{0}” as the main conversation",
    "已解除该对话的关联；原对话不受影响": "The conversation has been unlinked; the original conversation is unaffected",
    "已移除素材链接": "Asset link removed",
    "关联对话与分支 / SOURCES": "SOURCES / Linked conversations and branches",
    "一个项目可以拆成多个对话分支。主对话用于识别项目主线，其他分支负责计划、模型选型、数据、测试等专题；归档对话也会保留快照与关联。": "A project can be split into multiple conversation branches. The main conversation identifies the project's main thread, while other branches cover topics such as planning, model selection, data, and testing. Archived conversations also retain snapshots and links.",
    "关联对话": "Link conversation",
    "重新匹配自动关联": "Re-match auto-links",
    "按当前项目摘要、标签、规划与手动关联的种子对话，重新计算自动关联；只替换自动关联条目": "Recompute auto-linked conversations from the current summary, tags, plan and manually linked seed conversations; only auto-linked entries are replaced",
    "正在重算…": "Recomputing…",
    "项目缺少画像或种子对话，未改动自动关联": "The project has no profile detail or seed conversations; auto-links were left unchanged",
    "；请再运行一次「整理」以导入新增对话的近况与产出": "; run Review again to import status and outputs from newly linked conversations",
    "自动关联已重算：新增 {0} 个、移除 {1} 个，保留手动/专属对话 {2} 个{3}": "Auto-links recomputed: {0} added, {1} removed, {2} manual/dedicated kept{3}",
    "还没有关联对话。点击「关联对话」从已自检的 DSH 对话中选择主对话和多个分支。": "No linked conversations yet. Click “Link conversation” to choose a main conversation and multiple branches from scanned DSH conversations.",
    "DSH 侧栏可能已隐藏该对话，工作台保留档案": "The DSH sidebar may have hidden this conversation; the workbench keeps its record",
    "已归档 · 工作台留档": "Archived · Kept in workbench",
    " · {0} 条消息": " · {0} messages",
    " · 关联于 {0}": " · Linked on {0}",
    "在 DSH 中打开该对话": "Open conversation in DSH",
    "打开": "Open",
    "设为主对话": "Set as main conversation",
    "解除关联": "Unlink",
    "近况自动整理 / REVIEW": "STATUS AUTO-REVIEW",
    "自动更新 ON": "Auto-update ON",
    "自动更新 OFF": "Auto-update OFF",
    "每天收工提醒确认后会整理启用自动更新的推进中项目。": "Each day, after you confirm the wrap-up reminder, active projects with auto-update enabled will be reviewed.",
    "已关闭自动更新；仍可随时手动整理这个项目。": "Auto-update is off; you can still manually review this project at any time.",
    "保持开启": "Keep on",
    "开启自动更新": "Turn on auto-update",
    "已关闭自动内容更新": "Automatic content updates turned off",
    "立即整理此项目": "Review this project now",
    "上次整理 ": "Last reviewed ",
    "从未": "Never",
    "只读取此时间后的新增对话 ": "Only read new conversations after this time ",
    "自动更新开关 ": "Auto-update toggle ",
    "链接与素材 / ASSETS": "LINKS & ASSETS",
    "记录仓库、设计稿、发布页、演示视频等外部入口；不抓取外部平台数据。": "Record external entry points such as repositories, design files, publication pages, and demo videos; no data is fetched from external platforms.",
    "添加链接 / 素材": "Add link / asset",
    "还没有外部链接。把仓库、设计稿或已发布链接放在这里，项目就有一个统一的入口。": "No external links yet. Add repositories, design files, or published links here to give the project a single entry point.",
    "文件": "File",
    "备注": "Notes",
    "编辑素材": "Edit asset",
    "移除素材": "Remove asset",
    "请填写项目名称": "Enter a project name",
    "项目档案已创建": "Project record created",
    "新建项目档案": "New project record",
    "NEW PROJECT / 建立索引": "NEW PROJECT / Create index",
    "取消": "Cancel",
    "创建中…": "Creating…",
    "创建项目": "Create project",
    "项目名称": "Project name",
    "例如：项目管理工作台": "e.g. Project management workbench",
    "项目类型": "Project type",
    "一句话说明": "One-line summary",
    "它是什么、为谁解决什么问题？": "What is it, and what problem does it solve for whom?",
    "自动内容更新": "Automatic content updates",
    "开启后，你确认收工整理时，会读取关联对话中新增的内容并更新近况；可随时关闭。": "When on, confirming a wrap-up review will read new content from linked conversations and update Status; you can turn it off at any time.",
    "已开启": "On",
    "项目名称不能为空": "Project name cannot be empty",
    "项目档案已更新": "Project record updated",
    "编辑项目档案": "Edit project record",
    "这些是判断层的项目信息，由你维护。收工整理只会更新近况、下一步、难点与自动检测的作品，不会偷改你的初衷和规划。": "These are the project's decision-level details, maintained by you. Wrap-up review only updates Status, next steps, blockers, and auto-detected works; it will never silently change your intent or plan.",
    "保存中…": "Saving…",
    "保存档案": "Save record",
    "类型": "Type",
    "项目状态": "Project status",
    "当前版本": "Current release",
    "标签": "Tags",
    "用逗号分隔，便于筛选。": "Separate with commas for easier filtering.",
    "DSH, 插件, 可发布": "DSH, plugin, publishable",
    "项目定义（一句话是什么）": "Project definition (what it is in one line)",
    "01 · 开发初衷 / INTENT": "01 · Original intent",
    "开发初衷 / 产品哲学": "Original intent / Product philosophy",
    "该不该做？为什么是这件事、为什么是这种形态？": "Should this exist? Why this problem, and why this form?",
    "目标用户 / 读者": "Target users / readers",
    "使用场景": "Use cases",
    "每行一个场景。": "One use case per line.",
    "解决的痛点": "Pain points addressed",
    "每行一个痛点。": "One pain point per line.",
    "02 · 规划与设计 / PLAN": "02 · Planning & design",
    "规划设计": "Planning & design",
    "产品形态、架构、实现路径、关键取舍…": "Product form, architecture, implementation path, key trade-offs…",
    "提醒与自检设置已保存": "Reminder and scan settings saved",
    "收工整理设置": "Wrap-up review settings",
    "REVIEW CADENCE / 提醒与周期": "REVIEW CADENCE / Reminders and schedule",
    "保存设置并立即弹出整理确认框，便于测试": "Save settings and open the review confirmation dialog immediately for testing",
    "预览收工提醒": "Preview wrap-up reminder",
    "保存设置": "Save settings",
    "自动归档交付物": "Auto-archive deliverables",
    "每天触发时间": "Daily trigger time",
    "时区：{0}。到点后会先弹窗询问，不会未经确认直接整理。": "Time zone: {0}. At the scheduled time, a dialog will ask first; no review runs without confirmation.",
    "整理周期（天）": "Review interval (days)",
    "可选 1、3、7 天，或 1–30 的自定义天数。": "Choose 1, 3, or 7 days, or a custom interval from 1 to 30 days.",
    "每 {0} 日": "Every {0} days",
    "自定义整理周期天数": "Custom review interval in days",
    "天": "Days",
    "启用收工整理提醒": "Enable wrap-up review reminders",
    "到点弹出对话框，由你决定现在整理、稍后提醒或跳过。": "At the scheduled time, a dialog lets you review now, remind me later, or skip.",
    "启动时自检对话": "Scan conversations at startup",
    "登录 DSH 后静默扫描变化的对话；新候选出现时再弹窗。": "After signing in to DSH, silently scan conversations for changes; show a dialog only when new candidates appear.",
    "新候选自动弹窗": "Auto-open dialog for new candidates",
    "关闭后候选仍会显示在侧栏「待确认候选」，由你手动打开。": "When off, candidates still appear under “Pending candidates” in the sidebar for you to open manually.",
    "默认每 1 日在 21:30 询问一次。若到点时 DSH 没打开，下次打开会补问；稍后提醒固定延后 1 小时。跳过本轮会按周期排下一次。": "By default, you are prompted once every day at 21:30. If DSH is not open at that time, you will be prompted on next launch. Remind me later always delays by 1 hour. Skipping this round schedules the next one at the set interval.",
    "版本号格式应为 v0.1.0 / v1.2 / v2.0.0-beta.1": "Version format should be v0.1.0 / v1.2 / v2.0.0-beta.1",
    "版本 {0} 已更新": "Release {0} updated",
    "版本 {0} 已登记": "Version {0} registered",
    "编辑版本 {0}": "Edit version {0}",
    "登记一个项目版本": "Register a project version",
    "RELEASE / 版本线": "RELEASE / Release line",
    "保存版本": "Save version",
    "版本号": "Version",
    "版本名称": "Version name",
    "例如：首个可用版本": "e.g. First usable version",
    "版本状态": "Version status",
    "日期": "Date",
    "开发阶段快照": "Development stage snapshot",
    "内容发布阶段快照": "Content publication stage snapshot",
    "版本链接": "Version link",
    "GitHub Release / Demo / 发布页 URL": "GitHub Release / Demo / release page URL",
    "变更与验收说明": "Changes and validation notes",
    "这个版本交付了什么、通过了哪些验证、还遗留什么？": "What does this version deliver, what validation did it pass, and what remains?",
    "保存后设为当前版本": "Set as current version after saving",
    "只记录历史版本": "Record as historical version only",
    "请填写发布的名称": "Enter a publication name",
    "发布记录已更新": "Publication updated",
    "已登记发布记录": "Publication registered",
    "登记平台发布": "Register platform publication",
    "DISTRIBUTION / 已发布到哪": "DISTRIBUTION / Where it was published",
    "保存发布记录": "Save publication",
    "发布平台": "Platform",
    "其他 / 自定义渠道": "Other / Custom channel",
    "自定义平台名称": "Custom platform name",
    "例如：LinkedIn": "e.g. LinkedIn",
    "发布的名称 / 标题": "Publication name / title",
    "该平台实际使用的名称": "Name used on the platform",
    "内容形态": "Content format",
    "发布状态": "Publication status",
    "发布链接": "Publication link",
    "发布日期": "Publication date",
    "账号 / 栏目": "Account / Column",
    "例如：个人号 / 专栏": "e.g. Personal account / Column",
    "关联内容作品": "Link Content works",
    "不关联 / 直接发布": "No link / Publish directly",
    "发布时的版本、反馈、数据或注意事项…": "Version, feedback, metrics, or notes at publication…",
    "请填写内容作品标题": "Enter a Content works title",
    "版本号格式应为 v0.1 / v1.0.0": "Version must be formatted as v0.1 / v1.0.0",
    "更新到 {0}": "Update to {0}",
    "手动登记内容作品": "Register Content works manually",
    "内容作品已更新并记录版本": "Content works updated and version recorded",
    "内容作品已登记": "Content works registered",
    "编辑内容作品 / 记录新版本": "Edit Content works / Record new version",
    "登记内容作品": "Register Content works",
    "修改版本号并保存会自动追加一条版本历史；同一版本再次编辑会更新该版本的说明。DSH 对话里产出的作品可点「扫描 DSH 对话产物」自动归档。": "Changing the version number and saving automatically adds a version history entry; editing the same version again updates its notes. Works created in DSH conversations can be archived automatically with \"Scan DSH conversation outputs\".",
    "保存作品": "Save work",
    "作品标题": "Work title",
    "例如：从对话到交付：项目工作台复盘": "e.g. From conversation to delivery: Project workbench retrospective",
    "作品类型": "Work type",
    "生产工作流": "Production workflow",
    "当前阶段": "Current stage",
    "来源对话（可选）": "Source conversation (optional)",
    "不关联 DSH 对话 / 外部工具作品": "No DSH conversation / External tool work",
    "主 · ": "Main · ",
    "分支 · ": "Branch · ",
    "产物路径 / 链接": "Output path / link",
    "本地文件路径或外部工具链接": "Local file path or external tool link",
    "版本说明 / 备注": "Version notes / remarks",
    "这一版做了什么、主题是什么、发在哪…": "What this version does, its topic, and where it was published…",
    "请填写难点标题": "Enter a challenge title",
    "难点记录已更新": "Challenge updated",
    "已添加难点记录": "Challenge added",
    "编辑难点 / 风险": "Edit challenge / risk",
    "添加难点 / 风险": "Add challenge / risk",
    "保存难点": "Save challenge",
    "难点 / 风险标题": "Challenge / risk title",
    "一句话说清楚卡在哪里": "Describe the blocker in one sentence",
    "严重程度": "Severity",
    "状态": "Status",
    "详细说明 / 影响": "Details / impact",
    "现象、影响、已经尝试过什么、下一步怎么验证…": "Symptoms, impact, what has been tried, and how to validate next…",
    "请填写里程碑标题": "Enter a milestone title",
    "里程碑已更新": "Milestone updated",
    "已添加里程碑": "Milestone added",
    "添加里程碑": "Add milestone",
    "保存里程碑": "Save milestone",
    "里程碑标题": "Milestone title",
    "例如：P1 核心功能验收通过": "e.g. P1 core features accepted",
    "目标日期（可选）": "Target date (optional)",
    "说明": "Description",
    "验收口径、依赖或备注…": "Acceptance criteria, dependencies, or notes…",
    "请至少填写名称或链接": "Enter at least a name or link",
    "未命名素材": "Untitled asset",
    "素材链接已更新": "Asset link updated",
    "已添加素材链接": "Asset link added",
    "编辑链接 / 素材": "Edit link / asset",
    "保存素材": "Save asset",
    "显示名称": "Display name",
    "例如：GitHub 仓库 / 设计稿 / Demo 视频": "e.g. GitHub repo / Design file / Demo video",
    "本地文件": "Local file",
    "链接 URL": "Link URL",
    "本地路径": "Local path",
    "C:\\… 或相对路径": "C:\\… or a relative path",
    "这是什么、为什么重要…": "What it is and why it matters…",
    "已关联 {0} 个对话": "{0} conversations linked",
    "关联对话与分支": "Link conversations and branches",
    "从已自检的 DSH 对话中选择。归档对话也可以加入；关联只建立项目索引，不会重新激活原对话，也不会改动原对话。": "Select from scanned DSH conversations. Archived conversations can also be added; linking only creates a project index entry and will not reactivate or modify the original conversation.",
    "已选 {0} 个对话": "{0} conversations selected",
    "关联中…": "Linking…",
    "加入项目": "Add to project",
    "搜索对话标题、工作区、cwd 或 session id…": "Search conversation titles, workspaces, cwd, or session id…",
    "搜索待关联对话": "Search conversations to link",
    "对话自检仍在进行，请稍后再看。": "Conversation scan is still in progress. Check again later.",
    "没有可添加的对话。所有已知对话都已关联，或没有匹配搜索。": "No conversations to add. All known conversations are already linked, or none match your search.",
    "未归属工作区": "Unassigned workspace",
    "{0} · {1} 条 · {2} · {3}": "{0} · {1} messages · {2} · {3}",
    "项目已归档；可以在「已归档」类目继续查看与管理": "Project archived. You can still view and manage it under \"Archived\".",
    "把这个项目归档？": "Archive this project?",
    "ARCHIVE / 保留记录": "ARCHIVE / Keep the record",
    "先不归档": "Not now",
    "「{0}」会进入独立的「已归档」类目。": "\"{0}\" will move to the separate \"Archived\" category.",
    "所有档案字段、版本、内容作品、发布记录与历史都会保留；": "All project record fields, versions, Content works, Publications, and history are preserved;",
    "关联对话的标题、版本与线索继续留在工作台，即使原对话已在 DSH 中归档不可见；": "Linked conversation titles, versions, and clues remain in the workbench even if the original conversation is archived and hidden in DSH;",
    "不会自动整理这个项目，但你可以随时点「恢复项目」再继续推进。": "This project will not be reviewed automatically, but you can click \"Restore project\" at any time to continue.",
    "；同时从对话归档了 {0} 个内容作品": "; {0} Content works also archived from conversations",
    "「{0}」已登记为项目{1}": "\"{0}\" registered as a project{1}",
    "，并从 DSH 对话归档 {0} 个内容作品": ", and archived {0} Content works from DSH conversations",
    "已登记 {0} 个项目{1}": "Registered {0} project(s){1}",
    "{0} 个已登记，{1} 个失败；失败的候选已保留，可重试。": "{0} registered, {1} failed. Failed candidates were kept so you can retry.",
    "对话自检：这些值得做项目管理吗？": "Conversation scan: Are these worth managing as projects?",
    "CONVERSATION SELF-CHECK / 待确认候选": "CONVERSATION SCAN / Pending candidates",
    "工作台只根据本地可解释信号找出候选，不会自动登记。逐项确认是否建立项目档案，以及是否开启自动内容更新；标题可先直接改。": "The workbench finds candidates using only local, explainable signals and never registers them automatically. For each candidate, confirm whether to create a project record and enable automatic content updates; you can edit the title directly first.",
    "共 {0} 个待确认 · 已勾选自动更新 {1} 个": "{0} pending · {1} with auto-update selected",
    "稍后处理": "Handle later",
    "正在逐个登记…": "Registering one by one…",
    "全部登记（按当前勾选）": "Register all (as selected)",
    "高置信 = 标题 / 工作区明确标注开发项目，或同时出现构建意图与交付产物；中等置信可能是原型、工作流或内容资产，建议你快速复核。": "High confidence = Title / workspace clearly identifies a development project, or both build intent and a deliverable are present; medium confidence may be a prototype, workflow, or content asset, so a quick review is recommended.",
    "新对话自检中 {0}/{1}": "Scanning new conversations {0}/{1}",
    "当前没有待确认候选。": "No pending candidates.",
    "高置信": "High confidence",
    "可复核": "Review recommended",
    "登记后的项目名称": "Project name after registration",
    "更多分支已包含在本次登记中": "Additional branches are included in this registration",
    "登记后开启自动内容更新": "Enable automatic content updates after registration",
    "处理中…": "Processing…",
    "暂不登记": "Don't register",
    "登记中…": "Registering…",
    "登记并开启自动更新": "Register and enable auto-update",
    "仅登记": "Register only",
    "整理周期已改为每 {0} 日": "Review cycle changed to every {0} days",
    "今天收工前，整理一下项目近况吗？": "Review project Status before wrapping up today?",
    "DAILY REVIEW / 收工整理": "DAILY REVIEW / Wrap-up review",
    "计划时间 {0}。只在你点击「现在整理」后，才会读取关联对话的新增内容并更新开启自动更新的项目。": "Scheduled for {0}. New content from linked conversations is read, and auto-updating projects are updated, only after you click \"Review now\".",
    "稍后提醒（1 小时）": "Remind me later (1 hour)",
    "跳过本轮": "Skip this round",
    "现在整理": "Review now",
    "本次会整理": "Will be reviewed",
    "{0} 个项目": "{0} projects",
    "当前没有「推进中 + 自动内容更新开启」的项目。确认整理只会完成这一轮提醒，不改动任何档案。": "No projects are currently in progress with auto content updates enabled. Confirming this review will only complete this reminder round without changing any records.",
    "{0} · 自 {1} 起的新增内容": "{0} · New content since {1}",
    "还有 {0} 个项目…": "{0} more projects…",
    "整理周期 / CADENCE": "Review cadence / CADENCE",
    "调整整理周期": "Adjust review cadence",
    "自定义周期天数": "Custom cadence in days",
    "自动整理只会：更新当前近况；追加明确的下一步、难点与版本；归档 DSH 对话中新出现的博文 / 视频 / 动画作品。它不会改动你的初衷、规划设计、开发阶段，也不会删除任何东西。确认后的结果可整次撤销。": "Auto review only: updates current Status; appends explicit next steps, blockers, and versions; archives new blog posts / videos / animations found in DSH conversations. It won't change your original intent, design plan, or development stage, and won't delete anything. Confirmed results can be undone as a whole.",
    "模型整理": "Model review",
    "本地摘录": "Local excerpts",
    "无新增": "No new content",
    "读取失败": "Read failed",
    "模型 + 本地": "Model + local",
    "整理": "Review",
    "已撤销本次整理": "This review was undone",
    "收工整理完成": "Wrap-up review complete",
    "近况整理完成": "Status review complete",
    "确认后的自动更新已写入项目档案。每一项变更都有记录；若之后没有手动改过这个项目，可以整次撤销。": "The confirmed auto-update has been written to the project record. Every change is logged; if the project hasn't been manually edited since, the whole update can be undone.",
    "已于 {0} 撤销": "Undone on {0}",
    "撤销会恢复到这次整理之前；被后续编辑过的项目会跳过": "Undo restores the state before this review; projects edited since will be skipped",
    "撤销中…": "Undoing…",
    "撤销这次整理": "Undo this review",
    "去工作台查看": "View in workbench",
    "SCHEDULED / 收工确认": "SCHEDULED / Wrap-up confirmation",
    "MANUAL / 手动整理": "MANUAL / Manual review",
    "已整理 {0} 个项目近况": "Updated Status for {0} projects",
    "这次没有可整理的项目": "No projects to review this time",
    "本次摘要使用本地摘录模式；没有用模型生成摘要。": "This run used local excerpt mode for summaries; no model was used for the summary.",
    "本次使用当前 DSH 默认模型完成摘要与更新。": "This run used the current DSH default model for summaries and updates.",
    "详见每个项目的说明。": "See each project's notes for details.",
    "提醒 / WARNINGS": "Reminders / WARNINGS",
    "没有项目被纳入自动整理。请确认项目处于「推进中」并且已开启「自动内容更新」，或在下一次整理时选择手动归档。": "No projects were included in auto review. Make sure projects are in progress with auto content updates enabled, or choose manual archiving in the next review.",
    "建议阶段 → {0}": "Suggested stage → {0}",
    "读取 {0} 个有关联新增内容的对话，共 {1} 条新消息。": "Read {0} conversations with related new content, {1} new messages in total.",
    "关闭通知": "Dismiss",
    "项目工作台": "Project workbench",
    "战略": "Strategy",
    "澄清产品哲学、需求演化、竞争定位与成功标准，由人拍板「该不该做」。": "Clarify product philosophy, evolving needs, competitive positioning, and success criteria; a human decides whether to do it.",
    "定义": "Definition",
    "收敛 proposal：做给谁、解决什么、边界在哪、怎么算成功；由人签字。": "Converge the proposal: who it's for, what it solves, where the boundaries are, and what counts as success; a human signs off.",
    "SDD 实现": "SDD implementation",
    "照 spec 做出可运行产物 + 通过的 spec 校验；一个 feature 一个会话。": "Build a runnable artifact from the spec plus passing spec checks; one feature per session.",
    "验证": "Validation",
    "独立 review + fixture 验收；由人最终验收并决定发布、退回或继续迭代。": "Independent review + fixture acceptance; a human gives final acceptance and decides to publish, send back, or keep iterating.",
    "发布": "Publish",
    "已发布": "Published",
    "某个版本已经对外发布，开始收集反馈并维护。": "A version has been released publicly; feedback collection and maintenance begin.",
    "维护": "Maintenance",
    "维护中": "Maintaining",
    "围绕已发布版本持续修复、迭代与沉淀下一版本。": "Keep fixing and iterating on the released version and laying groundwork for the next version.",
    "未启动": "Not started",
    "尚未开始整理对外内容。": "Haven't started preparing public content yet.",
    "文本整理": "Text preparation",
    "把项目过程与结果整理为可发布文字、脚本或说明。": "Turn the project process and results into publishable text, scripts, or documentation.",
    "GitHub 更新": "GitHub update",
    "README、Release、代码与示例已经更新。": "README, Release, code, and examples have been updated.",
    "Grok Bot 工作流": "Grok Bot workflow",
    "进入 Grok Bot 的选题 / 拆解 / 审稿 / 再分发流程。": "Enter the Grok Bot topic selection / breakdown / review / redistribution workflow.",
    "发布准备": "Publish preparation",
    "标题、简介、封面、标签、素材与发布许可已齐备。": "Title, summary, cover, tags, assets, and publishing permission are ready.",
    "至少一个平台已经正式发布。": "Published officially on at least one platform.",
    "复盘沉淀": "Retrospective",
    "已回收数据、记录经验，并迭代下一轮内容。": "Data collected, lessons recorded, and the next content round iterated.",
    "代码 / 开源项目": "Code / Open source project",
    "DSH 插件": "DSH plugin",
    "Skill / 技能": "Skill",
    "App / 应用": "App",
    "工作流 / 自动化": "Workflow / Automation",
    "视频 / 动画": "Video / Animation",
    "博文 / 报告": "Blog post / Report",
    "设计 / 原型": "Design / Prototype",
    "调研 / 研究": "Research / Study",
    "其他可发布内容": "Other publishable content",
    "暂停": "Paused",
    "计划中": "Planned",
    "开发中": "In development",
    "验证中": "Validating",
    "已废弃": "Deprecated",
    "草稿": "Draft",
    "待审核": "Pending review",
    "已排期": "Scheduled",
    "观察中": "Monitoring",
    "已解决": "Resolved",
    "代码社区": "Code communities",
    "GitHub 做主库，国内做镜像；一次 Release 多处同步。": "GitHub as the main repo, domestic mirrors; one Release synced to multiple places.",
    "技术博文": "Tech blogs",
    "分层投入：掘金 / 少数派 / InfoQ 认真写，其余可同步。": "Tiered effort: write carefully for Juejin / Sspai / InfoQ; cross-post the rest.",
    "AI 垂直社区": "AI niche communities",
    "偏好能点开就跑的 Demo、Notebook 与 Skill。": "Prefers Demos, Notebooks, and Skills that run straight out of the box.",
    "视频社区": "Video communities",
    "B 站长片做深，其他平台做竖屏拆条与分发。": "Deep long-form videos on Bilibili; vertical clips and distribution on other platforms.",
    "其他 / 自定义": "Other / Custom",
    "未列出的渠道可自行填写。": "Add any channels not listed here.",
    "主仓库 · Release · Star 主指标": "Main repo · Release · Stars as key metric",
    "国内访问 · 中文用户 · 仓库镜像": "Access from China · Chinese users · Repository mirror",
    "国产 AI / Agent / Demo 主场": "Home turf for domestic AI / Agent / Demo",
    "高可信度补充 · 竞赛 / 科研 / AI Infra": "High-credibility supplement · Competitions / Research / AI Infra",
    "极狐 GitLab": "JiHu GitLab",
    "边缘选项 · 企业 DevOps": "Peripheral option · Enterprise DevOps",
    "OpenI 启智": "OpenI Qizhi",
    "可选 · AI 开源与算力": "Optional · AI open source and compute",
    "稀土掘金": "Juejin",
    "复刻日志主力 · 工程问题 → 实验 → 数据": "Main venue for reproduction logs · Engineering problem → experiment → data",
    "少数派": "Sspai",
    "第一人称体验与工作流精品": "First-person experiences and polished workflow pieces",
    "InfoQ 中文站": "InfoQ China",
    "季度精选 · 架构权衡与工程案例": "Quarterly picks · Architecture trade-offs and engineering cases",
    "微信公众号": "WeChat Official Account",
    "自有深度读者 · 完整叙事与沉淀": "Owned depth audience · Full narratives and evergreen pieces",
    "知乎": "Zhihu",
    "搜索问答 · 长文主力": "Search & Q&A · Main venue for long-form posts",
    "开源中国 OSCHINA": "OSCHINA",
    "每次 Release 发项目动态": "Post project updates with every Release",
    "腾讯云开发者社区": "Tencent Cloud Developer Community",
    "云上实践 · 真实使用场景": "Cloud practice · Real-world usage scenarios",
    "阿里云开发者社区": "Alibaba Cloud Developer Community",
    "通义 / 百炼 / 云原生实践": "Tongyi / Bailian / Cloud-native practice",
    "华为云开发者社区": "Huawei Cloud Developer Community",
    "昇腾 / 鸿蒙 / 行业 AI": "Ascend / HarmonyOS / Industry AI",
    "教程 · SEO · 归档，可同步": "Tutorials · SEO · Archive, suitable for cross-posting",
    "51CTO 博客": "51CTO Blog",
    "实用教程与运维安全，可同步": "Practical tutorials and Ops security, suitable for cross-posting",
    "SegmentFault 思否": "SegmentFault",
    "回答具体技术问题": "Answer specific technical questions",
    "「分享创造」收集真实反馈": "Gather real feedback in 'Share and Create'",
    "微博": "Weibo",
    "短观点 · 发布 · 热点": "Short takes · Releases · Hot topics",
    "博客园": "Cnblogs",
    "暂观察，不作为主阵地": "Watch for now; not a main channel",
    "ModelScope 魔搭": "ModelScope",
    "可体验 Demo / Notebook / Skill": "Experiential Demos / Notebooks / Skills",
    "照着做就能用的工作流与 Agent 教程": "Follow-along workflows and Agent tutorials",
    "B 站": "Bilibili",
    "主要视频阵地 · 8–20 分钟深度片": "Main video channel · 8–20 minute in-depth videos",
    "抖音": "Douyin",
    "曝光入口 · 30–90 秒竖屏拆条": "Discovery entry · 30–90 second vertical clips",
    "小红书": "Xiaohongshu",
    "3:4 封面 · 清单 · 工具流 · 前后对比": "3:4 covers · Lists · Tool flows · Before/after comparisons",
    "视频号": "WeChat Channels",
    "微信熟人与职场关系 · 导流公众号": "WeChat friends and work networks · Funnel to Official Account",
    "快手": "Kuaishou",
    "较低受众层级的 AI 工具教学": "AI tool tutorials for less technical audiences",
    "西瓜视频": "Xigua Video",
    "顺手同步已有中长视频": "Cross-post existing mid- to long-form videos",
    "好看视频": "Haokan Video",
    "文章 / 博文": "Article / Blog post",
    "代码仓库 / Release": "Code repository / Release",
    "短帖 / 动态": "Short post / Update",
    "JS 包发布 · 版本与安装入口": "JavaScript package registry · versions and install entry",
    "新增 {0} 个内容作品": "Added {0} content work(s)",
    "新增 {0} 个版本": "Added {0} release(s)",
    "新增 {0} 条发布记录": "Added {0} publication(s)",
    "新增 {0} 条资料素材": "Added {0} asset(s)",
    "没有发现新的内容作品或发布线索": "No new content works or release clues found",
    "项目工作台已自动归档交付物，仍可手动调整；此开关只影响无需模型的确定性索引，不改变收工整理。": "Project workbench automatically archives deliverables, and you can still edit them manually. This switch only controls model-free deterministic indexing, not wrap-up review.",
    "用当前模型复核「待归类」产出": "Use the current model to review unfiled outputs",
    "只对自动条目中置信不足的产出调用当前 DSH 默认模型；模型仍不确定的留在「待归类」。关闭时完全按本地规则分类，不产生模型调用；开启后在下次整理时生效。": "Only outputs in auto-generated entries that did not clear the local confidence bar are sent to the current DSH default model; items the model is still unsure about stay in Needs classification. When off, classification is fully local with no model call; when on, it runs at the next review.",
    "归纳在 DSH 对话里产出的博文、视频、动画、幻灯片与卡片，并按版本记录。Grok Bot 或其他工具的作品可手动登记，工作台不猜测外部结果。Codes, npm packages, releases and docs are recorded under Releases, Publications and Assets.": "Summarizes articles, videos, animations, slides and cards delivered in DSH conversations, with version history. Works from Grok Bot or other tools can be registered manually. Code repositories, npm packages, releases and docs are tracked under Releases, Publications and Assets.",
    "归纳在 DSH 对话里产出的博文、视频、动画、幻灯片与卡片，并按版本记录。Grok Bot 或其他工具的作品可手动登记，工作台不猜测外部结果。 Codes, npm packages, releases and docs are recorded under Releases, Publications and Assets.": "Summarizes articles, videos, animations, slides and cards delivered in DSH conversations, with version history. Works from Grok Bot or other tools can be registered manually. Code repositories, npm packages, releases and docs are tracked under Releases, Publications and Assets.",
    "PROJECT FOLDERS / 项目搜索文件夹": "PROJECT FOLDERS / Project folders",
    "搜索用户指定的文件夹": "Search folders you choose",
    "把项目资料所在的文件夹加进来，工作台会递归扫描其中与项目相关的文件，并自动归入「环节产出」。": "Add folders that hold project materials; the workbench recursively scans them for project-related files and files them under Stage outputs.",
    "扫描文件夹": "Scan folders",
    "扫描中…": "Scanning…",
    "输入文件夹绝对路径，例如 D:/资料/项目文档": "Enter an absolute folder path, e.g. D:/docs/project",
    "添加并扫描": "Add and scan",
    "还没有添加搜索文件夹。添加后，这里会列出扫描范围和最近一次扫描结果。": "No search folders yet. Once added, the scanned scope and latest results appear here.",
    "无法扫描：{0}": "Cannot scan: {0}",
    "{0} 个匹配 / 已检查 {1} 个文件": "{0} matched / {1} files checked",
    "移除": "Remove",
    "移除这个搜索文件夹": "Remove this search folder",
    "已移除搜索文件夹；已归档的文件链接保留": "Search folder removed; existing file links are kept",
    "请先填写或粘贴文件夹的绝对路径": "Enter or paste an absolute folder path first",
    "这个文件夹已在项目的搜索列表中": "This folder is already in the project's search list",
    "已添加文件夹，但该项目使用手工维护的环节产出，未自动写入": "Folder added, but this project's stage outputs are manually curated; nothing was written automatically",
    "已添加文件夹，并发现 {0} 个新文件": "Folder added; found {0} new file(s)",
    "该项目使用手工维护的环节产出，扫描结果未写入": "This project's stage outputs are manually curated; scan results were not written",
    "扫描完成：检查 {0} 个文件，匹配 {1} 个，新增 {2} 个": "Scan complete: checked {0}, matched {1}, added {2} new",
    "最近扫描 {0} · 检查 {1} 个文件 · 匹配 {2} 个 · 新增 {3} 个": "Last scan {0} · {1} files checked · {2} matched · {3} new",
    " · 已达到单次扫描上限（300 个文件）": " · single-scan limit reached (300 files)",
    "匹配规则：优先使用环节产出配置里的 match 规则；没有配置时按项目名称/标签匹配文件名或子目录名，与项目同名的文件夹内支持文件全部纳入。跳过隐藏目录、依赖/缓存/版本库和符号链接；单个项目单次最多纳入 300 个相关文件。": "Matching: the stage-output `match` rule takes priority; without one, a file is included when its name or a subfolder name matches the project name/tags, and all supported files inside a project-named folder are included. Hidden folders, dependencies/caches/version-control folders and symlinks are skipped; at most 300 related files are added per project per scan.",
    "默认搜索文件夹（所有项目）": "Default search folders (all projects)",
    "每行一个绝对路径。这里的文件夹会为所有项目的名称/标签匹配自动扫描；项目专用文件夹请在项目详情的「环节产出」页添加。": "One absolute path per line. These folders are scanned for name/tag matches for every project; add project-specific folders from the Stage outputs tab.",
    "添加失败": "Failed to add",
    "扫描失败": "Scan failed",
    "移除失败": "Failed to remove",
    "重新扫描项目搜索文件夹": "Rescan the project's search folders",
    "搜索文件夹绝对路径": "Absolute path of the search folder",
    "添加中…": "Adding…",
    "已自动发现、但尚未唯一匹配到环节的新文档；点击文件标题选择要归入的环节，也可直接打开查看。误入的文档可点右侧删除，移除后下次搜索不再收入。": "New documents discovered but not uniquely matched to a stage; click the document title to choose a stage, or open to view. Use the delete button on the right to remove unwanted entries; removed entries will not be re-imported by future searches.",
    "点击选择要归入的环节": "Click to choose a stage",
    "选择归入环节": "Choose a stage",
    "ASSIGN OUTPUT / 待归入": "ASSIGN OUTPUT / Pending",
    "把「{0}」归入哪个环节？": "Which stage should “{0}” be filed under?",
    "未命名文档": "Untitled document",
    "这个项目还没有可归入的环节。": "This project has no stages to file into yet.",
    "{0} 项产出": "{0} outputs",
    "归入中…": "Filing…",
    "归入失败": "Failed to file",
    "已归入「{0}」": "Filed under “{0}”",
    "只会记录到工作台状态，不会改写你的 outputs.v1.json。": "This is stored in workbench state only; your outputs.v1.json is not rewritten.",
    "双击已归入文档的标题，可以重新选择它所属的环节。": "Double-click an already-filed document's title to choose a different stage.",
    "双击重新选择所属环节": "Double-click to choose a different stage",
    "重新选择所属环节": "Choose a different stage",
    "REASSIGN OUTPUT / 已归入": "REASSIGN OUTPUT / Filed",
    "把「{0}」从「{1}」改归到哪个环节？": "Move “{0}” from “{1}” to which stage?",
    "当前": "Current",
    "已改归「{0}」": "Moved to “{0}”",
    "仍在「{0}」": "Still in “{0}”",
    "移除并忽略（下次不再收入）": "Remove and ignore (won't be re-imported)",
    "移除中…": "Removing…",
    "已移除「{0}」，后续搜索不再收入": "Removed “{0}”; future searches will not re-import it",
    "双击环节名称可编辑；拖动左侧把手调整顺序，右侧可删除，页面底部可添加新环节。": "Double-click a stage name to edit it; drag the handle on the left to reorder stages, use the trash button on the right to delete a stage, or add a new stage at the bottom.",
    "拖动调整环节顺序": "Drag to reorder stages",
    "已调整环节顺序": "Stage order updated",
    "调整顺序失败": "Failed to reorder stages",
    "环节名称": "Stage name",
    "删除环节": "Delete stage",
    "删除中…": "Deleting…",
    "删除失败": "Delete failed",
    "添加环节": "Add stage",
    "新环节名称": "New stage name",
    "请输入环节名称": "Please enter a stage name",
    "缺少要删除的环节": "Missing stage to delete",
    "环节已重命名为「{0}」": "Stage renamed to “{0}”",
    "已添加环节「{0}」": "Added stage “{0}”",
    "已删除环节「{0}」": "Deleted stage “{0}”",
    "已删除环节「{0}」，其中 {1} 项产出已移至待归入": "Deleted stage “{0}”; {1} outputs moved to pending",
    "选择文件夹…": "Choose folder…",
    "选择中…": "Choosing…",
    "打开系统文件夹选择框": "Open the system folder picker",
    "无法打开文件夹选择框": "Unable to open the folder picker",
    "当前系统无法打开文件夹选择框，请直接填写绝对路径": "The folder picker is unavailable on this system; please enter the absolute path directly.",
    "输入文件夹绝对路径，或点击「选择文件夹」": "Enter an absolute folder path, or click “Choose folder”"
}

    let ACTIVE_LOCALE = (function () {
      try {
        const docLang = typeof document !== 'undefined' && document.documentElement ? document.documentElement.lang : ''
        const navLang = typeof navigator !== 'undefined' && navigator.language ? navigator.language : ''
        return String(docLang || navLang || 'zh')
      } catch { return 'zh' }
    })()

    function isZhLocale() { return /^zh(?:[-_]|$)/i.test(String(ACTIVE_LOCALE || '')) }
    function interpolateUi(template, values) {
      return String(template).replace(/\{(\d+)\}/g, (match, index) => {
        const value = values[Number(index)]
        return value === undefined || value === null ? match : String(value)
      })
    }
    function translateUi(key) {
      if (isZhLocale()) return key
      const hit = Object.prototype.hasOwnProperty.call(EN_UI, key) ? EN_UI[key] : undefined
      return typeof hit === 'string' ? hit : key
    }
    function T(first, ...values) {
      if (Array.isArray(first) && Object.prototype.hasOwnProperty.call(first, 'raw')) {
        let key = ''
        for (let index = 0; index < first.length; index += 1) {
          key += first[index]
          if (index < values.length) key += '{' + index + '}'
        }
        return interpolateUi(translateUi(key), values)
      }
      const key = String(first ?? '')
      const translated = translateUi(key)
      return values.length ? interpolateUi(translated, values) : translated
    }
    function localizeCatalog(value) {
      if (typeof value === 'string') {
        if (isZhLocale()) return value
        return Object.prototype.hasOwnProperty.call(EN_UI, value) && typeof EN_UI[value] === 'string' ? EN_UI[value] : value
      }
      if (Array.isArray(value)) return value.map(localizeCatalog)
      if (value && typeof value === 'object') {
        const out = {}
        for (const key of Object.keys(value)) out[key] = localizeCatalog(value[key])
        return out
      }
      return value
    }

    const CSS = String.raw`
.pw-app,.pw-modal-root,.pw-overlay-host {
  --pw-paper: var(--dsw-alias-bg-base, #fafaf8);
  --pw-surface: var(--dsw-alias-bg-layer-1, #f1f1ed);
  --pw-surface-2: var(--dsw-alias-bg-layer-2, #e7e7e2);
  --pw-overlay: var(--dsw-alias-bg-overlay, #ffffff);
  --pw-ink: var(--dsw-alias-label-primary, #0a0a0b);
  --pw-muted: var(--dsw-alias-label-secondary, #5f6065);
  --pw-line: var(--dsw-alias-border-l1, rgba(10,10,11,.12));
  --pw-line-strong: var(--dsw-alias-border-l2, rgba(10,10,11,.25));
  --pw-accent: var(--dsw-alias-brand-primary, #002fa7);
  --pw-accent-ink: #002fa7;
  --pw-on-accent: #fafaf8;
  --pw-danger: var(--dsw-alias-state-error-primary, #b3261e);
  --pw-warning: var(--dsw-alias-state-warn-primary, #9b5b00);
  --pw-success: var(--dsw-alias-state-success-primary, #16643d);
  --pw-sans: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif;
  --pw-serif: "Noto Serif SC", "Source Han Serif SC", "Songti SC", Georgia, serif;
  --pw-mono: "JetBrains Mono", "Cascadia Mono", "SFMono-Regular", Consolas, monospace;
  --pw-ghost: color-mix(in srgb, var(--pw-ink) 9%, transparent);
  --pw-hover: color-mix(in srgb, var(--pw-ink) 6%, transparent);
  --pw-soft-accent: color-mix(in srgb, var(--pw-accent) 11%, var(--pw-paper));
}
.pw-app *,.pw-modal-root *,.pw-overlay-host * { box-sizing: border-box; }
.pw-app button,.pw-app input,.pw-app textarea,.pw-app select,
.pw-modal-root button,.pw-modal-root input,.pw-modal-root textarea,.pw-modal-root select { font: inherit; }
.pw-app button,.pw-modal-root button { cursor: pointer; }
.pw-app :focus-visible,.pw-modal-root :focus-visible { outline: 2px solid var(--pw-accent); outline-offset: 2px; }
.pw-app { height: 100%; min-height: 0; display: flex; flex-direction: column; overflow: hidden; background: var(--pw-paper); color: var(--pw-ink); font-family: var(--pw-sans); font-size: 14px; line-height: 1.55; letter-spacing: 0; }
.pw-top { flex: none; padding: 18px 28px 0; border-bottom: 2px solid var(--pw-ink); background: var(--pw-paper); }
.pw-mast { display: flex; align-items: center; justify-content: space-between; gap: 16px; font-family: var(--pw-mono); font-size: 10.5px; font-weight: 600; letter-spacing: .12em; text-transform: uppercase; color: var(--pw-muted); }
.pw-mast b { color: var(--pw-ink); font-weight: 700; }
.pw-mast-right { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; justify-content: flex-end; }
.pw-hero { display: grid; grid-template-columns: minmax(0,1.2fr) minmax(300px,.8fr); gap: 28px; align-items: end; padding: 22px 0 20px; }
.pw-kicker { margin: 0 0 8px; font-family: var(--pw-mono); font-size: 10.5px; font-weight: 600; letter-spacing: .16em; text-transform: uppercase; color: var(--pw-accent); }
.pw-hero h1 { margin: 0; font-family: var(--pw-sans); font-size: clamp(34px, 4.2vw, 58px); font-weight: 250; line-height: .98; letter-spacing: -.045em; }
.pw-hero h1 span { display: inline-block; margin-left: .18em; font-family: var(--pw-serif); font-weight: 500; letter-spacing: -.02em; }
.pw-hero-sub { margin: 14px 0 0; max-width: 34em; color: var(--pw-muted); font-size: 13.5px; line-height: 1.65; }
.pw-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; align-self: stretch; }
.pw-stat { min-height: 96px; padding: 13px 13px 11px; background: var(--pw-surface); display: flex; flex-direction: column; justify-content: space-between; }
.pw-stat:first-child { background: var(--pw-accent); color: var(--pw-on-accent); }
.pw-stat:first-child .pw-stat-k { color: color-mix(in srgb, var(--pw-on-accent) 72%, transparent); }
.pw-stat-n { font-family: var(--pw-mono); font-weight: 800; font-size: 33px; line-height: 1; letter-spacing: -.05em; font-variant-numeric: tabular-nums; }
.pw-stat-k { font-family: var(--pw-mono); font-size: 9.5px; text-transform: uppercase; letter-spacing: .1em; color: var(--pw-muted); line-height: 1.4; }
.pw-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 11px 0 13px; flex-wrap: wrap; }
.pw-toolbar-group { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.pw-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 32px; padding: 6px 12px; border: 0; border-radius: 0; background: var(--pw-surface); color: var(--pw-ink); font-size: 12.5px; font-weight: 550; line-height: 1.2; white-space: nowrap; transition: background .14s ease, color .14s ease, transform .14s ease; }
.pw-btn:hover { background: var(--pw-surface-2); }
.pw-btn:active { transform: translateY(1px); }
.pw-btn:disabled { opacity: .48; cursor: not-allowed; transform: none; }
.pw-btn--primary { background: var(--pw-ink); color: var(--pw-paper); }
.pw-btn--primary:hover { background: color-mix(in srgb, var(--pw-ink) 84%, var(--pw-accent)); }
.pw-btn--accent { background: var(--pw-accent); color: var(--pw-on-accent); }
.pw-btn--accent:hover { background: color-mix(in srgb, var(--pw-accent) 86%, var(--pw-ink)); }
.pw-btn--ghost { background: transparent; color: var(--pw-muted); }
.pw-btn--ghost:hover { background: var(--pw-surface); color: var(--pw-ink); }
.pw-btn--danger { background: transparent; color: var(--pw-danger); }
.pw-btn--danger:hover { background: color-mix(in srgb, var(--pw-danger) 11%, var(--pw-paper)); }
.pw-btn--sm { min-height: 26px; padding: 4px 8px; font-size: 11px; }
.pw-btn--icon { width: 30px; min-height: 30px; padding: 0; }
.pw-btn--square { min-height: 28px; padding: 5px 8px; font-family: var(--pw-mono); font-size: 10px; letter-spacing: .04em; }
.pw-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; padding: 0 5px; background: var(--pw-accent); color: var(--pw-on-accent); font-family: var(--pw-mono); font-size: 10px; font-weight: 700; line-height: 1; }
.pw-badge.is-dark { background: var(--pw-ink); color: var(--pw-paper); }
.pw-layout { flex: 1; min-height: 0; display: grid; grid-template-columns: 304px minmax(0,1fr); }
.pw-rail { min-height: 0; display: flex; flex-direction: column; padding: 15px 12px 12px; background: var(--pw-surface); overflow: hidden; }
.pw-rail-head { display: flex; justify-content: space-between; align-items: baseline; padding: 2px 7px 9px; font-family: var(--pw-mono); font-size: 10px; letter-spacing: .12em; text-transform: uppercase; color: var(--pw-muted); }
.pw-rail-head b { color: var(--pw-ink); font-weight: 700; }
.pw-filters { display: flex; gap: 3px; padding: 0 4px 8px; flex-wrap: wrap; }
.pw-filter { border: 0; background: transparent; color: var(--pw-muted); padding: 5px 7px; font-size: 11.5px; font-weight: 550; }
.pw-filter:hover { background: var(--pw-hover); color: var(--pw-ink); }
.pw-filter.is-active { background: var(--pw-ink); color: var(--pw-paper); }
.pw-search { position: relative; margin: 0 4px 10px; }
.pw-search input { width: 100%; min-height: 31px; padding: 6px 9px 6px 28px; border: 0; border-radius: 0; background: var(--pw-paper); color: var(--pw-ink); font-size: 12px; outline: none; }
.pw-search input:focus { box-shadow: inset 0 -2px 0 var(--pw-accent); }
.pw-search svg { position: absolute; left: 8px; top: 8px; color: var(--pw-muted); pointer-events: none; }
.pw-project-list { flex: 1; min-height: 0; overflow: auto; padding: 0 2px 10px; display: flex; flex-direction: column; gap: 2px; }
.pw-project-row { width: 100%; display: grid; grid-template-columns: 44px minmax(0,1fr); gap: 8px; align-items: start; padding: 10px 8px; border: 0; border-radius: 0; background: transparent; color: var(--pw-ink); text-align: left; }
.pw-project-row:hover { background: var(--pw-hover); }
.pw-project-row.is-active { background: var(--pw-ink); color: var(--pw-paper); }
.pw-project-no { font-family: var(--pw-mono); font-size: 19px; font-weight: 800; line-height: 1.05; letter-spacing: -.05em; color: var(--pw-ghost); font-variant-numeric: tabular-nums; }
.pw-project-row.is-active .pw-project-no { color: var(--pw-accent); }
.pw-project-text { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.pw-project-name { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12.5px; font-weight: 600; }
.pw-project-meta { display: flex; align-items: center; gap: 5px; overflow: hidden; color: var(--pw-muted); font-family: var(--pw-mono); font-size: 9.5px; line-height: 1.2; white-space: nowrap; }
.pw-project-row.is-active .pw-project-meta { color: color-mix(in srgb, var(--pw-paper) 68%, transparent); }
.pw-empty-rail { padding: 22px 10px; color: var(--pw-muted); font-size: 12px; line-height: 1.65; }
.pw-rail-foot { flex: none; padding: 8px 2px 0; }
.pw-cand-callout { width: 100%; border: 0; background: var(--pw-soft-accent); color: var(--pw-ink); text-align: left; padding: 11px 12px; display: flex; flex-direction: column; gap: 4px; }
.pw-cand-callout:hover { background: color-mix(in srgb, var(--pw-accent) 17%, var(--pw-paper)); }
.pw-cand-callout .pw-cand-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-family: var(--pw-mono); font-size: 10px; letter-spacing: .05em; }
.pw-cand-callout strong { font-size: 12.5px; font-weight: 650; }
.pw-cand-callout small { color: var(--pw-muted); font-size: 11px; line-height: 1.45; }
.pw-main { min-width: 0; min-height: 0; overflow: auto; background: var(--pw-paper); }
.pw-main-empty { min-height: 100%; display: flex; flex-direction: column; justify-content: center; align-items: flex-start; padding: 58px 8vw; }
.pw-main-empty .pw-big-ghost { font-size: clamp(78px, 14vw, 220px); font-weight: 850; line-height: .72; letter-spacing: -.08em; color: var(--pw-ghost); margin-bottom: 28px; }
.pw-main-empty h2 { margin: 0 0 12px; font-size: clamp(26px, 3vw, 44px); font-weight: 300; line-height: 1.05; letter-spacing: -.035em; }
.pw-main-empty p { margin: 0 0 22px; max-width: 34em; color: var(--pw-muted); font-size: 14px; line-height: 1.8; }
.pw-project-head { padding: 24px 30px 0; max-width: 1180px; }
.pw-project-kicker { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; font-family: var(--pw-mono); font-size: 10px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; color: var(--pw-muted); }
.pw-project-title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-top: 9px; }
.pw-project-title { margin: 0; font-size: clamp(26px, 3.1vw, 43px); font-weight: 300; line-height: 1.08; letter-spacing: -.035em; text-wrap: balance; }
.pw-project-actions { display: flex; gap: 6px; align-items: center; flex: none; padding-top: 5px; flex-wrap: wrap; justify-content: flex-end; }
.pw-project-summary { margin: 12px 0 0; max-width: 47em; font-size: 13.5px; line-height: 1.75; color: var(--pw-muted); }
.pw-inline-editable { cursor: text; border-radius: 2px; transition: background .15s ease, box-shadow .15s ease; }
.pw-inline-editable:hover { background: color-mix(in srgb, var(--pw-accent) 9%, transparent); box-shadow: 0 0 0 1px color-mix(in srgb, var(--pw-accent) 28%, transparent); }
.pw-inline-editable.is-placeholder { opacity: .78; }
.pw-inline-editor { display: block; box-sizing: border-box; width: 100%; max-width: 47em; font: inherit; line-height: inherit; letter-spacing: inherit; color: var(--pw-ink); background: var(--pw-paper); border: 1px solid var(--pw-accent); border-radius: 2px; padding: 5px 7px; resize: vertical; box-shadow: 0 0 0 2px color-mix(in srgb, var(--pw-accent) 16%, transparent); }
.pw-inline-editor:focus { outline: none; }
.pw-inline-editor.is-multiline { min-height: 76px; }
.pw-status-copy .pw-inline-editor { max-width: none; }
.pw-archive-banner { margin-top: 15px; padding: 11px 14px; background: var(--pw-surface); display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 12px; color: var(--pw-muted); }
.pw-archive-banner b { color: var(--pw-ink); font-weight: 650; }
.pw-status-callout { margin-top: 16px; padding: 15px 17px 14px; background: var(--pw-surface); display: grid; grid-template-columns: 52px minmax(0,1fr); gap: 12px; }
.pw-status-rail { display: flex; flex-direction: column; gap: 3px; align-items: flex-start; padding-top: 2px; }
.pw-status-rail span:first-child { width: 18px; height: 18px; background: var(--pw-accent); display: block; }
.pw-status-rail span:last-child { font-family: var(--pw-mono); font-size: 9px; line-height: 1.5; letter-spacing: .1em; text-transform: uppercase; color: var(--pw-muted); }
.pw-status-copy { min-width: 0; }
.pw-status-copy p { margin: 0; font-size: 14.5px; line-height: 1.65; font-weight: 450; }
.pw-status-copy small { display: block; margin-top: 6px; color: var(--pw-muted); font-family: var(--pw-mono); font-size: 9.5px; letter-spacing: .03em; }
.pw-stage-wrap { margin-top: 17px; }
.pw-stagebar { display: flex; flex-wrap: wrap; gap: 4px; }
.pw-stage-btn { border: 0; border-radius: 0; background: var(--pw-surface); color: var(--pw-muted); display: flex; align-items: baseline; gap: 7px; padding: 7px 11px; font-size: 12px; line-height: 1.1; }
.pw-stage-btn b { font-family: var(--pw-mono); font-size: 11px; font-weight: 750; letter-spacing: -.02em; }
.pw-stage-btn:hover { background: var(--pw-surface-2); color: var(--pw-ink); }
.pw-stage-btn.is-done { background: var(--pw-ink); color: var(--pw-paper); }
.pw-stage-btn.is-active { background: var(--pw-accent); color: var(--pw-on-accent); }
.pw-stage-desc { margin: 7px 0 0; color: var(--pw-muted); font-size: 11.5px; line-height: 1.6; }
.pw-tabs { display: flex; align-items: center; gap: 3px; overflow-x: auto; margin-top: 19px; padding: 1px 30px 0; max-width: 1180px; }
.pw-tab { flex: none; border: 0; border-radius: 0; background: transparent; color: var(--pw-muted); padding: 10px 13px 9px; font-size: 12.5px; font-weight: 560; white-space: nowrap; }
.pw-tab:hover { color: var(--pw-ink); background: var(--pw-hover); }
.pw-tab.is-active { background: var(--pw-ink); color: var(--pw-paper); }
.pw-tab em { font-family: var(--pw-mono); font-style: normal; font-size: 10px; opacity: .72; margin-left: 5px; }
.pw-content { padding: 22px 30px 64px; max-width: 1180px; }
.pw-busy { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; padding: 9px 12px; background: var(--pw-ink); color: var(--pw-paper); font-family: var(--pw-mono); font-size: 10.5px; letter-spacing: .04em; }
.pw-spinner { width: 12px; height: 12px; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: pw-spin .8s linear infinite; flex: none; }
@keyframes pw-spin { to { transform: rotate(360deg); } }
.pw-section { display: grid; grid-template-columns: 58px minmax(0,1fr); gap: 14px; margin: 0 0 31px; }
.pw-section-no { font-family: var(--pw-mono); font-weight: 800; font-size: 47px; line-height: .82; letter-spacing: -.075em; color: var(--pw-ghost); padding-top: 2px; user-select: none; font-variant-numeric: tabular-nums; }
.pw-section-head { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
.pw-section-head h3 { margin: 0; font-size: 18px; font-weight: 540; letter-spacing: -.015em; }
.pw-section-head .pw-sec-en { font-family: var(--pw-mono); font-size: 9.5px; letter-spacing: .1em; text-transform: uppercase; color: var(--pw-muted); }
.pw-section-head .pw-sec-line { flex: 1; min-width: 18px; height: 1px; background: var(--pw-line); opacity: .75; }
.pw-link-btn { border: 0; background: transparent; color: var(--pw-accent); padding: 2px 4px; font-family: var(--pw-mono); font-size: 10px; font-weight: 700; letter-spacing: .04em; }
.pw-link-btn:hover { background: var(--pw-soft-accent); }
.pw-link-btn.is-muted { color: var(--pw-muted); }
.pw-prose { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 14px; line-height: 1.78; }
.pw-prose.is-large { font-size: 16px; line-height: 1.68; max-width: 44em; }
.pw-quote { margin: 0; max-width: 47em; padding: 3px 0 3px 17px; border-left: 3px solid var(--pw-accent); font-size: 20px; font-weight: 310; line-height: 1.55; letter-spacing: -.01em; white-space: pre-wrap; overflow-wrap: anywhere; }
.pw-empty-copy { margin: 0; color: var(--pw-muted); font-size: 12.5px; line-height: 1.7; }
.pw-meta-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 10px; margin-top: 14px; }
.pw-meta-block { padding: 12px 14px; background: var(--pw-surface); }
.pw-meta-block.is-empty { background: transparent; border-left: 2px solid var(--pw-line); }
.pw-meta-k { display: block; margin-bottom: 4px; font-family: var(--pw-mono); font-size: 9px; font-weight: 650; letter-spacing: .11em; text-transform: uppercase; color: var(--pw-muted); }
.pw-meta-v { margin: 0; font-size: 12.5px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.pw-grid-2 { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; }
.pw-grid-3 { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 12px; }
.pw-card { min-width: 0; padding: 14px 16px; background: var(--pw-surface); }
.pw-card--ink { background: var(--pw-ink); color: var(--pw-paper); }
.pw-card--accent { background: var(--pw-accent); color: var(--pw-on-accent); }
.pw-card-k { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin-bottom: 9px; font-family: var(--pw-mono); font-size: 9.5px; font-weight: 650; letter-spacing: .1em; text-transform: uppercase; color: var(--pw-muted); }
.pw-card--ink .pw-card-k,.pw-card--accent .pw-card-k { color: color-mix(in srgb, currentColor 70%, transparent); }
.pw-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.pw-list li { position: relative; padding-left: 14px; font-size: 12.5px; line-height: 1.62; overflow-wrap: anywhere; }
.pw-list li::before { content: ""; position: absolute; left: 0; top: .63em; width: 5px; height: 5px; background: var(--pw-accent); }
.pw-list.is-plain li { padding-left: 0; }
.pw-list.is-plain li::before { display: none; }
.pw-list.is-inverse li::before { background: currentColor; }
.pw-inline-facts { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-top: 12px; font-family: var(--pw-mono); font-size: 10px; color: var(--pw-muted); }
.pw-inline-facts b { color: var(--pw-ink); font-weight: 650; }
.pw-plan-body { display: grid; grid-template-columns: minmax(0,1.3fr) minmax(0,.7fr); gap: 16px; }
.pw-scope-stack { display: flex; flex-direction: column; gap: 12px; }
.pw-milestones { display: flex; flex-direction: column; gap: 5px; margin-top: 12px; }
.pw-milestone { display: grid; grid-template-columns: 22px minmax(0,1fr) auto; gap: 8px; align-items: start; padding: 8px 10px; background: var(--pw-surface); }
.pw-milestone.is-done .pw-milestone-title { color: var(--pw-muted); text-decoration: line-through; }
.pw-step-toggle { width: 18px; height: 18px; padding: 0; border: 0; background: var(--pw-paper); color: var(--pw-ink); font-family: var(--pw-mono); font-size: 10px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; margin-top: 1px; }
.pw-milestone.is-done .pw-step-toggle { background: var(--pw-success); color: #fff; }
.pw-milestone.is-doing .pw-step-toggle { background: var(--pw-accent); color: var(--pw-on-accent); }
.pw-milestone-title { font-size: 12.5px; font-weight: 560; }
.pw-milestone-meta { display: block; color: var(--pw-muted); font-size: 11px; line-height: 1.55; margin-top: 2px; }
.pw-row-actions { display: inline-flex; align-items: center; gap: 2px; flex: none; }
.pw-issue { padding: 11px 13px; background: var(--pw-surface); display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 8px; align-items: start; }
.pw-issue + .pw-issue { margin-top: 7px; }
.pw-issue.is-resolved { opacity: .62; }
.pw-issue-title { margin: 0 0 4px; font-size: 12.5px; font-weight: 600; line-height: 1.5; display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.pw-issue-detail { margin: 0; color: var(--pw-muted); font-size: 11.5px; line-height: 1.62; white-space: pre-wrap; overflow-wrap: anywhere; }
.pw-chip { display: inline-flex; align-items: center; min-height: 19px; padding: 2px 6px; border-radius: 0; background: var(--pw-surface-2); color: var(--pw-ink); font-family: var(--pw-mono); font-size: 9px; font-weight: 650; line-height: 1.2; letter-spacing: .02em; white-space: nowrap; }
.pw-chip--ink { background: var(--pw-ink); color: var(--pw-paper); }
.pw-chip--accent { background: var(--pw-accent); color: var(--pw-on-accent); }
.pw-chip--muted { background: transparent; color: var(--pw-muted); padding-left: 0; padding-right: 0; }
.pw-chip--warn { background: color-mix(in srgb, var(--pw-warning) 15%, var(--pw-paper)); color: var(--pw-warning); }
.pw-chip--danger { background: color-mix(in srgb, var(--pw-danger) 14%, var(--pw-paper)); color: var(--pw-danger); }
.pw-chip--success { background: color-mix(in srgb, var(--pw-success) 14%, var(--pw-paper)); color: var(--pw-success); }
.pw-next-head { display: flex; gap: 7px; margin-bottom: 9px; }
.pw-next-head input { flex: 1; min-width: 0; }
.pw-next-row { display: flex; align-items: flex-start; gap: 9px; padding: 8px 0; }
.pw-next-row + .pw-next-row { border-top: 1px solid var(--pw-line); }
.pw-check { appearance: none; -webkit-appearance: none; flex: none; width: 17px; height: 17px; margin: 1px 0 0; border: 1px solid var(--pw-line-strong); border-radius: 0; background: transparent; display: inline-grid; place-content: center; color: var(--pw-on-accent); }
.pw-check::before { content: "✓"; font-size: 11px; line-height: 1; transform: scale(0); }
.pw-check:checked { background: var(--pw-success); border-color: var(--pw-success); }
.pw-check:checked::before { transform: scale(1); }
.pw-next-row span { flex: 1; font-size: 12.5px; line-height: 1.55; }
.pw-next-row span.is-done { text-decoration: line-through; color: var(--pw-muted); }
.pw-journal { display: flex; flex-direction: column; gap: 11px; }
.pw-journal-item { display: grid; grid-template-columns: 104px minmax(0,1fr); gap: 12px; padding-bottom: 12px; }
.pw-journal-item + .pw-journal-item { border-top: 1px solid var(--pw-line); padding-top: 12px; }
.pw-journal-meta { font-family: var(--pw-mono); font-size: 9.5px; line-height: 1.65; color: var(--pw-muted); }
.pw-journal-summary { font-size: 12.5px; line-height: 1.65; }
.pw-journal-details { margin: 7px 0 0; }
.pw-input,.pw-textarea,.pw-select { width: 100%; border: 0; border-radius: 0; background: var(--pw-paper); color: var(--pw-ink); padding: 8px 10px; font-size: 12.5px; line-height: 1.5; box-shadow: inset 0 0 0 1px var(--pw-line); outline: none; min-height: 34px; }
.pw-textarea { resize: vertical; min-height: 84px; }
.pw-select { appearance: auto; }
.pw-input:focus,.pw-textarea:focus,.pw-select:focus { box-shadow: inset 0 0 0 2px var(--pw-accent); }
.pw-input::placeholder,.pw-textarea::placeholder { color: color-mix(in srgb, var(--pw-muted) 65%, transparent); }
.pw-field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.pw-field > label,.pw-field > .pw-field-label { font-family: var(--pw-mono); font-size: 9.5px; font-weight: 650; letter-spacing: .07em; text-transform: uppercase; color: var(--pw-muted); }
.pw-field small { color: var(--pw-muted); font-size: 11px; line-height: 1.5; }
.pw-form-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; }
.pw-form-grid .is-full { grid-column: 1 / -1; }
.pw-form-section { margin: 18px 0 10px; padding-top: 2px; font-family: var(--pw-mono); font-size: 10px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--pw-accent); }
.pw-switch { display: inline-flex; align-items: center; gap: 7px; border: 0; padding: 0; background: transparent; color: var(--pw-ink); font-size: 11.5px; font-weight: 550; }
.pw-switch-track { position: relative; width: 29px; height: 16px; border-radius: 999px; background: var(--pw-surface-2); transition: background .15s; flex: none; }
.pw-switch-track i { position: absolute; top: 2px; left: 2px; width: 12px; height: 12px; border-radius: 50%; background: var(--pw-paper); transition: transform .15s; box-shadow: 0 1px 2px rgba(0,0,0,.18); }
.pw-switch[aria-checked="true"] .pw-switch-track { background: var(--pw-accent); }
.pw-switch[aria-checked="true"] .pw-switch-track i { transform: translateX(13px); }
.pw-pill-row { display: flex; gap: 4px; flex-wrap: wrap; }
.pw-pill { border: 0; background: var(--pw-surface); color: var(--pw-muted); padding: 5px 9px; font-size: 11px; font-weight: 560; }
.pw-pill:hover { background: var(--pw-surface-2); color: var(--pw-ink); }
.pw-pill.is-active { background: var(--pw-ink); color: var(--pw-paper); }
.pw-table-like { display: flex; flex-direction: column; gap: 5px; }
.pw-row-card { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 12px; align-items: start; padding: 12px 13px; background: var(--pw-surface); }
.pw-row-title { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; margin: 0; font-size: 13px; font-weight: 620; line-height: 1.5; }
.pw-row-sub { margin: 5px 0 0; color: var(--pw-muted); font-size: 11.5px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.pw-row-note { margin: 5px 0 0; color: var(--pw-muted); font-family: var(--pw-mono); font-size: 9.5px; line-height: 1.6; }
.pw-version-hero { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 16px; align-items: end; padding: 20px 22px; background: var(--pw-ink); color: var(--pw-paper); margin-bottom: 20px; }
.pw-version-hero .pw-kicker { color: var(--pw-paper); opacity: .65; margin-bottom: 8px; }
.pw-version-hero strong { display: block; font-family: var(--pw-mono); font-size: clamp(38px,5vw,70px); line-height: .96; font-weight: 800; letter-spacing: -.06em; }
.pw-version-hero p { margin: 9px 0 0; font-size: 12px; color: color-mix(in srgb, var(--pw-paper) 65%, transparent); }
.pw-version-hero .pw-actions-col { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
.pw-version-hero .pw-btn { background: var(--pw-paper); color: var(--pw-ink); }
.pw-version-hero .pw-btn:hover { background: var(--pw-surface-2); }
.pw-stepper { display: flex; flex-wrap: wrap; gap: 3px; margin-bottom: 6px; }
.pw-step { flex: 1 1 105px; min-width: 0; position: relative; border: 0; border-radius: 0; padding: 10px 11px 10px 13px; background: var(--pw-surface); color: var(--pw-muted); text-align: left; display: flex; flex-direction: column; gap: 4px; }
.pw-step:hover { background: var(--pw-surface-2); color: var(--pw-ink); }
.pw-step b { font-family: var(--pw-mono); font-size: 11px; font-weight: 750; }
.pw-step span { font-size: 11px; font-weight: 580; }
.pw-step em { font-style: normal; font-family: var(--pw-mono); font-size: 9px; opacity: .68; }
.pw-step.is-done { background: var(--pw-ink); color: var(--pw-paper); }
.pw-step.is-active { background: var(--pw-accent); color: var(--pw-on-accent); }
.pw-step.is-active span { font-weight: 700; }
.pw-step-desc { margin: 0 0 19px; color: var(--pw-muted); font-size: 11.5px; line-height: 1.6; }
.pw-subhead { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; margin: 23px 0 10px; }
.pw-subhead h3 { margin: 0; font-size: 16px; font-weight: 560; letter-spacing: -.01em; }
.pw-subhead p { margin: 4px 0 0; color: var(--pw-muted); font-size: 11.5px; line-height: 1.65; max-width: 46em; }
.pw-production { background: var(--pw-surface); padding: 15px 16px; display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 12px; }
.pw-production + .pw-production { margin-top: 7px; }
.pw-production-k { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 8px; }
.pw-production h4 { margin: 0; font-size: 15px; font-weight: 560; line-height: 1.45; }
.pw-production-notes { margin: 8px 0 0; color: var(--pw-muted); font-size: 11.5px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.pw-production-foot { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; margin-top: 10px; color: var(--pw-muted); font-family: var(--pw-mono); font-size: 9.5px; line-height: 1.5; }
.pw-version-mini { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 10px; }
.pw-version-mini span { padding: 3px 6px; background: var(--pw-paper); font-family: var(--pw-mono); font-size: 9px; color: var(--pw-muted); }
.pw-details { margin: 20px 0 0; background: var(--pw-surface); }
.pw-details > summary { cursor: pointer; padding: 11px 13px; font-size: 12.5px; font-weight: 600; list-style: none; display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.pw-details > summary::-webkit-details-marker { display: none; }
.pw-details > summary::after { content: "＋"; font-family: var(--pw-mono); font-size: 12px; color: var(--pw-muted); }
.pw-details[open] > summary::after { content: "－"; }
.pw-details-body { padding: 0 13px 14px; }
.pw-platform-group { margin-top: 11px; }
.pw-platform-group h5 { margin: 0 0 6px; font-family: var(--pw-mono); font-size: 9.5px; letter-spacing: .08em; text-transform: uppercase; color: var(--pw-muted); display: flex; gap: 7px; align-items: baseline; }
.pw-platform-group h5 b { color: var(--pw-ink); font-family: var(--pw-sans); letter-spacing: 0; font-size: 12px; }
.pw-platform-list { display: flex; flex-wrap: wrap; gap: 4px; }
.pw-platform-pill { display: inline-flex; align-items: center; gap: 5px; padding: 4px 6px; background: var(--pw-paper); color: var(--pw-ink); font-size: 10.5px; }
.pw-platform-pill em { font-style: normal; font-family: var(--pw-mono); font-size: 8.5px; color: var(--pw-muted); }
.pw-session-row { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 12px; align-items: start; padding: 11px 13px; background: var(--pw-surface); }
.pw-session-row + .pw-session-row { margin-top: 5px; }
.pw-session-title { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; font-size: 12.5px; font-weight: 600; line-height: 1.55; }
.pw-session-meta { margin-top: 4px; color: var(--pw-muted); font-family: var(--pw-mono); font-size: 9.5px; overflow-wrap: anywhere; line-height: 1.55; }
.pw-inline-add { display: flex; gap: 5px; margin-bottom: 9px; }
.pw-inline-add .pw-input { min-height: 31px; padding: 5px 8px; font-size: 12px; }
.pw-footnote { margin: 16px 0 0; color: var(--pw-muted); font-size: 11px; line-height: 1.65; }
.pw-divider-space { height: 17px; }
.pw-modal-root { position: relative; z-index: 1300; font-family: var(--pw-sans); }
.pw-overlay-host { pointer-events: none; }
.pw-backdrop, .pw-toast { pointer-events: auto; }
.pw-backdrop { position: fixed; inset: 0; z-index: 1300; display: flex; align-items: center; justify-content: center; padding: 22px; background: rgba(5, 8, 16, .56); backdrop-filter: blur(3px); overflow: auto; }
.pw-modal { width: min(690px, 100%); max-height: calc(100vh - 44px); display: flex; flex-direction: column; background: var(--pw-paper); color: var(--pw-ink); box-shadow: 0 28px 100px rgba(0,0,0,.36); border-radius: 0; }
.pw-modal--wide { width: min(920px, 100%); }
.pw-modal--xl { width: min(1080px, 100%); }
.pw-modal--compact { width: min(520px, 100%); }
.pw-modal-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 21px 24px 13px; flex: none; }
.pw-modal-kicker { margin: 0 0 6px; font-family: var(--pw-mono); font-size: 9.5px; font-weight: 700; letter-spacing: .13em; text-transform: uppercase; color: var(--pw-accent); }
.pw-modal-head h2 { margin: 0; font-size: clamp(23px, 2.4vw, 32px); font-weight: 320; line-height: 1.12; letter-spacing: -.035em; }
.pw-modal-head p { margin: 7px 0 0; color: var(--pw-muted); font-size: 12.5px; line-height: 1.65; max-width: 45em; }
.pw-modal-close { flex: none; margin-top: -2px; }
.pw-modal-body { padding: 5px 24px 20px; overflow: auto; min-height: 0; }
.pw-modal-foot { flex: none; display: flex; justify-content: flex-end; align-items: center; gap: 8px; flex-wrap: wrap; padding: 13px 24px 18px; background: var(--pw-paper); }
.pw-modal-foot .pw-foot-left { margin-right: auto; color: var(--pw-muted); font-size: 11px; line-height: 1.55; }
.pw-cand-toolbar { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; align-items: center; padding: 0 0 12px; }
.pw-cand-toolbar p { margin: 0; color: var(--pw-muted); font-size: 12px; line-height: 1.65; }
.pw-cand { padding: 15px 16px 14px; background: var(--pw-surface); margin-bottom: 9px; display: grid; grid-template-columns: 54px minmax(0,1fr); gap: 13px; }
.pw-cand-num { font-family: var(--pw-mono); font-size: 33px; font-weight: 800; line-height: .9; letter-spacing: -.07em; color: var(--pw-ghost); }
.pw-cand-main { min-width: 0; }
.pw-cand-tags { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; margin-bottom: 7px; }
.pw-cand-name { width: 100%; border: 0; border-bottom: 1px solid transparent; background: transparent; color: var(--pw-ink); padding: 0 0 3px; font-size: 18px; font-weight: 540; line-height: 1.35; letter-spacing: -.02em; outline: none; }
.pw-cand-name:hover { border-bottom-color: var(--pw-line-strong); }
.pw-cand-name:focus { border-bottom-color: var(--pw-accent); }
.pw-cand-summary { margin: 7px 0 0; color: var(--pw-muted); font-size: 12px; line-height: 1.68; }
.pw-cand-reasons { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px; }
.pw-cand-reasons span { color: var(--pw-muted); font-size: 10.5px; line-height: 1.4; }
.pw-cand-reasons span + span::before { content: "·"; margin-right: 5px; color: var(--pw-accent); }
.pw-cand-sessions { margin: 9px 0 0; padding: 8px 10px; background: var(--pw-paper); display: flex; flex-direction: column; gap: 4px; }
.pw-cand-sessions div { display: flex; gap: 7px; align-items: baseline; font-size: 11px; color: var(--pw-muted); }
.pw-cand-sessions b { color: var(--pw-accent); font-family: var(--pw-mono); font-size: 8.5px; letter-spacing: .04em; flex: none; }
.pw-cand-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 11px; }
.pw-cand-actions .pw-switch { margin-right: auto; }
.pw-review-option { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--pw-line); }
.pw-review-option:last-child { border-bottom: 0; }
.pw-review-option b { font-weight: 580; font-size: 12.5px; }
.pw-review-option span { color: var(--pw-muted); font-family: var(--pw-mono); font-size: 10px; }
.pw-review-hero { padding: 17px 19px; background: var(--pw-ink); color: var(--pw-paper); margin-bottom: 14px; display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 16px; align-items: end; }
.pw-review-hero .pw-kicker { color: var(--pw-on-accent); opacity: .7; }
.pw-review-hero h3 { margin: 0; font-size: 25px; font-weight: 320; letter-spacing: -.03em; line-height: 1.2; }
.pw-review-hero p { margin: 7px 0 0; color: color-mix(in srgb, var(--pw-paper) 68%, transparent); font-size: 12px; line-height: 1.65; }
.pw-review-count { font-family: var(--pw-mono); font-size: 45px; font-weight: 800; letter-spacing: -.07em; line-height: 1; }
.pw-report-item { padding: 14px 15px; background: var(--pw-surface); margin-bottom: 7px; }
.pw-report-item.is-empty { background: transparent; border-left: 2px solid var(--pw-line-strong); }
.pw-report-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 6px; }
.pw-report-head h4 { margin: 0; font-size: 14px; font-weight: 600; }
.pw-report-summary { margin: 0 0 8px; font-size: 12.5px; line-height: 1.68; white-space: pre-wrap; }
.pw-report-changes { display: flex; flex-wrap: wrap; gap: 4px 6px; }
.pw-report-changes span { background: var(--pw-paper); padding: 3px 6px; font-size: 10.5px; color: var(--pw-muted); }
.pw-toast { position: fixed; z-index: 1500; right: 22px; bottom: 22px; max-width: min(430px, calc(100vw - 28px)); padding: 11px 14px; background: var(--pw-ink); color: var(--pw-paper); box-shadow: 0 10px 34px rgba(0,0,0,.25); font-family: var(--pw-sans); font-size: 12px; line-height: 1.6; display: flex; align-items: flex-start; gap: 10px; }
.pw-toast.is-error { background: var(--pw-danger); color: #fff; }
.pw-toast.is-success { background: var(--pw-success); color: #fff; }
.pw-toast button { border: 0; background: transparent; color: inherit; padding: 0; font-size: 16px; line-height: 1.2; }
.pw-pick-list { max-height: 48vh; overflow: auto; display: flex; flex-direction: column; gap: 3px; margin-top: 4px; }
.pw-pick { display: grid; grid-template-columns: 18px minmax(0,1fr); gap: 9px; align-items: start; padding: 9px 10px; background: var(--pw-surface); cursor: pointer; }
.pw-pick:hover { background: var(--pw-surface-2); }
.pw-pick input { margin-top: 3px; accent-color: var(--pw-accent); }
.pw-pick b { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; font-weight: 600; }
.pw-pick small { display: block; margin-top: 3px; color: var(--pw-muted); font-family: var(--pw-mono); font-size: 9.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pw-quick-cadence { display: flex; gap: 5px; align-items: center; flex-wrap: wrap; }
.pw-quick-cadence .pw-input { width: 66px; min-height: 28px; padding: 4px 6px; text-align: center; }
.pw-code { font-family: var(--pw-mono); font-size: 10.5px; overflow-wrap: anywhere; }
.pw-muted { color: var(--pw-muted); }
.pw-mt-8 { margin-top: 8px; }
.pw-mt-12 { margin-top: 12px; }
.pw-w100 { width: 100%; }
@media (max-width: 1080px) {
  .pw-layout { grid-template-columns: 252px minmax(0,1fr); }
  .pw-hero { grid-template-columns: minmax(0,1fr) minmax(260px,.8fr); gap: 16px; }
  .pw-hero h1 { font-size: clamp(32px,4.4vw,48px); }
  .pw-stats { grid-template-columns: repeat(2,1fr); }
  .pw-stat { min-height: 62px; padding: 9px 10px; }
  .pw-stat-n { font-size: 25px; }
}
@media (max-width: 820px) {
  .pw-app { overflow: auto; height: 100%; }
  .pw-top { padding: 15px 17px 0; }
  .pw-hero { grid-template-columns: 1fr; padding: 18px 0 15px; }
  .pw-hero h1 { font-size: 40px; }
  .pw-layout { display: block; overflow: visible; }
  .pw-rail { overflow: visible; padding: 11px 10px; }
  .pw-project-list { max-height: 250px; overflow: auto; }
  .pw-main { overflow: visible; }
  .pw-project-head { padding: 19px 17px 0; }
  .pw-tabs { padding-left: 10px; padding-right: 10px; }
  .pw-content { padding: 17px 17px 52px; }
  .pw-project-title-row { flex-direction: column; gap: 8px; }
  .pw-project-actions { justify-content: flex-start; padding-top: 0; }
  .pw-section { grid-template-columns: 38px minmax(0,1fr); gap: 8px; margin-bottom: 25px; }
  .pw-section-no { font-size: 31px; letter-spacing: -.06em; }
  .pw-grid-2,.pw-grid-3,.pw-plan-body,.pw-meta-grid { grid-template-columns: 1fr; }
  .pw-form-grid { grid-template-columns: 1fr; }
  .pw-modal-root { padding: 0; }
  .pw-backdrop { padding: 10px; align-items: flex-end; }
  .pw-modal { max-height: calc(100vh - 20px); }
  .pw-modal-head { padding: 18px 17px 11px; }
  .pw-modal-body { padding: 4px 17px 16px; }
  .pw-modal-foot { padding: 11px 17px 15px; }
  .pw-cand { grid-template-columns: 36px minmax(0,1fr); gap: 9px; padding: 13px; }
  .pw-cand-num { font-size: 26px; }
  .pw-journal-item { grid-template-columns: 1fr; gap: 5px; }
  .pw-version-hero { grid-template-columns: 1fr; }
  .pw-version-hero .pw-actions-col { align-items: flex-start; }
  .pw-quote { font-size: 17px; }
}
@media (prefers-reduced-motion: reduce) {
  .pw-spinner { animation: none; }
  .pw-btn { transition: none; }
}
`

    const HUB_CSS = String.raw`
  .pw-folders { margin:0 0 18px; padding:14px; border:1px solid var(--pw-line-strong); background:var(--pw-surface); }
  .pw-folders-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; flex-wrap:wrap; }
  .pw-folders-kicker { margin:0 0 4px; font-family:var(--pw-mono); font-size:9px; letter-spacing:.1em; text-transform:uppercase; color:var(--pw-accent); }
  .pw-folders-head h3 { margin:0 0 5px; font-size:15px; font-weight:650; }
  .pw-folders-desc { margin:0; max-width:62em; color:var(--pw-muted); font-size:12px; line-height:1.6; }
  .pw-folders-actions { display:inline-flex; gap:6px; flex-wrap:wrap; }
  .pw-folder-add { display:flex; gap:7px; flex-wrap:wrap; margin-top:12px; }
  .pw-folder-add .pw-input { flex:1 1 280px; min-width:0; }
  .pw-folder-list { list-style:none; margin:10px 0 0; padding:0; display:flex; flex-direction:column; gap:5px; }
  .pw-folder-row { display:flex; align-items:center; gap:9px; padding:8px 10px; background:var(--pw-paper); border:1px solid var(--pw-line); }
  .pw-folder-row > svg { flex:none; color:var(--pw-accent); }
  .pw-folder-text { min-width:0; flex:1; display:flex; flex-direction:column; gap:2px; }
  .pw-folder-path { display:block; overflow-wrap:anywhere; font-family:var(--pw-mono); font-size:11px; color:var(--pw-ink); }
  .pw-folder-status { font-family:var(--pw-mono); font-size:9.5px; letter-spacing:.02em; color:var(--pw-muted); }
  .pw-folder-row .pw-btn { flex:none; }
  .pw-folder-empty { margin:10px 0 0; color:var(--pw-muted); font-size:12px; }
  .pw-folder-last { margin:9px 0 0; font-family:var(--pw-mono); font-size:9.5px; color:var(--pw-muted); }
  .pw-folder-hint { margin:6px 0 0; color:var(--pw-muted); font-size:11px; line-height:1.6; }
  .pw-hub-summary { display:flex; align-items:stretch; gap:1px; border:1px solid var(--pw-line); background:var(--pw-line); margin-bottom:18px; flex-wrap:wrap; }
  .pw-hub-stat { flex:1 1 120px; background:var(--pw-paper); padding:12px 14px; display:flex; align-items:baseline; gap:9px; }
  .pw-hub-stat b { font-family:var(--pw-mono); font-size:24px; font-weight:800; letter-spacing:-.04em; font-variant-numeric:tabular-nums; }
  .pw-hub-stat.is-warn b { color:var(--pw-warning); }
  .pw-hub-stat span { font-family:var(--pw-mono); font-size:9.5px; letter-spacing:.08em; text-transform:uppercase; color:var(--pw-muted); }
  .pw-hub-src { flex:1 1 200px; background:var(--pw-surface); padding:10px 14px; font-family:var(--pw-mono); font-size:9.5px; line-height:1.6; color:var(--pw-muted); display:flex; align-items:center; }
  .pw-hub-stage { margin:0 0 20px; }
  .pw-hub-stage-head { display:flex; align-items:center; gap:9px; flex-wrap:wrap; padding:7px 0 8px; border-bottom:2px solid var(--pw-ink); }
  .pw-hub-num { font-family:var(--pw-mono); font-size:17px; font-weight:800; letter-spacing:-.04em; color:var(--pw-accent); }
  .pw-hub-stage-name { margin:0; font-size:15px; font-weight:650; }
  .pw-hub-count { margin-left:auto; font-family:var(--pw-mono); font-size:9.5px; letter-spacing:.06em; color:var(--pw-muted); }
  .pw-hub-update { display:inline-block; margin-left:6px; padding:1px 5px; background:color-mix(in srgb, var(--pw-warning) 15%, var(--pw-paper)); color:var(--pw-warning); font-family:var(--pw-mono); font-size:9px; font-weight:650; vertical-align:middle; }
  .pw-hub-note { margin:8px 0 10px; color:var(--pw-muted); font-size:12px; line-height:1.6; }
  .pw-hub-empty { margin:10px 0; color:var(--pw-muted); font-size:12px; }
  .pw-hub-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(320px, 1fr)); gap:7px; margin-top:9px; }
  .pw-hub-item { min-width:0; padding:10px 12px; background:var(--pw-surface); display:flex; flex-direction:column; gap:7px; }
  .pw-hub-item-head { display:flex; align-items:flex-start; justify-content:space-between; gap:8px; }
  .pw-hub-item-text { min-width:0; flex:1; }
  .pw-hub-item-title { font-size:12.5px; font-weight:600; line-height:1.45; word-break:break-word; }
  .pw-hub-item-meta { margin-top:3px; display:flex; align-items:center; flex-wrap:wrap; gap:6px; font-family:var(--pw-mono); font-size:9px; letter-spacing:.03em; color:var(--pw-muted); }
  .pw-hub-ftype { font-weight:700; color:var(--pw-accent); }
  .pw-hub-open { flex:none; display:inline-flex; align-items:center; gap:4px; padding:4px 8px; background:var(--pw-ink); color:var(--pw-paper); text-decoration:none; font-family:var(--pw-mono); font-size:9.5px; font-weight:650; white-space:nowrap; }
  .pw-hub-open:hover { background:var(--pw-accent); }
  .pw-hub-item-actions { flex:none; display:flex; align-items:center; gap:5px; }
  .pw-hub-remove { flex:none; display:inline-flex; align-items:center; justify-content:center; min-width:26px; height:26px; padding:0 5px; border:1px solid var(--pw-line); background:var(--pw-paper); color:var(--pw-muted); font-family:var(--pw-mono); font-size:9px; cursor:pointer; }
  .pw-hub-remove:hover:not(:disabled) { border-color:var(--pw-danger); color:var(--pw-danger); }
  .pw-hub-remove:disabled { opacity:.5; cursor:default; }
  .pw-hub-dead { color:var(--pw-danger); font-family:var(--pw-mono); font-size:9.5px; }
  .pw-hub-extra { display:flex; flex-wrap:wrap; gap:4px; align-items:center; }
  .pw-hub-mini { font-family:var(--pw-mono); font-size:9px; color:var(--pw-muted); text-decoration:none; padding:2px 5px; background:var(--pw-paper); border:1px solid var(--pw-line); }
  .pw-hub-mini:hover { color:var(--pw-accent); border-color:var(--pw-accent); }
  .pw-hub-mini.is-dead { opacity:.6; }
  .pw-hub-more { font-family:var(--pw-mono); font-size:9px; color:var(--pw-muted); }
  .pw-hub-pick { display:inline-flex; align-items:center; gap:5px; padding:0; border:0; background:none; color:inherit; font:inherit; text-align:left; cursor:pointer; }
  .pw-hub-pick:hover { color:var(--pw-accent); text-decoration:underline; }
  .pw-hub-pick svg { flex:none; opacity:.65; }
  .pw-hub-reassign { cursor:pointer; }
  .pw-hub-reassign:hover .pw-hub-item-title { color:var(--pw-accent); }
  .pw-hub-reassign-hint { margin: 2px 0 0; }
  .pw-hub-stage-del { flex:none; display:inline-flex; align-items:center; justify-content:center; min-width:24px; height:24px; padding:0 5px; border:1px solid var(--pw-line); background:var(--pw-paper); color:var(--pw-muted); font-family:var(--pw-mono); font-size:9px; cursor:pointer; }
  .pw-hub-stage-del:hover:not(:disabled) { border-color:var(--pw-danger); color:var(--pw-danger); }
  .pw-hub-stage-del:disabled { opacity:.5; cursor:default; }
  .pw-hub-stage-head .pw-inline-editor { max-width:320px; min-height:26px; padding:2px 6px; font-size:14px; }
  .pw-hub-add-stage { margin-top:14px; padding-top:10px; border-top:1px solid var(--pw-line); }
  .pw-hub-add-stage .pw-inline-add { margin-top:8px; max-width:420px; }
  .pw-drag-handle { flex:none; cursor:grab; user-select:none; color:var(--pw-muted); font-family:var(--pw-mono); font-size:11px; line-height:1; padding:2px 3px; letter-spacing:-2px; }
  .pw-drag-handle:hover { color:var(--pw-accent); }
  .pw-drag-handle:active { cursor:grabbing; }
  .pw-hub-stage.is-drag-over, .pw-hm-joint.is-drag-over { outline:2px dashed var(--pw-accent); outline-offset:-2px; }
  .pw-hm-drag { font-size:10px; padding:0 2px; }
  .pw-assign-stage.is-current { border-color:var(--pw-accent); background:var(--pw-soft-accent); }
  .pw-assign-current { padding:1px 5px; background:var(--pw-accent); color:var(--pw-on-accent); font-family:var(--pw-mono); font-size:9px; }
  .pw-assign-list { display:flex; flex-direction:column; gap:6px; }
  .pw-assign-stage { display:flex; align-items:center; gap:10px; width:100%; padding:10px 12px; border:1px solid var(--pw-line); background:var(--pw-paper); color:var(--pw-ink); font:inherit; text-align:left; cursor:pointer; }
  .pw-assign-stage:hover:not(:disabled) { border-color:var(--pw-accent); background:var(--pw-soft-accent); }
  .pw-assign-stage:disabled { opacity:.6; cursor:default; }
  .pw-assign-stage-name { flex:1; font-size:13px; font-weight:600; }
  .pw-assign-stage-meta { font-family:var(--pw-mono); font-size:9.5px; color:var(--pw-muted); }
  .pw-assign-stage-busy { font-family:var(--pw-mono); font-size:9.5px; color:var(--pw-accent); }
  .pw-assign-error { margin:8px 0 0; color:var(--pw-danger); font-size:12px; }
  .pw-assign-hint { margin:10px 0 0; color:var(--pw-muted); font-size:11px; line-height:1.6; }
  .pw-hm-bar { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:10px; color:var(--pw-muted); font-size:11.5px; }
  .pw-hm-actions { display:inline-flex; gap:4px; }
  .pw-hm-actions .pw-hm-add-input { width:150px; min-height:27px; padding:3px 7px; font-size:11px; }
  .pw-hm-joint--stage { cursor:pointer; text-align:left; font:inherit; }
  .pw-hm-joint-head { display:flex; align-items:center; gap:5px; width:100%; }
  .pw-hm-toggle-label { flex:none; white-space:nowrap; }
  .pw-hm-stage-name { flex:1; min-width:0; font-size:12.5px; font-weight:650; line-height:1.35; word-break:break-word; }
  .pw-hm-stage-name.pw-inline-editor { width:auto; min-width:60px; min-height:22px; padding:1px 5px; font-size:12px; }
  .pw-hm-stage-del { flex:none; display:inline-flex; align-items:center; justify-content:center; width:22px; height:22px; padding:0; border:1px solid var(--pw-line); background:var(--pw-paper); color:var(--pw-muted); cursor:pointer; }
  .pw-hm-stage-del:hover:not(:disabled) { border-color:var(--pw-danger); color:var(--pw-danger); }
  .pw-hm-stage-del:disabled { opacity:.5; cursor:default; }
  .pw-hm-stage-del-busy { font-family:var(--pw-mono); font-size:8px; }
  .pw-hm-canvas { overflow:auto; max-height:70vh; padding:16px 14px 20px; background:radial-gradient(var(--pw-line) 1px, transparent 1px) 0 0 / 18px 18px, var(--pw-paper); border:1px solid var(--pw-line); }
  .pw-hm-tree, .pw-hm-twig { display:flex; align-items:center; width:max-content; }
  .pw-hm-root { display:flex; flex-direction:column; gap:4px; width:172px; flex:none; padding:15px 16px; background:var(--pw-ink); color:var(--pw-paper); }
  .pw-hm-root small { font-family:var(--pw-mono); font-size:9px; letter-spacing:.08em; opacity:.62; text-transform:uppercase; }
  .pw-hm-root b { font-size:15px; font-weight:650; line-height:1.35; }
  .pw-hm-fork { display:flex; flex-direction:column; padding-left:26px; position:relative; }
  .pw-hm-fork:before, .pw-hm-limb:after { content:""; position:absolute; top:50%; width:26px; border-top:2px solid var(--pw-line-strong); left:0; }
  .pw-hm-limb { padding:5px 0 5px 26px; position:relative; }
  .pw-hm-limb:before { content:""; position:absolute; left:0; top:0; bottom:0; border-left:2px solid var(--pw-line-strong); }
  .pw-hm-limb:first-child:before { top:50%; }
  .pw-hm-limb:last-child:before { bottom:50%; }
  .pw-hm-joint { display:flex; flex-direction:column; gap:2px; min-width:186px; max-width:216px; padding:7px 10px 7px 12px; border:0; border-left:4px solid var(--pw-accent); background:var(--pw-surface); color:var(--pw-ink); text-align:left; font:inherit; cursor:pointer; }
    .pw-hm-joint:hover { background:var(--pw-surface-2); }
    .pw-hm-joint.is-pending { border-left-color:var(--pw-warning); }
    .pw-hm-joint.is-todo { border-left-color:var(--pw-warning); }
    .pw-hm-joint.is-risk { border-left-color:var(--pw-danger); }
  .pw-hm-joint b { font-size:12.5px; font-weight:650; line-height:1.35; }
  .pw-hm-joint small { font-family:var(--pw-mono); font-size:9px; letter-spacing:.02em; color:var(--pw-muted); line-height:1.4; }
  .pw-hm-sign { color:var(--pw-accent); font-weight:700; }
  .pw-hm-leaf { display:flex; flex-direction:column; gap:2px; width:236px; padding:6px 10px; background:var(--pw-paper); border:1px solid var(--pw-line); color:var(--pw-ink); text-decoration:none; }
  a.pw-hm-leaf:hover, button.pw-hm-leaf:hover { border-color:var(--pw-accent); background:var(--pw-soft-accent); }
  button.pw-hm-leaf { font:inherit; text-align:left; cursor:pointer; }
    .pw-hm-leaf.is-dead { opacity:.65; }
    .pw-hm-leaf.is-static { background:var(--pw-surface); border-style:dashed; }
  .pw-hm-leaf-title { font-size:11.5px; font-weight:550; line-height:1.4; word-break:break-word; }
  .pw-hm-leaf small { font-family:var(--pw-mono); font-size:9px; letter-spacing:.02em; color:var(--pw-muted); }
  .pw-hm-update { display:inline-block; align-self:flex-start; margin-top:2px; padding:1px 5px; background:color-mix(in srgb, var(--pw-warning) 15%, var(--pw-paper)); color:var(--pw-warning); font-family:var(--pw-mono); font-size:9px; font-weight:650; }
  @media (max-width: 720px) { .pw-hub-grid { grid-template-columns:1fr; } .pw-hub-src { display:none; } }
  .pw-asst-intro h3 { margin:0 0 6px; font-size:20px; font-weight:600; letter-spacing:-.01em; }
  .pw-asst-intro p { margin:0; max-width:46em; color:var(--pw-muted); font-size:12.5px; line-height:1.65; }
  .pw-asst-ws { display:flex; flex-wrap:wrap; gap:6px; margin:12px 0; font-family:var(--pw-mono); font-size:9.5px; letter-spacing:.02em; color:var(--pw-muted); }
  .pw-asst-ws span { padding:3px 7px; background:var(--pw-surface); border:1px solid var(--pw-line); }
  .pw-asst-ws b { color:var(--pw-ink); font-weight:650; }
  .pw-asst-box { border:1px solid var(--pw-line-strong); background:var(--pw-surface); padding:14px; max-width:860px; }
  .pw-asst-label { display:block; margin-bottom:7px; font-family:var(--pw-mono); font-size:9.5px; letter-spacing:.1em; text-transform:uppercase; color:var(--pw-muted); }
  .pw-asst-input { width:100%; min-height:116px; resize:vertical; border:1px solid var(--pw-line); background:var(--pw-paper); color:var(--pw-ink); padding:10px 12px; font:inherit; font-size:13px; line-height:1.65; }
  .pw-asst-input:focus { outline:2px solid var(--pw-accent); outline-offset:-1px; border-color:var(--pw-accent); }
  .pw-asst-input::placeholder { color:var(--pw-muted); opacity:.75; }
  .pw-asst-presets { display:flex; flex-wrap:wrap; gap:5px; margin-top:9px; }
  .pw-asst-preset { border:1px solid var(--pw-line); background:var(--pw-paper); color:var(--pw-muted); font-family:var(--pw-mono); font-size:9.5px; letter-spacing:.02em; padding:4px 8px; cursor:pointer; }
  .pw-asst-preset:hover { border-color:var(--pw-accent); color:var(--pw-accent); }
  .pw-asst-actions { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-top:12px; }
  .pw-asst-hint { font-size:10.5px; color:var(--pw-muted); }
  .pw-asst-buttons { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
  .pw-asst-preview { margin-top:11px; font-size:11px; color:var(--pw-muted); }
  .pw-asst-preview summary { cursor:pointer; font-family:var(--pw-mono); font-size:9.5px; letter-spacing:.04em; }
  .pw-asst-preview pre { margin:8px 0 0; max-height:190px; overflow:auto; white-space:pre-wrap; word-break:break-word; background:var(--pw-paper); border:1px solid var(--pw-line); padding:9px 10px; font-family:var(--pw-mono); font-size:10px; line-height:1.6; color:var(--pw-ink); }
  .pw-asst-foot { margin:12px 0 0; max-width:60em; font-size:11px; line-height:1.65; color:var(--pw-muted); }
  .pw-layout.is-chat { grid-template-columns: 304px minmax(0,1fr) clamp(340px, 30vw, 460px); }
  .pw-layout.is-chat-collapsed { grid-template-columns: 304px minmax(0,1fr) 40px; }
  .pw-chat { min-width:0; min-height:0; display:flex; flex-direction:column; background:var(--pw-paper); border-left:2px solid var(--pw-ink); overflow:hidden; }
  .pw-chat-head { flex:none; display:flex; align-items:flex-start; justify-content:space-between; gap:8px; padding:12px 14px 9px; border-bottom:1px solid var(--pw-line); }
  .pw-chat-head-main { min-width:0; }
  .pw-chat-kicker { margin:0 0 4px; font-family:var(--pw-mono); font-size:9px; font-weight:600; letter-spacing:.12em; text-transform:uppercase; color:var(--pw-accent); }
  .pw-chat-title { display:flex; flex-direction:column; gap:1px; min-width:0; }
  .pw-chat-title b { font-size:13px; font-weight:650; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .pw-chat-title span { font-family:var(--pw-mono); font-size:9px; color:var(--pw-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .pw-chat-head-actions { flex:none; display:flex; gap:4px; }
  .pw-chat-mini { display:inline-flex; align-items:center; gap:3px; border:1px solid var(--pw-line); background:var(--pw-surface); color:var(--pw-muted); font-family:var(--pw-mono); font-size:9px; padding:3px 6px; cursor:pointer; white-space:nowrap; }
  .pw-chat-mini:hover { border-color:var(--pw-accent); color:var(--pw-accent); }
  .pw-chat-mini:disabled { opacity:.45; cursor:not-allowed; }
  .pw-chat-sub { flex:none; padding:7px 14px; border-bottom:1px solid var(--pw-line); background:var(--pw-surface); color:var(--pw-muted); font-size:10.5px; line-height:1.55; }
  .pw-chat-body { flex:1; min-height:0; min-width:0; display:flex; flex-direction:column; overflow:hidden; }
  .pw-chat-embed { flex:1; min-height:0; min-width:0; width:100%; height:100%; display:flex; }
  .pw-chat-embed > * { flex:1; min-width:0; min-height:0; }
  .pw-chat-loading, .pw-chat-empty, .pw-chat-error { margin:14px; padding:14px; border:1px solid var(--pw-line); background:var(--pw-surface); color:var(--pw-muted); font-size:12px; line-height:1.65; }
  .pw-chat-error b { display:block; color:var(--pw-danger); font-weight:650; margin-bottom:4px; }
  .pw-chat-error p { margin:0; word-break:break-word; }
  .pw-chat-rail { min-width:0; min-height:0; border-left:2px solid var(--pw-ink); background:var(--pw-surface); display:flex; justify-content:center; padding-top:14px; }
  .pw-chat-expand { width:28px; min-height:150px; display:flex; flex-direction:column; align-items:center; gap:8px; padding:9px 4px; border:1px solid var(--pw-line); background:var(--pw-paper); color:var(--pw-ink); cursor:pointer; font-family:var(--pw-mono); font-size:10px; letter-spacing:.1em; writing-mode:vertical-rl; }
  .pw-chat-expand:hover { border-color:var(--pw-accent); color:var(--pw-accent); }
  .pw-chat-expand-sub { font-size:9px; color:var(--pw-muted); letter-spacing:.02em; max-height:110px; overflow:hidden; }
  @media (max-width: 1180px) {
    .pw-layout.is-chat { grid-template-columns: 252px minmax(0,1fr) clamp(300px, 34vw, 380px); }
    .pw-layout.is-chat-collapsed { grid-template-columns: 252px minmax(0,1fr) 40px; }
  }
  @media (max-width: 820px) {
    .pw-layout.is-chat, .pw-layout.is-chat-collapsed { display:block; }
    .pw-chat { min-height:560px; border-left:0; border-top:2px solid var(--pw-ink); margin-top:14px; }
    .pw-chat-rail { display:none; }
  }
`

    const EMPTY_CATALOG = {
      devStages: [], publishingStages: [], projectTypes: [], projectStatuses: [],
      releaseStatuses: [], publicationStatuses: [], challengeStatuses: [],
      challengeSeverities: [], platformGroups: [], platforms: [], contentTypes: [],
    }

    function iconSvg(paths, size = 17, strokeWidth = 1.7, fill = 'none') {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill, stroke: 'currentColor',
        strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': 'true', focusable: 'false',
      }, paths.map((d, i) => h('path', { key: i, d })))
    }

    const ICONS = {
      plus: ['M12 5v14', 'M5 12h14'],
      close: ['m6 6 12 12', 'M18 6 6 18'],
      edit: ['M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z', 'm13.5 7.5 3 3'],
      search: ['M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Z', 'm15.4 15.4 4.6 4.6'],
      scan: ['M4 8V5a1 1 0 0 1 1-1h3', 'M16 4h3a1 1 0 0 1 1 1v3', 'M20 16v3a1 1 0 0 1-1 1h-3', 'M8 20H5a1 1 0 0 1-1-1v-3', 'M7.5 12h9', 'M12 7.5v9'],
      clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 7v5l3 2'],
      archive: ['M4 7.5h16v12H4z', 'M3 4h18v3.5H3z', 'M9.5 11.5h5'],
      restore: ['M4 11a8 8 0 1 1 2.3 6.1', 'M4 5v6h6'],
      chevron: ['m7 10 5 5 5-5'],
      arrow: ['M5 12h14', 'm14 7 5 5-5 5'],
      external: ['M14 4h6v6', 'M20 4 10 14', 'M18 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5'],
      check: ['m5 12 4.2 4.2L19 6.5'],
      trash: ['M4 7h16', 'M9 7V4h6v3', 'm6.5 7 .8 13h9.4l.8-13', 'M10 11v5', 'M14 11v5'],
      spark: ['M12 3 14 10l7 2-7 2-2 7-2-7-7-2 7-2Z'],
      video: ['M4 6h11v12H4z', 'm15 10 5-3v10l-5-3'],
      article: ['M6 4h9l3 3v13H6z', 'M9 11h6', 'M9 15h6', 'M9 8h3'],
      settings: ['M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z', 'M19 13.5v-3l-2-.7-.6-1.4.9-1.9-2.1-2.1-1.9.9-1.4-.6-.7-2h-3l-.7 2-1.4.6-1.9-.9-2.1 2.1.9 1.9-.6 1.4-2 .7v3l2 .7.6 1.4-.9 1.9 2.1 2.1 1.9-.9 1.4.6.7 2h3l.7-2 1.4-.6 1.9.9 2.1-2.1-.9-1.9.6-1.4Z'],
      download: ['M12 4v11', 'm8 11 4 4 4-4', 'M5 20h14'],
      play: ['m8 5 11 7-11 7Z'],
      folder: ['M3.5 7.5A2.5 2.5 0 0 1 6 5h3l2 2h7a2.5 2.5 0 0 1 2.5 2.5v6A2.5 2.5 0 0 1 18 18H6a2.5 2.5 0 0 1-2.5-2.5Z'],
      alert: ['M12 4 3.5 19h17Z', 'M12 9v4', 'M12 16.5h.01'],
    }

    function Icon({ name, size = 17, strokeWidth = 1.7 }) {
      return iconSvg(ICONS[name] || ICONS.spark, size, strokeWidth)
    }

    function LogoMark({ size = 30 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 32 32', fill: 'none', 'aria-hidden': 'true' },
        h('rect', { x: 3, y: 3, width: 26, height: 26, fill: 'var(--pw-ink)' }),
        h('rect', { x: 8, y: 8, width: 7, height: 7, fill: 'var(--pw-on-accent)' }),
        h('rect', { x: 17, y: 8, width: 7, height: 7, fill: 'var(--pw-accent)' }),
        h('rect', { x: 8, y: 17, width: 7, height: 7, fill: 'var(--pw-accent)' }),
        h('rect', { x: 17, y: 17, width: 7, height: 7, fill: 'var(--pw-on-accent)' }))
    }

    function cx(...items) { return items.filter(Boolean).join(' ') }
    function clip(value, max = 120) {
      const s = String(value ?? '').trim()
      const a = Array.from(s)
      return a.length > max ? a.slice(0, max).join('') + '…' : s
    }
    function localId(prefix) {
      const rand = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`
      return `${prefix}-${rand}`
    }
    function safeArray(value) { return Array.isArray(value) ? value : [] }
    function inputLines(value) { return String(value || '').split(/\n+/).map(s => s.trim()).filter(Boolean) }
    function formatTime(ms, style = 'short') {
      const value = Number(ms) || 0
      if (!value) return '—'
      try {
        if (style === 'date') return new Intl.DateTimeFormat(isZhLocale() ? 'zh-CN' : 'en-US', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(value)
        if (style === 'full') return new Intl.DateTimeFormat(isZhLocale() ? 'zh-CN' : 'en-US', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(value)
        if (style === 'time') return new Intl.DateTimeFormat(isZhLocale() ? 'zh-CN' : 'en-US', { hour: '2-digit', minute: '2-digit', hour12: false }).format(value)
        return new Intl.DateTimeFormat(isZhLocale() ? 'zh-CN' : 'en-US', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(value)
      } catch { return new Date(value).toLocaleString() }
    }
    function todayStamp() {
      const d = new Date()
      const p = n => String(n).padStart(2, '0')
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
    }
    function normalizeVersionUi(value, fallback = 'v0.1.0') {
      let v = String(value || '').trim().replace(/\s+/g, '')
      if (!v) return fallback
      if (/^\d/.test(v)) v = 'v' + v
      v = v.replace(/^[vV]/, 'v')
      return /^v\d+\.\d+(?:\.\d+)?(?:[-+][0-9A-Za-z.-]+)?$/.test(v) ? v : fallback
    }
    function safeHttpUrl(value) {
      try { const u = new URL(String(value || '').trim()); return /^https?:$/.test(u.protocol) ? u.href : '' } catch { return '' }
    }
    // Document nodes carry their real local path. A click posts that path to
    // the same-origin Workbench API; the Host validates it and hands it to the
    // OS default application. No href, no browser window, no intermediate page.
    async function openLocalDocPath(rawPath) {
      const abs = String(rawPath || '').trim()
      if (!abs) return
      try {
        let response = null
        let data = null
        try {
          response = await fetch(`${API}/open-doc`, {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ path: abs }),
          })
          data = await response.json().catch(() => null)
        } catch { /* fall through to the compatibility path below */ }
        if (response && response.ok && data && data.ok) return
        // This build always ships the Host /open-doc route. Report the real
        // error (missing file, forbidden path, missing route, or no response)
        // instead of retrying against an external local service.
        if (response) {
          throw new Error(data?.error?.message || T`打开文档失败（${response.status}）`)
        }
        throw new Error(T('无法连接项目工作台服务'))
      } catch (error) {
        uiStore.notify(T`无法打开文档：${String(error?.message || error || T('未知错误'))}`, 'error')
      }
    }
    function docPathProps(pathValue) {
      const abs = String(pathValue || '').trim()
      if (!abs) return null
      const activate = (event) => {
        if (event) { event.preventDefault(); event.stopPropagation() }
        openLocalDocPath(abs)
      }
      return {
        role: 'button',
        tabIndex: 0,
        onClick: activate,
        onKeyDown: (event) => {
          if (event.key === 'Enter' || event.key === ' ') activate(event)
        },
      }
    }
    function docAnchorProps(url) {
      return { href: String(url || '').trim(), target: '_blank', rel: 'noreferrer' }
    }
    function codeNumber(code) {
      const m = String(code || '').match(/(\d+)/)
      return m ? m[1].padStart(3, '0') : String(code || '—')
    }

    // ---------------------------------------------------------------------
    // Shared client state. One polling loop serves both the main panel and
    // the frame-wide overlay host, so reminder dialogs appear without focus.
    // ---------------------------------------------------------------------
    const store = {
      snapshot: null, catalog: null, rawCatalog: null, view: { state: null, catalog: EMPTY_CATALOG, error: null },
      error: null, loading: false, started: false,
      listeners: new Set(), timer: null, inFlight: null, refreshToken: 0,
      // Components read the snapshot as `store.state`; keep one source of truth
      // so both the hook and the visible slot render the same fetched object.
      get state() { return this.snapshot },
      subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn) },
      emit() { this.view = { state: this.snapshot, catalog: this.catalog || EMPTY_CATALOG, error: this.error }; for (const fn of [...this.listeners]) { try { fn() } catch { /* one view must not block others */ } } },
      async refresh(options = {}) {
        if (this.inFlight && !options.force) return this.inFlight
        const token = (this.refreshToken = (this.refreshToken || 0) + 1)
        const request = (async () => {
          const controller = new AbortController()
          const timer = setTimeout(() => controller.abort(), 30000)
          try {
            const response = await fetch(`${API}/state`, { credentials: 'same-origin', headers: { accept: 'application/json' }, signal: controller.signal })
            const data = await response.json().catch(() => null)
            if (!response.ok || !data || !data.ok) throw new Error(data?.error?.message || T`读取工作台失败（${response.status}）`)
            if (token !== this.refreshToken) return
            this.snapshot = data.state
            if (data.catalog) { this.rawCatalog = data.catalog; this.catalog = localizeCatalog(data.catalog) }
            else if (!this.catalog && this.rawCatalog) this.catalog = localizeCatalog(this.rawCatalog)
            this.error = null
          } catch (error) {
            if (token !== this.refreshToken) return
            this.error = error?.name === 'AbortError'
              ? T('读取工作台超时（30 秒）。请确认本地工作台服务仍在运行，再点「重新读取」。')
              : String(error?.message || error || T('无法连接项目工作台'))
          } finally {
            clearTimeout(timer)
            if (this.inFlight === request) this.inFlight = null
            if (token === this.refreshToken) this.emit()
          }
        })()
        this.inFlight = request
        return request
      },
      acceptState(state, catalog) {
        if (state) this.snapshot = state
        if (catalog) { this.rawCatalog = catalog; this.catalog = localizeCatalog(catalog) }
        this.error = null
        this.emit()
      },
      applyStageOrder(projectId, keys) {
        const snapshot = this.snapshot
        if (!snapshot || !snapshot.hub || !Array.isArray(snapshot.hub.projects)) return
        const rank = new Map((Array.isArray(keys) ? keys : []).map((key, index) => [String(key), index]))
        const projects = snapshot.hub.projects.map((hubProject) => {
          if (!hubProject || String(hubProject.projectId || '') !== String(projectId)) return hubProject
          const stages = Array.isArray(hubProject.stages) ? hubProject.stages.slice() : []
          stages.sort((a, b) => {
            const ka = String((a && (a.key || a.name)) || '')
            const kb = String((b && (b.key || b.name)) || '')
            const ra = rank.has(ka) ? rank.get(ka) : Number.MAX_SAFE_INTEGER
            const rb = rank.has(kb) ? rank.get(kb) : Number.MAX_SAFE_INTEGER
            return ra - rb
          })
          return { ...hubProject, stages }
        })
        this.acceptState({ ...snapshot, hub: { ...snapshot.hub, projects } })
      },
      start() {
        if (this.started) return
        this.started = true
        this.refresh()
        this.timer = setInterval(() => {
          if (document.visibilityState === 'hidden') return
          this.refresh()
        }, 12000)
      },
      stop() {
        this.started = false
        if (this.timer) clearInterval(this.timer)
        this.timer = null
      },
    }

    const uiStore = {
      state: { selectedId: null, filter: 'all', search: '', tab: 'overview', modal: null, toast: null, reviewBusy: false },
      listeners: new Set(),
      toastTimer: null,
      subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn) },
      emit() { for (const fn of [...this.listeners]) { try { fn() } catch { /* ignore */ } } },
      set(patch) { this.state = { ...this.state, ...patch }; this.emit() },
      openModal(modal) { this.set({ modal }) },
      closeModal() { this.set({ modal: null }) },
      notify(text, tone = 'info') {
        if (this.toastTimer) clearTimeout(this.toastTimer)
        this.set({ toast: { text, tone, id: Date.now() } })
        this.toastTimer = setTimeout(() => this.set({ toast: null }), tone === 'error' ? 6500 : 4200)
      },
    }
    try { window.__PW_DEBUG__ = { store, uiStore } } catch { /* debug handle */ }

    function useStore() {
      const view = React.useSyncExternalStore(
        (onChange) => {
          const off = store.subscribe(onChange)
          if (!store.started) store.start()
          return off
        },
        () => store.view,
        () => null,
      )
      return view || { state: null, catalog: EMPTY_CATALOG, error: null }
    }
    function useUi() {
      React.useSyncExternalStore(
        (onChange) => uiStore.subscribe(onChange),
        () => uiStore.state,
        () => uiStore.state,
      )
      return uiStore.state
    }

    async function apiRequest(path, options = {}) {
      const { skipRefresh = false, ...fetchOptions } = options
      const response = await fetch(`${API}${path}`, {
        credentials: 'same-origin',
        ...fetchOptions,
        headers: { accept: 'application/json', ...(fetchOptions.body !== undefined ? { 'content-type': 'application/json' } : {}), ...(fetchOptions.headers || {}) },
      })
      const data = await response.json().catch(() => null)
      if (!response.ok || !data || !data.ok) throw new Error(data?.error?.message || T`请求失败（${response.status}）`)
      if (data.state) store.acceptState(data.state)
      else if (!skipRefresh) await store.refresh({ force: true })
      return data
    }
    function post(path, body) {
      return apiRequest(path, { method: 'POST', body: JSON.stringify(body || {}) })
    }
    function patch(path, body) {
      return apiRequest(path, { method: 'PATCH', body: JSON.stringify(body || {}) })
    }

    function labelOf(catalog, group, id, fallback) {
      const keyMap = { devStages: 'devStages', publishingStages: 'publishingStages', projectTypes: 'projectTypes', projectStatuses: 'projectStatuses', releaseStatuses: 'releaseStatuses', publicationStatuses: 'publicationStatuses', challengeStatuses: 'challengeStatuses', challengeSeverities: 'challengeSeverities', contentTypes: 'contentTypes', platformGroups: 'platformGroups' }
      const list = catalog[keyMap[group] || group] || []
      const found = list.find(item => item.id === id)
      return found ? (found.label || found.name || id) : (fallback || id || '')
    }
    function stageMeta(catalog, id) { return safeArray(catalog.devStages).find(s => s.id === id) || { id, label: id, name: '', description: '' } }
    function publishMeta(catalog, id) { return safeArray(catalog.publishingStages).find(s => s.id === id) || { id, label: id, description: '' } }
    function platformName(catalog, id) {
      const found = safeArray(catalog.platforms).find(p => p.id === id)
      return found ? found.name : (id === 'other' ? T('自定义渠道') : (id || T('其他')))
    }
    function projectById(state, id) { return safeArray(state?.projects).find(p => p.id === id) }
    async function canOpenSession(ctx, id) {
      try {
        const get = (name) => typeof ctx?.get === 'function' ? ctx.get(name) : ctx?.[name]
        const svc = get('uiWorkspace')
        if (!svc || typeof svc.openSession !== 'function') throw new Error(T('会话打开服务不可用'))
        let archived = false
        try {
          const snap = get('workspaces')?.list?.getSnapshot?.()
          archived = Array.isArray(snap?.archivedSessionIds) && snap.archivedSessionIds.includes(id)
        } catch { archived = false }
        if (archived) {
          if (typeof window.confirm === 'function' && !window.confirm(T('该对话已在 DSH 工作区中归档。要从归档恢复并打开吗？'))) return
          if (typeof svc.unarchiveSession !== 'function') throw new Error(T('该对话已归档，请先在左侧工作区取消归档。'))
          await svc.unarchiveSession(id)
          uiStore.notify(T('已从归档恢复对话'), 'success')
        }
        svc.openSession(id)
      } catch (error) { uiStore.notify(String(error?.message || error || T('无法打开该对话')), 'error') }
    }
    function goPanel(ctx) {
      try {
        const svc = typeof ctx?.get === 'function' ? ctx.get('layout') : ctx?.layout
        if (svc && typeof svc.selectPanel === 'function') svc.selectPanel(PANEL)
      } catch { /* panel navigation is optional */ }
    }
    function openProject(id) {
      uiStore.set({ selectedId: id, modal: null })
      goPanel(activeCtx)
    }
    let activeCtx = null

    function ModalFrame({ title, kicker, description, children, footer, onClose, size = '', closeLabel = T('关闭') }) {
      useEffect(() => {
        function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); onClose && onClose() } }
        window.addEventListener('keydown', onKey, true)
        return () => window.removeEventListener('keydown', onKey, true)
      }, [onClose])
      const sizeClass = size === 'wide' ? ' pw-modal--wide' : size === 'xl' ? ' pw-modal--xl' : size === 'compact' ? ' pw-modal--compact' : ''
      return h('div', { className: 'pw-backdrop', onMouseDown: e => { if (e.target === e.currentTarget && onClose) onClose() } },
        h('section', { className: `pw-modal${sizeClass}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
          h('header', { className: 'pw-modal-head' },
            h('div', null,
              kicker && h('p', { className: 'pw-modal-kicker' }, kicker),
              h('h2', null, title),
              description && h('p', null, description)),
            onClose && h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon pw-modal-close', onClick: onClose, 'aria-label': closeLabel, title: closeLabel }, h(Icon, { name: 'close', size: 17 }))),
          h('div', { className: 'pw-modal-body' }, children),
          footer && h('footer', { className: 'pw-modal-foot' }, footer)))
    }

    function Field({ label, hint, full = false, children }) {
      return h('div', { className: `pw-field${full ? ' is-full' : ''}` },
        label && h('label', null, label),
        children,
        hint && h('small', null, hint))
    }

    function Chip({ children, tone = '', title }) {
      return h('span', { className: `pw-chip${tone ? ' pw-chip--' + tone : ''}`, title }, children)
    }

    function Switch({ checked, onChange, label, disabled = false, title }) {
      return h('button', {
        type: 'button', className: 'pw-switch', role: 'switch', 'aria-checked': checked ? 'true' : 'false',
        'aria-label': label, title: title || label, disabled, onClick: () => { if (!disabled) onChange(!checked) },
      }, h('span', { className: 'pw-switch-track', 'aria-hidden': 'true' }, h('i')), label && h('span', null, label))
    }

    function SectionFrame({ no, title, en, actions, children }) {
      return h('section', { className: 'pw-section' },
        h('div', { className: 'pw-section-no', 'aria-hidden': 'true' }, no),
        h('div', null,
          h('div', { className: 'pw-section-head' },
            h('h3', null, title),
            en && h('span', { className: 'pw-sec-en' }, en),
            h('span', { className: 'pw-sec-line', 'aria-hidden': 'true' }),
            actions),
          children))
    }

    function ActionLink({ children, onClick, title, muted = false }) {
      return h('button', { type: 'button', className: `pw-link-btn${muted ? ' is-muted' : ''}`, onClick, title }, children)
    }

    function EmptyCopy({ children }) { return h('p', { className: 'pw-empty-copy' }, children) }

    async function doScan(force = false) {
      try {
        await post('/scan', { force })
        uiStore.notify(T('对话自检已启动，正在阅读历史对话…'))
        store.refresh()
      } catch (error) { uiStore.notify(String(error?.message || error), 'error') }
    }

    async function runReviewAction(trigger = 'manual', projectIds = null) {
      if (uiStore.state.reviewBusy) return
      uiStore.set({ reviewBusy: true })
      try {
        const data = await post('/review/run', { trigger, projectIds })
        uiStore.set({ reviewBusy: false, modal: { type: 'reviewResult', report: data.report } })
        store.refresh()
      } catch (error) {
        uiStore.set({ reviewBusy: false })
        uiStore.notify(String(error?.message || error || T('整理失败')), 'error')
      }
    }

    async function scheduleAction(action) {
      try {
        await post('/schedule/action', { action })
        if (action === 'snooze') uiStore.notify(T('已改到 1 小时后再提醒'), 'info')
        if (action === 'skip') uiStore.notify(T('已跳过本轮，下次按设定周期提醒'), 'info')
        if (action === 'preview') uiStore.notify(T('已触发收工提醒预览'), 'info')
      } catch (error) { uiStore.notify(String(error?.message || error), 'error') }
    }

    async function exportWorkbench() {
      try {
        const response = await fetch(`${API}/export`, { credentials: 'same-origin', headers: { accept: 'application/json' } })
        const data = await response.json()
        if (!response.ok || !data?.ok) throw new Error(data?.error?.message || T('导出失败'))
        const blob = new Blob([JSON.stringify(data.export, null, 2)], { type: 'application/json;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `project-workbench-${todayStamp()}.json`
        document.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
        uiStore.notify(T('已导出项目档案 JSON'), 'success')
      } catch (error) { uiStore.notify(String(error?.message || error), 'error') }
    }

    function WorkbenchLauncherIcon({ size = 17, active = false }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
        h('rect', { x: 3.5, y: 3.5, width: 7, height: 7, fill: active ? 'currentColor' : 'none', stroke: 'currentColor', strokeWidth: 1.6 }),
        h('rect', { x: 13.5, y: 3.5, width: 7, height: 7, fill: 'currentColor', stroke: 'currentColor', strokeWidth: 1.6 }),
        h('rect', { x: 3.5, y: 13.5, width: 7, height: 7, fill: 'currentColor', stroke: 'currentColor', strokeWidth: 1.6 }),
        h('rect', { x: 13.5, y: 13.5, width: 7, height: 7, fill: active ? 'currentColor' : 'none', stroke: 'currentColor', strokeWidth: 1.6 }))
    }

    function Rail({ state, catalog, ui }) {
      const filters = [
        ['all', T('全部'), state.stats.total],
        ['active', T('推进中'), state.stats.active],
        ['paused', T('已暂停'), state.stats.paused],
        ['archived', T('已归档'), state.stats.archived],
      ]
      const query = ui.search.trim().toLowerCase()
      const list = safeArray(state.projects).filter(project => {
        if (ui.filter !== 'all' && project.status !== ui.filter) return false
        if (!query) return true
        return `${project.code} ${project.name} ${project.summary} ${(project.tags || []).join(' ')}`.toLowerCase().includes(query)
      })
      return h('aside', { className: 'pw-rail', 'aria-label': T('项目索引') },
        h('div', { className: 'pw-rail-head' }, h('span', null, T('档案索引 / INDEX')), h('b', null, String(state.projects.length).padStart(2, '0'))),
        h('div', { className: 'pw-filters', role: 'group', 'aria-label': T('按状态筛选项目') },
          filters.map(([id, label, count]) => h('button', {
            key: id, type: 'button', className: `pw-filter${ui.filter === id ? ' is-active' : ''}`,
            'aria-pressed': ui.filter === id ? 'true' : 'false',
            onClick: () => uiStore.set({ filter: id }),
          }, label, ' ', h('span', { style: { opacity: .65, fontFamily: 'var(--pw-mono)', fontSize: '9.5px' } }, String(count))))),
        h('div', { className: 'pw-search' },
          h(Icon, { name: 'search', size: 14 }),
          h('input', {
            type: 'search', value: ui.search, placeholder: T('筛选项目名称、标签…'),
            'aria-label': T('筛选项目'), onChange: e => uiStore.set({ search: e.target.value }),
          })),
        h('div', { className: 'pw-project-list' },
          list.length === 0
            ? h('div', { className: 'pw-empty-rail' }, state.projects.length === 0 ? T('还没有档案。先新建一个项目，或让工作台自检对话。') : T('当前筛选下没有项目。试试切换到「全部」或「已归档」。'))
            : list.map(project => {
              const type = labelOf(catalog, 'projectTypes', project.type, project.type)
              const stage = stageMeta(catalog, project.stage)
              const active = ui.selectedId === project.id
              return h('button', {
                key: project.id, type: 'button', className: `pw-project-row${active ? ' is-active' : ''}`,
                'aria-current': active ? 'true' : undefined, onClick: () => uiStore.set({ selectedId: project.id }),
              },
              h('span', { className: 'pw-project-no', 'aria-hidden': 'true' }, codeNumber(project.code)),
              h('span', { className: 'pw-project-text' },
                h('span', { className: 'pw-project-name', title: project.name }, project.name),
                h('span', { className: 'pw-project-meta' },
                  h('span', null, `${stage.label} · ${project.currentVersion || 'v0.1.0'}`),
                  project.status === 'archived' && h('span', null, T(' / 已归档')),
                  project.autoUpdate && project.status === 'active' && h('span', { title: T('自动内容更新已开启') }, ' / AUTO')),
                h('span', { className: 'pw-project-meta', style: { opacity: .72 } }, `${type} · ${formatTime(project.updatedAt, 'date')}`)))
            })),
        h('div', { className: 'pw-rail-foot' },
          state.candidates.length > 0 && h('button', {
            type: 'button', className: 'pw-cand-callout', onClick: () => uiStore.openModal({ type: 'candidates' }),
          },
          h('span', { className: 'pw-cand-top' }, h('span', null, T('对话自检 / INBOX')), h('span', { className: 'pw-badge' }, String(state.candidates.length))),
          h('strong', null, T('有待确认的项目候选')),
          h('small', null, T('点开逐项确认是否登记，以及是否自动更新。')))))
    }

    function WorkbenchTop({ state, catalog, ui }) {
      const scan = state.scan
      const schedule = state.schedule
      const cadence = schedule.status === 'pending' ? T('等待确认') : schedule.status === 'disabled' ? T('已关闭') : schedule.nextReviewAt ? T`${formatTime(schedule.nextReviewAt, 'short')} 下次整理` : T('未安排')
      return h('header', { className: 'pw-top' },
        h('div', { className: 'pw-mast' },
          h('span', null, h('b', null, '# PROJECT WORKBENCH'), ' / PROJECT ARCHIVE / ', formatTime(state.now, 'date')),
          h('div', { className: 'pw-mast-right' },
            h('span', null, T`收工整理 · 每 ${schedule.intervalDays || state.settings.intervalDays} 日 · ${cadence}`),
            h('span', null, `REV ${String(state.meta.revision || 0).padStart(3, '0')}`))),
        h('div', { className: 'pw-hero' },
          h('div', null,
            h('p', { className: 'pw-kicker' }, 'FROM CONVERSATIONS TO DELIVERABLES'),
            h('h1', null, T('项目'), h('span', null, T('工作台'))),
            h('p', { className: 'pw-hero-sub' }, T('把每一段正在推进的对话，收成可追踪、可发布、可归档的项目档案。从 P-1 到发布，开发版本与内容版本各归其位。'))),
          h('div', { className: 'pw-stats', 'aria-label': T('项目概览') },
            [[state.stats.total, T('TOTAL / 项目总数')], [state.stats.active, T('IN FLIGHT / 推进中')], [state.stats.archived, T('ARCHIVED / 归档项目')], [state.stats.candidates, T('CANDIDATES / 待确认')]].map(([value, label]) =>
              h('div', { className: 'pw-stat', key: label },
                h('span', { className: 'pw-stat-n' }, String(value || 0).padStart(2, '0')),
                h('span', { className: 'pw-stat-k' }, label))))),
        h('div', { className: 'pw-toolbar' },
          h('div', { className: 'pw-toolbar-group' },
            h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: () => uiStore.openModal({ type: 'newProject' }) }, h(Icon, { name: 'plus', size: 14 }), T('新建项目')),
            h('button', { type: 'button', className: 'pw-btn', disabled: scan.running, onClick: () => doScan(false) },
              h(Icon, { name: 'scan', size: 15 }), scan.running ? T`自检中 ${scan.done}/${scan.total || '…'}` : T('自检对话')),
            h('button', { type: 'button', className: 'pw-btn', disabled: ui.reviewBusy || state.review.running, onClick: () => runReviewAction('manual', null) },
              h(Icon, { name: 'spark', size: 15 }), (ui.reviewBusy || state.review.running) ? T('正在整理近况…') : T('整理近况')),
            h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.openModal({ type: 'settings' }) },
              h(Icon, { name: 'clock', size: 15 }), T('提醒设置'))),
          h('div', { className: 'pw-toolbar-group' },
            scan.lastScanAt && h('span', { className: 'pw-chip pw-chip--muted' }, T`上次自检 ${formatTime(scan.lastScanAt, 'short')}`),
            state.review.modelAvailable ? h('span', { className: 'pw-chip pw-chip--muted', title: T('整理时优先用当前 DSH 默认模型总结；失败自动回退本地摘录') }, T('模型整理可用')) : h('span', { className: 'pw-chip pw-chip--muted' }, T('本地摘录模式')),
            h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', onClick: exportWorkbench, title: T('导出项目档案 JSON'), 'aria-label': T('导出项目档案 JSON') }, h(Icon, { name: 'download', size: 16 })))))
    }

    function EmptyWorkspace({ state, filter, ctx }) {
      const archivedView = filter === 'archived'
      return h('div', { className: 'pw-main-empty' },
        h('div', { className: 'pw-big-ghost', 'aria-hidden': 'true' }, archivedView ? 'A—' : '00'),
        h('p', { className: 'pw-kicker' }, archivedView ? T('ARCHIVED PROJECTS / 归档项目') : T('PROJECT LEDGER / 开始建立档案')),
        h('h2', null, archivedView ? T('归档项目，也值得被好好记住。') : (state.projects.length ? T('这一类目还没有项目。') : T('把做过的事，变成有迹可循的项目。'))),
        h('p', null, archivedView
          ? T('对话归档后看不见了，但工作台会保留项目档案、版本、发布记录和关联对话标题。把已完成或暂停的项目移到这里，它们不会被自动整理覆盖。')
          : T('你可以手动新建，也可以让工作台自检所有 DSH 对话。自检只会生成候选与依据，登记与否由你在弹窗里决定。')),
        h('div', { className: 'pw-toolbar-group' },
          h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: () => uiStore.openModal({ type: 'newProject' }) }, h(Icon, { name: 'plus', size: 14 }), T('新建项目')),
          state.projects.length === 0 && h('button', { type: 'button', className: 'pw-btn', disabled: state.scan.running, onClick: () => doScan(false) }, h(Icon, { name: 'scan', size: 15 }), state.scan.running ? T('正在自检对话…') : T('自检我的对话')),
          state.candidates.length > 0 && h('button', { type: 'button', className: 'pw-btn pw-btn--accent', onClick: () => uiStore.openModal({ type: 'candidates' }) }, T`查看 ${state.candidates.length} 个待确认候选`),
          archivedView && h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.set({ filter: 'all' }) }, T('回到全部项目'))))
    }

    function WorkbenchChatView(props) {
      return props.renderSlot('conversation.session', { view: 'chat' })
    }

    class ChatErrorBoundary extends React.Component {
      constructor(props) { super(props); this.state = { error: null } }
      static getDerivedStateFromError(error) { return { error } }
      componentDidCatch(error, info) { try { console.error('[project-workbench] embedded project chat failed', error, info) } catch { /* ignore */ } }
      render() {
        if (this.state.error) return h('div', { className: 'pw-chat-error' }, h(Icon, { name: 'alert', size: 16 }), h('b', null, T('内嵌对话暂时无法显示')), h('p', null, String(this.state.error?.message || this.state.error)), h('p', { style: { marginTop: '8px' } }, T('可以用右上角「独立打开」在完整对话页继续这个项目的主对话。')))
        return this.props.children
      }
    }

    function readProjectChatMap() {
      try {
        const raw = localStorage.getItem('dsh.projectWorkbench.projectChats.v1')
        const parsed = raw ? JSON.parse(raw) : {}
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
      } catch { return {} }
    }

    function saveProjectChatId(projectId, sessionId) {
      try {
        const map = readProjectChatMap()
        map[projectId] = sessionId
        localStorage.setItem('dsh.projectWorkbench.projectChats.v1', JSON.stringify(map))
      } catch { /* ignore */ }
    }

    function projectChatTitle(project) { return T('项目对话 · ') + project.name }

    function findLinkedProjectChat(project) {
      const candidates = safeArray(project.conversations).filter(c => c && (c.label === '项目专属对话' || String(c.title || '').startsWith('项目对话 · ')))
      candidates.sort((a, b) => (Number(b.addedAt) || 0) - (Number(a.addedAt) || 0))
      return candidates.length ? candidates[0].sessionId : null
    }

    function linkProjectChat(project, sessionId, title) {
      try {
        const list = safeArray(project.conversations).filter(c => c && c.sessionId !== sessionId)
        list.push({ sessionId, title, role: 'branch', label: T('项目专属对话'), addedAt: Date.now() })
        return patch(`/projects/${encodeURIComponent(project.id)}`, { conversations: list }).catch(() => {})
      } catch { return Promise.resolve() }
    }

    // 项目专属对话从空白开始：项目身份改由 Host 侧以隐藏的运行上下文提供，
    // 不再把模板文字塞进输入框。这里只负责清掉旧版本已经预置、尚未发送的模板草稿。
    const LEGACY_PROJECT_CHAT_MARKERS = ['【项目工作台 · 项目专属对话】', '这个对话专门用于我对这个项目下达完善与修改命令']

    function clearLegacyProjectChatDraft(conversation, referenceObj, sessionId) {
      try {
        const raw = localStorage.getItem('dsh.conversation.' + sessionId)
        if (!raw || !LEGACY_PROJECT_CHAT_MARKERS.every(marker => raw.indexOf(marker) >= 0)) return
        const input = conversation && conversation.input
        if (input && typeof input.requestDraftInitialization === 'function') {
          input.requestDraftInitialization(referenceObj.binding, { prompt: '', whenDraftExists: 'replace' })
        }
      } catch (e) { try { console.warn('[project-workbench] could not clear legacy project chat draft', e) } catch { /* ignore */ } }
    }

    function EmbeddedChat({ project, state, ctx, kit, forceNew, onSessionId }) {
      const [reference, setReference] = useState(null)
      const [error, setError] = useState('')
      const stateRef = useRef(state)
      stateRef.current = state
      useEffect(() => {
        let cancelled = false
        let current = null
        setReference(null)
        setError('')
        const svc = (name) => typeof ctx?.get === 'function' ? ctx.get(name) : ctx?.[name]
        async function tryRetain(sessions, ui, workspaces, sessionId) {
          let archived = false
          try {
            const snap = workspaces?.list?.getSnapshot?.()
            archived = Array.isArray(snap?.archivedSessionIds) && snap.archivedSessionIds.includes(sessionId)
          } catch { archived = false }
          if (archived && ui && typeof ui.unarchiveSession === 'function') {
            try { await ui.unarchiveSession(sessionId) } catch { /* retaining may still succeed */ }
          }
          const ref = sessions.retain(sessionId, { source: 'sidebarChat', facets: { conversation: true } })
          try { await ref.ready } catch (e) { try { ref.release() } catch { /* ignore */ } throw e }
          return ref
        }
        async function start() {
          try {
            const sessions = svc('sessions')
            if (!sessions || typeof sessions.retain !== 'function' || typeof sessions.create !== 'function') throw new Error(T('会话服务不可用'))
            const ui = svc('uiWorkspace')
            const workspaces = svc('workspaces')
            const conversation = svc('conversation')
            let stored = null
            if (!forceNew) {
              try { stored = readProjectChatMap()[project.id] || findLinkedProjectChat(project) || null } catch { stored = null }
            }
            let referenceObj = null
            if (stored) {
              try { referenceObj = await tryRetain(sessions, ui, workspaces, stored) } catch { referenceObj = null }
              if (referenceObj) {
                try { saveProjectChatId(project.id, stored) } catch { /* ignore */ }
                clearLegacyProjectChatDraft(conversation, referenceObj, stored)
              }
            }
            if (cancelled) { if (referenceObj) { try { referenceObj.release() } catch { /* ignore */ } } return }
            if (!referenceObj) {
              const ws = projectWorkspaceFor(ctx, project, stateRef.current)
              // DSH's normal "new conversation" reuses the first blank session that is a member of
              // the workspace. Project-dedicated chats must never be that pool: create them by cwd
              // (ungrouped), so an unrelated new chat can neither inherit this chat nor its project
              // context. The workbench still opens/retains the session by id from its own mapping.
              const newId = await sessions.create(ws && ws.path ? { cwd: ws.path } : {})
              if (cancelled) return
              saveProjectChatId(project.id, newId)
              referenceObj = await tryRetain(sessions, ui, workspaces, newId)
              if (cancelled) { try { referenceObj.release() } catch { /* ignore */ } return }
              try { onSessionId && onSessionId(newId) } catch { /* ignore */ }
              const title = projectChatTitle(project)
              try { await referenceObj.binding.session.rename(title) } catch { /* title is optional */ }
              await linkProjectChat(project, newId, title)
            } else {
              try { onSessionId && onSessionId(stored) } catch { /* ignore */ }
            }
            if (cancelled) { try { referenceObj.release() } catch { /* ignore */ } return }
            current = referenceObj
            setReference(referenceObj)
          } catch (e) { if (!cancelled) setError(String(e?.message || e || T('无法创建项目专属对话'))) }
        }
        start()
        return () => { cancelled = true; if (current) { try { current.release() } catch { /* ignore */ } } }
      }, [project.id, forceNew])
      if (error) return h('div', { className: 'pw-chat-error' }, h(Icon, { name: 'alert', size: 16 }), h('b', null, T('无法创建项目专属对话')), h('p', null, error))
      if (!reference) return h('div', { className: 'pw-chat-loading' }, h('span', { className: 'pw-spinner', 'aria-hidden': 'true' }), T('正在准备项目专属对话…'))
      if (!kit || typeof kit.SessionProvider !== 'function' || typeof kit.renderFactorySlot !== 'function') return h('div', { className: 'pw-chat-error' }, h('b', null, T('当前界面没有提供内嵌对话能力')), h('p', null, T('请用右上角「独立打开」，在完整对话页继续这个项目专属对话。')))
      return h(ChatErrorBoundary, null, h(EmbeddedConversation, { reference, ctx, kit }))
    }

    function EmbeddedConversation({ reference, ctx, kit }) {
      const openWorkspace = (workspaceId, adopt) => {
        const ui = (typeof ctx?.get === 'function' ? ctx.get('uiWorkspace') : ctx?.uiWorkspace)
        return ui && typeof ui.openWorkspace === 'function' ? ui.openWorkspace(workspaceId, adopt) : Promise.resolve()
      }
      return h('div', { className: 'pw-chat-embed' },
        h(kit.SessionProvider, { session: reference },
          kit.renderFactorySlot('conversation.content', {
            variant: 'embedded', phase: 'active', hero: false, onWorkspaceSelected: openWorkspace,
          }, { slots: { views: WorkbenchChatView } })))
    }

    function WorkbenchChatDock({ project, state, ctx, kit, open, onCollapse, onExpand }) {
      const [generation, setGeneration] = useState(0)
      const [forceNew, setForceNew] = useState(false)
      const [activeSessionId, setActiveSessionId] = useState(() => readProjectChatMap()[project.id] || null)
      if (!open) return h('aside', { className: 'pw-chat-rail', 'aria-label': T('项目专属对话（已收起）') },
        h('button', { type: 'button', className: 'pw-chat-expand', title: T('展开项目专属对话'), onClick: onExpand },
          h(Icon, { name: 'spark', size: 14 }), h('span', null, T('项目对话')), h('span', { className: 'pw-chat-expand-sub' }, clip(project.name, 20))))
      const startNew = () => {
        setForceNew(true)
        setGeneration(value => value + 1)
        setActiveSessionId(null)
      }
      const bindSession = (id) => {
        setActiveSessionId(id)
      }
      return h('aside', { className: 'pw-chat', 'aria-label': T('项目专属对话') },
        h('div', { className: 'pw-chat-head' },
          h('div', { className: 'pw-chat-head-main' },
            h('p', { className: 'pw-chat-kicker' }, T('PROJECT CHAT / 项目专属对话')),
            h('div', { className: 'pw-chat-title' }, h('b', null, project.name), h('span', null, T('新对话 · 独立于项目主对话')))),
          h('div', { className: 'pw-chat-head-actions' },
            h('button', { type: 'button', className: 'pw-chat-mini', title: T('为这个项目新建一个专属对话'), onClick: startNew }, h(Icon, { name: 'plus', size: 11 }), T('新对话')),
            h('button', { type: 'button', className: 'pw-chat-mini', title: T('在完整对话页打开当前项目专属对话'), disabled: !activeSessionId, onClick: () => activeSessionId && canOpenSession(ctx, activeSessionId) }, h(Icon, { name: 'external', size: 11 }), T('独立打开')),
            h('button', { type: 'button', className: 'pw-chat-mini', title: T('收起项目专属对话'), onClick: onCollapse }, T('收起')))),
        h('div', { className: 'pw-chat-sub' }, T('这是该项目的专属新对话（不是项目主对话）。直接输入命令并发送，助手在项目工作区执行，进度与结果实时显示在这里；每个项目记住自己的对话，也可随时点「新对话」。')),
        h('div', { className: 'pw-chat-body' }, h(EmbeddedChat, { key: `${project.id}:${generation}`, project, state, ctx, kit, forceNew, onSessionId: bindSession })))
    }

    function Workbench({ ctx, ...slotKit }) {
      activeCtx = ctx
      useStore()
      const ui = useUi()
      const { state, catalog, error } = store
      const [chatOpen, setChatOpen] = useState(() => { try { return localStorage.getItem('dsh.projectWorkbench.chatOpen') !== '0' } catch { return true } })
      useEffect(() => { try { localStorage.setItem('dsh.projectWorkbench.chatOpen', chatOpen ? '1' : '0') } catch { /* ignore */ } }, [chatOpen])
      const all = safeArray(state?.projects)
      const filtered = useMemo(() => {
        if (!state) return []
        const query = ui.search.trim().toLowerCase()
        return all.filter(project => {
          if (ui.filter !== 'all' && project.status !== ui.filter) return false
          if (!query) return true
          return `${project.code} ${project.name} ${project.summary} ${(project.tags || []).join(' ')}`.toLowerCase().includes(query)
        })
      }, [state?.meta?.revision, state?.projects, ui.filter, ui.search])
      useEffect(() => {
        if (!state) return
        const current = projectById(state, ui.selectedId)
        if (current && filtered.some(project => project.id === current.id)) return
        if (filtered.length > 0 && filtered[0].id !== ui.selectedId) uiStore.set({ selectedId: filtered[0].id })
      }, [state?.meta?.revision, ui.filter, ui.search, ui.selectedId])
      if (!state) {
        return h('div', { className: 'pw-app' },
          h('style', null, CSS + HUB_CSS),
          h('div', { className: 'pw-main-empty' },
            h('div', { className: 'pw-big-ghost' }, '...'),
            h('h2', null, error ? T('暂时连不上工作台。') : T('正在打开项目索引…')),
            h('p', null, error ? String(error) : T('第一次打开时会先读取本地档案和对话自检状态。')),
            h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: () => store.refresh() }, T('重新读取'))))
      }
      const selected = projectById(state, ui.selectedId) || null
      const layoutClass = selected ? `pw-layout ${chatOpen ? 'is-chat' : 'is-chat-collapsed'}` : 'pw-layout'
      return h('div', { className: 'pw-app' },
        h('style', null, CSS + HUB_CSS),
        h(WorkbenchTop, { state, catalog, ui }),
        h('div', { className: layoutClass },
          h(Rail, { state, catalog, ui }),
          h('main', { className: 'pw-main', 'aria-label': T('项目详情') },
            error && h('div', { className: 'pw-busy', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), T('同步暂时中断：'), String(error)),
            selected ? h(ProjectDetail, { key: selected.id, project: selected, state, catalog, ui, ctx })
              : h(EmptyWorkspace, { state, filter: ui.filter, ctx })),
          selected && h(WorkbenchChatDock, { key: selected.id, project: selected, state, ctx, kit: slotKit, open: chatOpen, onCollapse: () => setChatOpen(false), onExpand: () => setChatOpen(true) })))
    }

    const STATUS_TONE = { active: 'accent', paused: 'warn', archived: 'ink' }
    const SEVERITY_TONE = { low: 'muted', medium: 'warn', high: 'danger' }
    const RELEASE_TONE = { planned: 'muted', in_progress: 'accent', testing: 'warn', released: 'success', deprecated: 'danger' }
    const PUB_TONE = { planned: 'muted', draft: 'warn', review: 'warn', scheduled: 'accent', published: 'success' }
    const JOURNAL_SOURCE = () => ({ registration: T('登记'), manual: T('手记'), review: T('手动整理'), scheduled: T('收工整理'), 'auto-discovery': T('作品归档') })
    const PRODUCTION_TYPE_LABEL = () => ({ article: T('博文'), video: T('视频'), animation: T('动画'), slides: T('幻灯片'), card: T('卡片'), other: T('其他') })
    const WORKFLOW_LABEL = () => ({ dsh: T('DSH 对话'), grokbot: 'Grok Bot', other: T('外部工具') })

    async function savePatch(projectId, body, message) {
      try {
        await patch(`/projects/${projectId}`, body)
        if (message) uiStore.notify(message, 'success')
        return true
      } catch (error) { uiStore.notify(String(error?.message || error), 'error'); return false }
    }

    function hubProjectFor(state, project) {
      const hub = state && state.hub
      if (!hub || !Array.isArray(hub.projects)) return null
      const id = String(project.id || '')
      const code = String(project.code || '').toUpperCase()
      // Workbench-owned 环节产出 carries projectId/code; old snapshots only had a name.
      return hub.projects.find(item => item && (
        (item.projectId && String(item.projectId) === id) ||
        (item.code && code && String(item.code).toUpperCase() === code) ||
        (!item.projectId && !item.code && item.name === project.name)
      )) || null
    }

    function hubStats(hub) {
      const stages = safeArray(hub.stages)
      const items = stages.flatMap(st => safeArray(st.items))
      const files = new Set()
      for (const it of items) for (const f of safeArray(it.files)) if (f && f.path) files.add(f.path)
      return { stages: stages.length, items: items.length, files: files.size, empty: stages.filter(st => safeArray(st.items).length === 0).length }
    }

    function ProjectFoldersPanel({ project }) {
      const [folderDraft, setFolderDraft] = useState('')
      const [busy, setBusy] = useState('')
      const folders = safeArray(project.scanDirs)
      const last = project.folderScan && typeof project.folderScan === 'object' ? project.folderScan : null
      const isArchived = project.status === 'archived'
      const foldKey = value => String(value || '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
      const statusFor = folder => safeArray(last && last.folders).find(item => item && foldKey(item.path) === foldKey(folder)) || null
      async function addFolderPath(rawValue) {
        const value = String(rawValue ?? '').trim()
        if (!value) { uiStore.notify(T('请先填写或粘贴文件夹的绝对路径'), 'error'); return }
        setBusy('add')
        try {
          const data = await post(`/projects/${project.id}/folders`, { path: value })
          setFolderDraft('')
          if (data.added === false) uiStore.notify(T('这个文件夹已在项目的搜索列表中'), 'info')
          else if (data.scan && data.scan.protected) uiStore.notify(T('已添加文件夹，但该项目使用手工维护的环节产出，未自动写入'), 'info')
          else uiStore.notify(T`已添加文件夹，并发现 ${Number(data.scan?.added || 0)} 个新文件`, 'success')
        } catch (error) { uiStore.notify(String(error?.message || error || T('添加失败')), 'error') }
        setBusy('')
      }
      async function pickFolder() {
        if (busy) return
        setBusy('pick')
        try {
          const response = await fetch(`${API}/pick-folder`, {
            method: 'POST', credentials: 'same-origin',
            headers: { accept: 'application/json', 'content-type': 'application/json' },
            body: '{}',
          })
          const data = await response.json().catch(() => null)
          if (!response.ok || !data || !data.ok) throw new Error(data?.error?.message || T('无法打开文件夹选择框'))
          const picked = String(data.path || '').trim()
          setBusy('')
          if (!picked) return
          setFolderDraft(picked)
          await addFolderPath(picked)
          return
        } catch (error) { uiStore.notify(String(error?.message || error || T('无法打开文件夹选择框')), 'error') }
        setBusy('')
      }
      async function addFolder() {
        if (busy) return
        const value = folderDraft.trim()
        if (!value) { await pickFolder(); return }
        await addFolderPath(value)
      }
      async function scanFolders() {
        if (busy) return
        setBusy('scan')
        try {
          const data = await post(`/projects/${project.id}/scan-folders`, {})
          if (data.protected) uiStore.notify(T('该项目使用手工维护的环节产出，扫描结果未写入'), 'info')
          else uiStore.notify(T`扫描完成：检查 ${Number(data.scanned || 0)} 个文件，匹配 ${Number(data.matched || 0)} 个，新增 ${Number(data.added || 0)} 个`, 'success')
        } catch (error) { uiStore.notify(String(error?.message || error || T('扫描失败')), 'error') }
        setBusy('')
      }
      async function removeFolder(folder) {
        if (busy) return
        setBusy('remove:' + folder)
        try {
          const data = await apiRequest(`/projects/${project.id}/folders`, { method: 'DELETE', body: JSON.stringify({ path: folder }) })
          if (data.removed !== false) uiStore.notify(T('已移除搜索文件夹；已归档的文件链接保留'), 'success')
        } catch (error) { uiStore.notify(String(error?.message || error || T('移除失败')), 'error') }
        setBusy('')
      }
      return h('section', { className: 'pw-folders' },
        h('div', { className: 'pw-folders-head' },
          h('div', null,
            h('p', { className: 'pw-folders-kicker' }, T('PROJECT FOLDERS / 项目搜索文件夹')),
            h('h3', null, T('搜索用户指定的文件夹')),
            h('p', { className: 'pw-folders-desc' }, T('把项目资料所在的文件夹加进来，工作台会递归扫描其中与项目相关的文件，并自动归入「环节产出」。'))),
          h('div', { className: 'pw-folders-actions' },
            h('button', { type: 'button', className: 'pw-btn pw-btn--sm', disabled: isArchived || !folders.length || Boolean(busy), onClick: scanFolders, title: T('重新扫描项目搜索文件夹') },
              h(Icon, { name: 'scan', size: 13 }), busy === 'scan' ? T('扫描中…') : T('扫描文件夹')))),
        h('div', { className: 'pw-folder-add' },
          h('input', {
            type: 'text', className: 'pw-input', spellCheck: false, disabled: isArchived || Boolean(busy),
            placeholder: T('输入文件夹绝对路径，或点击「选择文件夹」'),
            'aria-label': T('搜索文件夹绝对路径'),
            value: folderDraft,
            onChange: e => setFolderDraft(e.target.value),
            onKeyDown: e => { if (e.key === 'Enter') { e.preventDefault(); void addFolder() } },
          }),
          h('button', { type: 'button', className: 'pw-btn', disabled: isArchived || Boolean(busy), onClick: pickFolder, title: T('打开系统文件夹选择框') },
            h(Icon, { name: 'folder', size: 13 }), busy === 'pick' ? T('选择中…') : T('选择文件夹…')),
          h('button', { type: 'button', className: 'pw-btn pw-btn--primary', disabled: isArchived || Boolean(busy), onClick: addFolder, title: folderDraft.trim() ? T('添加并扫描') : T('打开系统文件夹选择框') },
            h(Icon, { name: 'plus', size: 13 }), busy === 'add' ? T('添加中…') : T('添加并扫描'))),
        folders.length === 0
          ? h('p', { className: 'pw-folder-empty' }, T('还没有添加搜索文件夹。添加后，这里会列出扫描范围和最近一次扫描结果。'))
          : h('ul', { className: 'pw-folder-list' }, folders.map(folder => {
            const st = statusFor(folder)
            const status = st ? (st.error ? T`无法扫描：${st.error}` : T`${Number(st.matched || 0)} 个匹配 / 已检查 ${Number(st.scanned || 0)} 个文件`) : ''
            return h('li', { key: folder, className: 'pw-folder-row' },
              h(Icon, { name: 'folder', size: 15 }),
              h('div', { className: 'pw-folder-text' },
                h('code', { className: 'pw-folder-path', title: folder }, folder),
                status && h('span', { className: 'pw-folder-status' }, status)),
              h('button', {
                type: 'button', className: 'pw-btn pw-btn--sm pw-btn--ghost', disabled: isArchived || Boolean(busy),
                title: T('移除这个搜索文件夹'), onClick: () => removeFolder(folder),
              }, h(Icon, { name: 'trash', size: 13 }), T('移除')))
          })),
        last && h('p', { className: 'pw-folder-last' },
          T`最近扫描 ${formatTime(last.at, 'full')} · 检查 ${Number(last.scanned || 0)} 个文件 · 匹配 ${Number(last.matched || 0)} 个 · 新增 ${Number(last.added || 0)} 个`
          + (last.capped ? T(' · 已达到单次扫描上限（300 个文件）') : '')),
        h('p', { className: 'pw-folder-hint' }, T('匹配规则：优先使用环节产出配置里的 match 规则；没有配置时按项目名称/标签匹配文件名或子目录名，与项目同名的文件夹内支持文件全部纳入。跳过隐藏目录、依赖/缓存/版本库和符号链接；单个项目单次最多纳入 300 个相关文件。')))
    }

    async function renameStageApi(projectId, stageKey, name) {
      await post(`/projects/${encodeURIComponent(projectId)}/stages/rename`, { key: stageKey, name })
      uiStore.notify(T`环节已重命名为「${name}」`, 'success')
      return true
    }

    async function deleteStageApi(projectId, stage, itemCount) {
      const key = stage && (stage.key || stage.name) ? String(stage.key || stage.name) : ''
      if (!key) throw new Error(T('缺少要删除的环节'))
      await post(`/projects/${encodeURIComponent(projectId)}/stages/delete`, { key, name: stage.name })
      const count = Number(itemCount) || 0
      uiStore.notify(count > 0
        ? T`已删除环节「${stage.name}」，其中 ${count} 项产出已移至待归入`
        : T`已删除环节「${stage.name}」`, 'success')
    }

    async function addStageApi(projectId, name) {
      const clean = String(name || '').replace(/\s+/g, ' ').trim()
      if (!clean) throw new Error(T('请输入环节名称'))
      await post(`/projects/${encodeURIComponent(projectId)}/stages/add`, { name: clean })
      uiStore.notify(T`已添加环节「${clean}」`, 'success')
      return clean
    }

    let stageReorderQueue = Promise.resolve()
    function reorderStageApi(projectId, keys) {
      const ordered = [...keys]
      store.applyStageOrder(projectId, ordered)
      uiStore.notify(T('已调整环节顺序'), 'success')
      const request = async () => {
        try {
          await apiRequest(`/projects/${encodeURIComponent(projectId)}/stages/reorder`, {
            method: 'POST',
            body: JSON.stringify({ keys: ordered }),
            skipRefresh: true,
          })
          void store.refresh({ force: true })
        } catch (error) {
          uiStore.notify(String(error?.message || error || T('调整顺序失败')), 'error')
          void store.refresh({ force: true })
        }
      }
      stageReorderQueue = stageReorderQueue.catch(() => {}).then(request)
      return stageReorderQueue
    }

    function PendingAssignModal({ projectId, item, currentStage, onClose }) {
      const [busyStage, setBusyStage] = useState('')
      const [error, setError] = useState('')
      const { state } = useStore()
      const project = projectById(state, projectId)
      const hub = project ? hubProjectFor(state, project) : null
      const stages = safeArray(hub && hub.stages)
      const main = safeArray(item && item.files)[0] || null
      const options = safeArray(stages).filter(stage => stage && stage.name && stage.name !== '待归类' && stage.key !== '待归类')
      const reassign = Boolean(currentStage)
      const itemName = item && item.name ? item.name : T('未命名文档')
      async function choose(stage) {
        if (busyStage) return
        if (reassign && stage.name === currentStage) {
          uiStore.notify(T`仍在「${stage.name}」`, 'info')
          onClose()
          return
        }
        setBusyStage(stage.name)
        setError('')
        try {
          await post(`/projects/${projectId}/assign-output`, {
            path: main && main.path ? main.path : '',
            title: item && item.name ? item.name : '',
            stage: stage.name,
          })
          uiStore.notify(reassign ? T`已改归「${stage.name}」` : T`已归入「${stage.name}」`, 'success')
          onClose()
        } catch (err) {
          const message = String(err?.message || err || T('归入失败'))
          setError(message)
          uiStore.notify(message, 'error')
          setBusyStage('')
        }
      }
      return h(ModalFrame, {
        title: reassign ? T('重新选择所属环节') : T('选择归入环节'),
        kicker: reassign ? T('REASSIGN OUTPUT / 已归入') : T('ASSIGN OUTPUT / 待归入'),
        size: 'compact',
        description: reassign
          ? T`把「${itemName}」从「${currentStage}」改归到哪个环节？`
          : T`把「${itemName}」归入哪个环节？`,
        onClose: () => { if (!busyStage) onClose() },
        footer: h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', disabled: Boolean(busyStage), onClick: onClose }, T('取消')),
      },
      h('div', { className: 'pw-assign-list' },
        options.length === 0 && h('p', { className: 'pw-empty-copy' }, T('这个项目还没有可归入的环节。')),
        options.map(stage => h('button', {
          key: stage.name, type: 'button', className: `pw-assign-stage${reassign && stage.name === currentStage ? ' is-current' : ''}`, disabled: Boolean(busyStage), onClick: () => choose(stage),
        },
          h('span', { className: 'pw-assign-stage-name' }, stage.name),
          reassign && stage.name === currentStage ? h('span', { className: 'pw-assign-current' }, T('当前')) : null,
          h('span', { className: 'pw-assign-stage-meta' }, T`${safeArray(stage.items).length} 项产出`),
          busyStage === stage.name ? h('span', { className: 'pw-assign-stage-busy' }, T('归入中…')) : h(Icon, { name: 'arrow', size: 13 })))),
      error && h('p', { className: 'pw-assign-error', role: 'alert' }, error),
      h('p', { className: 'pw-assign-hint' }, T('只会记录到工作台状态，不会改写你的 outputs.v1.json。')))
    }

    function HubTab({ project, state }) {
      const [removing, setRemoving] = useState('')
      const [stageDeleting, setStageDeleting] = useState('')
      const [newStageName, setNewStageName] = useState('')
      const [addingStage, setAddingStage] = useState(false)
      const [dragStage, setDragStage] = useState('')
      const [dragOverStage, setDragOverStage] = useState('')
      const [reorderingStages, setReorderingStages] = useState(false)
      const hub = hubProjectFor(state, project)
      const itemKey = (it) => {
        const main = safeArray(it && it.files)[0] || null
        return `${it && it.name ? it.name : ''}|${main && main.path ? main.path : ''}`
      }
      async function removeOutput(it) {
        const all = safeArray(it && it.files)
        const main = all[0] || null
        const title = it && it.name ? it.name : (main && main.name ? main.name : '')
        const path = main && main.path ? main.path : ''
        const key = itemKey(it)
        if (removing) return
        setRemoving(key)
        try {
          await post(`/projects/${encodeURIComponent(project.id)}/ignore-output`, { path, title })
          uiStore.notify(T`已移除「${title || T('未命名文档')}」，后续搜索不再收入`, 'success')
        } catch (error) {
          uiStore.notify(String(error?.message || error || T('移除失败')), 'error')
        }
        setRemoving('')
      }
      const stageKeyOf = (st) => (st && (st.key || st.name) ? String(st.key || st.name) : '')
      async function handleDeleteStage(st) {
        const key = stageKeyOf(st)
        if (!key || stageDeleting) return
        const count = safeArray(st.items).length
        setStageDeleting(key)
        try {
          await deleteStageApi(project.id, { key, name: st.name }, count)
        } catch (error) {
          uiStore.notify(String(error?.message || error || T('删除失败')), 'error')
        }
        setStageDeleting('')
      }
      async function handleAddStage() {
        const name = newStageName.trim()
        if (!name || addingStage) return
        setAddingStage(true)
        try {
          await addStageApi(project.id, name)
          setNewStageName('')
        } catch (error) {
          uiStore.notify(String(error?.message || error || T('添加失败')), 'error')
        }
        setAddingStage(false)
      }
      async function moveStageTo(sourceKey, targetKey) {
        if (!sourceKey || !targetKey || sourceKey === targetKey || reorderingStages) return
        const keys = safeArray(hub && hub.stages).map(stageKeyOf).filter(Boolean)
        const from = keys.indexOf(sourceKey)
        const to = keys.indexOf(targetKey)
        if (from < 0 || to < 0 || from === to) return
        const next = keys.slice()
        const [moved] = next.splice(from, 1)
        next.splice(to, 0, moved)
        setReorderingStages(true)
        try {
          await reorderStageApi(project.id, next)
        } catch (error) {
          uiStore.notify(String(error?.message || error || T('调整顺序失败')), 'error')
        }
        setReorderingStages(false)
      }
      const addStageBar = h('section', { className: 'pw-hub-stage pw-hub-add-stage' },
        h('div', { className: 'pw-hub-stage-head' },
          h('span', { className: 'pw-hub-num' }, '＋'),
          h('h3', { className: 'pw-hub-stage-name' }, T('添加环节'))),
        h('div', { className: 'pw-inline-add' },
          h('input', {
            className: 'pw-input',
            placeholder: T('新环节名称'),
            value: newStageName,
            disabled: addingStage,
            onChange: (event) => setNewStageName(event.target.value),
            onKeyDown: (event) => { if (event.key === 'Enter') { event.preventDefault(); void handleAddStage() } },
          }),
          h('button', { type: 'button', className: 'pw-btn pw-btn--sm pw-btn--primary', disabled: addingStage || !newStageName.trim(), onClick: () => { void handleAddStage() } },
            addingStage ? T('添加中…') : T('添加环节'))))
      const empty = !hub || (safeArray(hub.stages).length === 0 && safeArray(hub.pending).length === 0)
      const foldersPanel = h(ProjectFoldersPanel, { project })
      if (empty) {
        return h('div', { className: 'pw-hub' },
          foldersPanel,
          h('div', { className: 'pw-card' }, h(EmptyCopy, null, T('这个项目还没有环节产出。在项目对话里让助手扫描资料、建立环节并归入文档后，会显示在这里和「项目脑图」。'))),
          addStageBar)
      }
      const stats = hubStats(hub)
      const pending = safeArray(hub.pending)
      return h('div', { className: 'pw-hub' },
        foldersPanel,
        h('div', { className: 'pw-hub-summary' },
          h('div', { className: 'pw-hub-stat' }, h('b', null, String(stats.stages).padStart(2, '0')), h('span', null, T('环节'))),
          h('div', { className: 'pw-hub-stat' }, h('b', null, String(stats.items).padStart(2, '0')), h('span', null, T('产出条目'))),
          h('div', { className: 'pw-hub-stat' }, h('b', null, String(stats.files).padStart(2, '0')), h('span', null, T('文件及目录'))),
          h('div', { className: 'pw-hub-stat is-warn' }, h('b', null, String(stats.empty).padStart(2, '0')), h('span', null, T('暂无材料的环节'))),
          h('div', { className: 'pw-hub-src' }, T('文档链接来自工作台环节产出'), hub.generatedAt ? T`快照 ${hub.generatedAt}` : '')),
        h('p', { className: 'pw-hub-note pw-hub-reassign-hint' }, T('双击已归入文档的标题，可以重新选择它所属的环节。')),
        h('p', { className: 'pw-hub-note pw-hub-reassign-hint' }, T('双击环节名称可编辑；拖动左侧把手调整顺序，右侧可删除，页面底部可添加新环节。')),
        pending.length > 0 && h('section', { className: 'pw-hub-stage' },
          h('div', { className: 'pw-hub-stage-head' },
            h('span', { className: 'pw-hub-num' }, '＋'),
            h('h3', { className: 'pw-hub-stage-name' }, T('待归入')),
            h(Chip, { tone: 'warn' }, T('待确认')),
            h('span', { className: 'pw-hub-count' }, T`${pending.length} 项新资料`)),
            h('p', { className: 'pw-hub-note' }, T('已自动发现、但尚未唯一匹配到环节的新文档；点击文件标题选择要归入的环节，也可直接打开查看。误入的文档可点右侧删除，移除后下次搜索不再收入。')),
          h('div', { className: 'pw-hub-grid' }, pending.map((it, ii) => {
            const all = safeArray(it.files), main = all[0] || null
            return h('article', { key: ii, className: 'pw-hub-item' },
              h('div', { className: 'pw-hub-item-head' },
                h('div', { className: 'pw-hub-item-text' },
                  h('button', { type: 'button', className: 'pw-hub-item-title pw-hub-pick', title: T('点击选择要归入的环节'), onClick: () => uiStore.openModal({ type: 'assignOutput', projectId: project.id, item: it }) }, it.name, h(Icon, { name: 'arrow', size: 11 })),
                  h('div', { className: 'pw-hub-item-meta' }, main ? h(React.Fragment, null, h('span', { className: 'pw-hub-ftype' }, main.type), main.version ? h('span', null, `V${main.version}`) : null, main.date ? h('span', null, main.date) : null) : h('span', null, T('无可用文件')))),
                h('div', { className: 'pw-hub-item-actions' },
                  main && (main.path || main.url) && h('a', { className: 'pw-hub-open', ...(main.path ? docPathProps(main.path) : docAnchorProps(main.url)), title: main.name }, T('打开 '), main.type, h(Icon, { name: 'external', size: 12 })),
                  h('button', { type: 'button', className: 'pw-hub-remove', title: T('移除并忽略（下次不再收入）'), 'aria-label': T('移除并忽略（下次不再收入）'), disabled: Boolean(removing), onClick: () => removeOutput(it) }, removing === itemKey(it) ? T('移除中…') : h(Icon, { name: 'trash', size: 13 })))))
          }))),
        safeArray(hub.stages).map((st, si) => h('section', {
          key: si,
          className: 'pw-hub-stage' + (dragOverStage && dragOverStage === stageKeyOf(st) ? ' is-drag-over' : ''),
          onDragOver: (event) => {
            const targetKey = stageKeyOf(st)
            if (!dragStage || dragStage === targetKey) return
            event.preventDefault()
            if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
            if (dragOverStage !== targetKey) setDragOverStage(targetKey)
          },
          onDrop: (event) => {
            event.preventDefault()
            const targetKey = stageKeyOf(st)
            const source = dragStage || (event.dataTransfer && event.dataTransfer.getData('text/plain')) || ''
            setDragStage('')
            setDragOverStage('')
            if (source && source !== targetKey) void moveStageTo(source, targetKey)
          },
          onDragLeave: (event) => {
            const targetKey = stageKeyOf(st)
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setDragOverStage((current) => current === targetKey ? '' : current)
            }
          },
        },
          h('div', { className: 'pw-hub-stage-head' },
            h('span', {
              className: 'pw-drag-handle',
              draggable: !reorderingStages,
              title: T('拖动调整环节顺序'),
              'aria-label': T('拖动调整环节顺序'),
              onClick: (event) => event.stopPropagation(),
              onDragStart: (event) => {
                const key = stageKeyOf(st)
                event.stopPropagation()
                if (event.dataTransfer) {
                  event.dataTransfer.effectAllowed = 'move'
                  event.dataTransfer.setData('text/plain', key)
                }
                setDragStage(key)
              },
              onDragEnd: () => { setDragStage(''); setDragOverStage('') },
            }, '⋮⋮'),
            h('span', { className: 'pw-hub-num' }, String(si + 1).padStart(2, '0')),
            h(InlineEditText, {
              value: st.name,
              as: 'h3',
              className: 'pw-hub-stage-name pw-stage-inline',
              ariaLabel: T('环节名称'),
              disabled: stageDeleting === stageKeyOf(st),
              onSave: (next) => renameStageApi(project.id, stageKeyOf(st), next),
            }),
            h(Chip, { tone: String(st.status || '').startsWith('待') ? 'warn' : 'success' }, st.status || T('待梳理')),
            st.unread > 0 && h('span', { className: 'pw-hub-update' }, T`${st.unread} 条更新`),
            h('span', { className: 'pw-hub-count' }, T`${safeArray(st.items).length} 项产出`),
            h('button', { type: 'button', className: 'pw-hub-stage-del', title: T('删除环节'), 'aria-label': T('删除环节'), disabled: stageDeleting === stageKeyOf(st), onClick: () => { void handleDeleteStage(st) } },
              stageDeleting === stageKeyOf(st) ? T('删除中…') : h(Icon, { name: 'trash', size: 12 }))),
          st.note && h('p', { className: 'pw-hub-note' }, st.note),
          safeArray(st.items).length === 0
            ? h('p', { className: 'pw-hub-empty' }, T('这个环节尚未关联产出。'))
            : h('div', { className: 'pw-hub-grid' }, safeArray(st.items).map((it, ii) => {
                const all = safeArray(it.files)
                const live = all.filter(f => f && !f.source)
                const shown = live.length ? live : all
                const main = shown[0] || null
                const extra = shown.slice(1)
                return h('article', { key: ii, className: 'pw-hub-item' },
                  h('div', { className: 'pw-hub-item-head' },
                    h('div', {
                      className: 'pw-hub-item-text pw-hub-reassign',
                      title: T('双击重新选择所属环节'),
                      onDoubleClick: (event) => {
                        event.preventDefault()
                        event.stopPropagation()
                        uiStore.openModal({ type: 'assignOutput', projectId: project.id, item: it, currentStage: st.name })
                      },
                    },
                      h('div', { className: 'pw-hub-item-title' }, it.name,
                        it.unread > 0 && h('span', { className: 'pw-hub-update' }, T`${it.unread} 条更新`),
                        it.missingLatest && h(Chip, { tone: 'warn' }, T`历史最高 V${it.highest} · 原件缺失`)),
                      h('div', { className: 'pw-hub-item-meta' },
                        main ? h(React.Fragment, null,
                          h('span', { className: 'pw-hub-ftype' }, main.type),
                          main.version ? h('span', null, T`最新 V${main.version}`) : null,
                          main.date ? h('span', null, main.date) : null,
                          shown.length > 1 ? h('span', null, T`${shown.length} 个文件`) : null,
                          it.classification && !it.classification.stage && safeArray(it.classification.candidates).length > 0
                            ? h('span', null, T('建议：{0}（{1}%）', it.classification.candidates[0].name, Math.round(Number(it.classification.candidates[0].confidence || 0) * 100)))
                            : null
                        ) : h('span', null, T('关联失效')))),
                    h('div', { className: 'pw-hub-item-actions' },
                      main && (main.path || main.url)
                        ? h('a', { className: 'pw-hub-open', ...(main.path ? docPathProps(main.path) : docAnchorProps(main.url)), title: main.name }, T('打开 '), main.type, h(Icon, { name: 'external', size: 12 }))
                        : main ? h('span', { className: 'pw-hub-dead' }, T('不可打开')) : null,
                      h('button', { type: 'button', className: 'pw-hub-remove', title: T('移除并忽略（下次不再收入）'), 'aria-label': T('移除并忽略（下次不再收入）'), disabled: Boolean(removing), onClick: () => removeOutput(it) }, removing === itemKey(it) ? T('移除中…') : h(Icon, { name: 'trash', size: 13 })))),
                  extra.length > 0 && h('div', { className: 'pw-hub-extra' },
                    extra.slice(0, 4).map((ff, k) => (ff.path || ff.url)
                      ? h('a', { key: k, className: 'pw-hub-mini', ...(ff.path ? docPathProps(ff.path) : docAnchorProps(ff.url)), title: ff.name }, ff.type, ff.version ? ` V${ff.version}` : '')
                      : h('span', { key: k, className: 'pw-hub-mini is-dead' }, ff.type, ff.version ? ` V${ff.version}` : '')),
                    extra.length > 4 && h('span', { className: 'pw-hub-more' }, `+${extra.length - 4}`)))
              })))),
        addStageBar
      )
    }

    function mindmapClip(value, max) {
      const text = String(value == null ? '' : value).replace(/\s+/g, ' ').trim()
      if (!text) return ''
      return text.length > max ? text.slice(0, Math.max(1, max - 1)) + '…' : text
    }

    function mindmapExt(raw) {
      const m = String(raw || '').toLowerCase().match(/\.([a-z0-9]{1,8})(?:$|[?#])/)
      return m ? m[1].toUpperCase() : ''
    }

    function mindmapJoinPath(base, rel) {
      if (!base) return rel
      return String(base).replace(/\\/g, '/').replace(/\/+$/, '') + '/' + String(rel).replace(/\\/g, '/').replace(/^\/+/, '')
    }

    function mindmapResolveFile(raw, cwd) {
      const s = String(raw || '').trim()
      if (!s) return ''
      if (/^https?:\/\//i.test(s)) return s
      let p = s.replace(/\\/g, '/')
      if (/^file:\/\//i.test(p)) { try { p = decodeURIComponent(p.replace(/^file:\/\/\/?/i, '')) } catch { /* keep */ } }
      if (/^[A-Za-z]:\//.test(p) || p.startsWith('/')) return p
      if (!cwd) return ''
      return mindmapJoinPath(String(cwd).replace(/\\/g, '/'), p)
    }

    // A node target is either a real local file/directory path (opened by the
    // OS default app through the Host) or an external web URL (kept as link).
    function mindmapOpenTarget(raw, cwd) {
      const s = String(raw || '').trim()
      if (!s) return { path: '', url: '' }
      if (/^https?:\/\//i.test(s)) return { path: '', url: s }
      const abs = mindmapResolveFile(s, cwd)
      return { path: abs || '', url: '' }
    }

    function mindmapCwd(project, state) {
      const sessions = safeArray(state && state.sessions)
      const ids = new Set(safeArray(project.conversations).map(c => c && c.sessionId).filter(Boolean))
      for (const s of sessions) if (s && ids.has(s.id) && s.cwd) return String(s.cwd)
      for (const s of sessions) if (s && s.cwd) return String(s.cwd)
      return ''
    }

    // 自动生成每个项目的脑图分支：环节产出（工作台自有数据）+ 项目档案中的内容作品 / 资料素材 /
    // 里程碑 / 下一步 / 风险 / 对话分支。项目资料增加时随 state 轮询自动更新，无需手工维护。
    function buildMindmapBranches(project, hub, state) {
      const branches = []
      const cwd = mindmapCwd(project, state)
      const normKey = v => String(v || '').replace(/\\/g, '/').trim().toLowerCase()
      const seenFiles = new Set()
      const add = (branch) => { if (branch && Array.isArray(branch.items) && branch.items.length > 0) branches.push(branch) }

      if (hub) {
        const stages = safeArray(hub.stages)
        const pending = safeArray(hub.pending)
        const stageList = pending.length
          ? [...stages, { name: T('待归入'), status: T('待确认'), note: T('自动发现但尚未归入环节'), unread: 0, items: pending, pending: true }]
          : stages
        stageList.forEach((st, si) => {
          const items = []
          safeArray(st.items).forEach(it => {
            const all = safeArray(it.files)
            for (const f of all) if (f && f.path) seenFiles.add(normKey(f.path))
            const live = all.filter(f => f && !f.source)
            const main = (live.length ? live : all)[0] || null
            if (!main) {
              items.push({ title: it.name, meta: T('原件缺失 / 关联失效'), dead: true })
              return
            }
            const classification = it.classification || {}
            const suggestion = !classification.stage && safeArray(classification.candidates).length > 0
              ? ` · ${T('建议：{0}（{1}%）', classification.candidates[0].name, Math.round(Number(classification.candidates[0].confidence || 0) * 100))}`
              : ''
            const meta = `${main.type || mindmapExt(main.name) || T('文档')}${main.version ? T(' · 最新 V') + main.version : ''}${main.date ? ' · ' + main.date : ''}${all.length > 1 ? ' · ' + all.length + T(' 个版本') : ''}${suggestion}`
            const target = main.path ? { path: String(main.path), url: '' } : mindmapOpenTarget(main.url, cwd)
            items.push({ title: it.name, meta, path: target.path, url: target.url, tooltip: main.name || it.name, dead: !target.path && !target.url, unread: Number(it.unread || 0) })
          })
          branches.push({
            key: 'hub-' + si,
            title: st.name,
            stageKey: st.pending ? '' : (st.key || st.name),
            isStage: !st.pending,
            tone: st.pending ? 'todo' : 'stage',
            sub: T`${st.status || T('待梳理')} · ${items.length} 项产出${st.unread > 0 ? T` · ${st.unread} 条更新` : ''}`,
            items,
            collapsedByDefault: true,
            tip: st.pending ? T('自动发现但尚未归入环节') : (st.note || ''),
          })
        })
      }

      const workType = { article: T('博文'), video: T('视频'), animation: T('动画'), slides: T('幻灯片'), card: T('卡片'), other: T('其他') }
      const works = []
      safeArray(project.productions).forEach(pr => {
        if (!pr) return
        const versions = safeArray(pr.versions)
        const lastVer = versions.length ? versions[versions.length - 1] : null
        const art = pr.artifactPath || (lastVer && (lastVer.artifactPath || lastVer.path)) || ''
        const target = mindmapOpenTarget(art, cwd)
        works.push({
          title: pr.title || T('未命名作品'),
          meta: `${workType[pr.type] || pr.type || T('作品')}${pr.version ? ' · ' + pr.version : ''}${pr.stage ? ' · ' + pr.stage : ''}${versions.length > 1 ? ' · ' + versions.length + T(' 版') : ''}`,
          path: target.path,
          url: target.url,
          tooltip: pr.notes || pr.title || '',
          dead: !target.path && !target.url,
        })
      })
      safeArray(project.publications).forEach(pub => {
        if (!pub) return
        const target = mindmapOpenTarget(pub.url || pub.path || '', cwd)
        works.push({
          title: pub.title || pub.name || T('未命名发布'),
          meta: T`发布${pub.platform ? ' · ' + pub.platform : ''}${pub.status ? ' · ' + pub.status : ''}`,
          path: target.path,
          url: target.url,
          tooltip: pub.notes || '',
          dead: !target.path && !target.url,
        })
      })
      safeArray(project.releases).forEach(rel => {
        if (!rel) return
        works.push({
          title: rel.name || rel.title || rel.version || T('版本记录'),
          meta: T`版本${rel.version ? ' ' + rel.version : ''}${rel.status ? ' · ' + rel.status : ''}${rel.date ? ' · ' + rel.date : ''}`,
          tooltip: rel.notes || '',
        })
      })
      add({ key: 'works', title: T('内容作品'), tone: 'work', sub: T`${works.length} 项产出与版本`, items: works, collapsedByDefault: works.length > 8 })

      const materials = []
      safeArray(project.assets).forEach(a => {
        if (!a) return
        const rawPath = a.path || ''
        const key = normKey(rawPath || a.url)
        if (rawPath && seenFiles.has(key)) return
        const isLink = a.kind === 'link' || /^https?:\/\//i.test(a.url || '')
        let target = { path: '', url: '' }
        if (a.url && /^https?:\/\//i.test(a.url)) target = { path: '', url: a.url }
        else target = mindmapOpenTarget(rawPath || a.url || '', cwd)
        const type = isLink ? T('链接') : (mindmapExt(rawPath) || mindmapExt(a.url) || T('资料'))
        materials.push({
          title: a.label || a.name || T('未命名资料'),
          meta: `${type}${a.notes ? ' · ' + mindmapClip(a.notes, 24) : ''}`,
          path: target.path,
          url: target.url,
          tooltip: a.notes || rawPath || a.url || '',
          dead: !target.path && !target.url,
        })
        if (rawPath) seenFiles.add(key)
      })
      add({ key: 'materials', title: T('资料与素材'), tone: 'asset', sub: T`${materials.length} 份资料`, items: materials, collapsedByDefault: materials.length > 8 })

      const overview = []
      if (project.summary) overview.push({ title: mindmapClip(project.summary, 64), meta: T('项目定义'), tooltip: project.summary })
      if (project.statusSummary) overview.push({ title: mindmapClip(project.statusSummary, 64), meta: T('当前近况'), tooltip: project.statusSummary })
      const intent = project.intent || {}
      if (intent.successCriteria) overview.push({ title: mindmapClip(intent.successCriteria, 64), meta: T('成功标准'), tooltip: intent.successCriteria })
      if (intent.targetAudience) overview.push({ title: mindmapClip(intent.targetAudience, 64), meta: T('面向对象'), tooltip: intent.targetAudience })
      const plan = project.plan || {}
      if (plan.outOfScope) overview.push({ title: mindmapClip(plan.outOfScope, 64), meta: T('范围之外'), tooltip: plan.outOfScope })
      add({ key: 'overview', title: T('项目概览'), tone: 'info', sub: T('定义 · 目标 · 边界'), items: overview, collapsedByDefault: false })

      const statusText = { done: T('已完成'), todo: T('待办'), doing: T('进行中'), blocked: T('阻塞'), dropped: T('已放弃') }
      const miles = safeArray(plan.milestones).map(m => ({
        title: m.title || T('未命名里程碑'),
        meta: `${statusText[m.status] || m.status || T('待办')}${m.due ? ' · ' + m.due : ''}${m.notes ? ' · ' + mindmapClip(m.notes, 24) : ''}`,
        tooltip: m.notes || m.title || '',
      }))
      add({ key: 'milestones', title: T('里程碑'), tone: 'stage', sub: T`${miles.length} 项`, items: miles, collapsedByDefault: miles.length > 8 })

      const nexts = safeArray(project.nextActions).map(a => ({
        title: a.title || T('未命名待办'),
        meta: `${a.done ? T('已完成') : T('待办')}${a.due ? ' · ' + a.due : ''}`,
        tooltip: a.title || '',
      }))
      add({ key: 'next', title: T('下一步'), tone: 'todo', sub: T`${nexts.filter(x => x.meta.indexOf(T('已完成')) !== 0).length} 项未完成`, items: nexts, collapsedByDefault: nexts.length > 8 })

      const sevText = { high: T('高'), medium: T('中'), low: T('低') }
      const risks = safeArray(project.challenges).map(c => ({
        title: c.title || T('未命名风险'),
        meta: `${sevText[c.severity] || c.severity || T('风险')} · ${c.status || 'open'}`,
        tooltip: c.detail || c.title || '',
      }))
      add({ key: 'risks', title: T('难点与风险'), tone: 'risk', sub: T`${risks.length} 项`, items: risks, collapsedByDefault: risks.length > 8 })

      const convs = safeArray(project.conversations)
        // Project-dedicated chats are blank until someone writes in them. Their
        // blank page looks like "new conversation", so keep them out of the mind
        // map until they actually contain messages. Every remaining node opens
        // a real conversation.
        .filter(c => {
          if (!c || !c.sessionId) return false
          if (String(c.label || '') !== '项目专属对话') return true
          const meta = safeArray(state?.sessions).find(s => s.id === c.sessionId)
          return Number(meta?.messageCount || 0) > 0
        })
        .map(c => ({
          title: c.title || c.sessionId || T('未命名对话'),
          meta: `${c.role === 'main' ? T('主对话') : T('分支')}${c.label ? ' · ' + c.label : ''}${c.archived ? T(' · 已归档') : ''}`,
          tooltip: c.sessionId || '',
          sessionId: c.sessionId || '',
        }))
      add({ key: 'conv', title: T('对话分支'), tone: 'conv', sub: T`${convs.length} 个对话`, items: convs, collapsedByDefault: convs.length > 8 })

      return branches
    }

    function MapTab({ project, state, ctx }) {
      const hub = hubProjectFor(state, project)
      const [collapsed, setCollapsed] = useState(null)
      const [newStageName, setNewStageName] = useState('')
      const [addingStage, setAddingStage] = useState(false)
      const [stageDeleting, setStageDeleting] = useState('')
      const [dragStage, setDragStage] = useState('')
      const [dragOverStage, setDragOverStage] = useState('')
      const [reorderingStages, setReorderingStages] = useState(false)
      async function handleAddStage() {
        const name = newStageName.trim()
        if (!name || addingStage) return
        setAddingStage(true)
        try {
          await addStageApi(project.id, name)
          setNewStageName('')
        } catch (error) {
          uiStore.notify(String(error?.message || error || T('添加失败')), 'error')
        }
        setAddingStage(false)
      }
      async function handleDeleteStage(st) {
        const key = st && st.stageKey ? String(st.stageKey) : ''
        if (!key || stageDeleting) return
        setStageDeleting(key)
        try {
          await deleteStageApi(project.id, { key, name: st.title }, safeArray(st.items).length)
        } catch (error) {
          uiStore.notify(String(error?.message || error || T('删除失败')), 'error')
        }
        setStageDeleting('')
      }
      async function moveStageTo(sourceKey, targetKey) {
        if (!sourceKey || !targetKey || sourceKey === targetKey || reorderingStages) return
        const keys = safeArray(hub && hub.stages).map((stage) => String(stage.key || stage.name || '')).filter(Boolean)
        const from = keys.indexOf(sourceKey)
        const to = keys.indexOf(targetKey)
        if (from < 0 || to < 0 || from === to) return
        const next = keys.slice()
        const [moved] = next.splice(from, 1)
        next.splice(to, 0, moved)
        setReorderingStages(true)
        try {
          await reorderStageApi(project.id, next)
        } catch (error) {
          uiStore.notify(String(error?.message || error || T('调整顺序失败')), 'error')
        }
        setReorderingStages(false)
      }
      const branches = buildMindmapBranches(project, hub, state)
      const defaultCollapsed = new Set()
      branches.forEach((b, i) => { if (b.collapsedByDefault) defaultCollapsed.add(i) })
      const toggle = (i) => setCollapsed(prev => {
        const next = prev === null ? new Set(defaultCollapsed) : new Set(prev)
        if (next.has(i)) next.delete(i)
        else next.add(i)
        return next
      })
      const totalItems = branches.reduce((n, b) => n + safeArray(b.items).length, 0)
      return h('div', { className: 'pw-hm' },
        h('div', { className: 'pw-hm-bar' },
          h('span', null, T('由项目档案、环节产出、内容作品、资料与素材自动生成；点击分支展开 / 收起，点击文档节点用本机默认程序打开。双击环节名称可编辑，拖动左侧把手调整环节顺序，环节右侧可删除。')),
          h('span', { className: 'pw-hm-actions' },
            h('input', {
              className: 'pw-input pw-hm-add-input',
              placeholder: T('新环节名称'),
              value: newStageName,
              disabled: addingStage,
              onChange: (event) => setNewStageName(event.target.value),
              onKeyDown: (event) => { if (event.key === 'Enter') { event.preventDefault(); void handleAddStage() } },
            }),
            h('button', { type: 'button', className: 'pw-btn pw-btn--sm pw-btn--primary', disabled: addingStage || !newStageName.trim(), onClick: () => { void handleAddStage() } },
              addingStage ? T('添加中…') : T('添加环节')),
            h('button', { type: 'button', className: 'pw-btn pw-btn--sm pw-btn--ghost', onClick: () => setCollapsed(new Set()) }, T('全部展开')),
            h('button', { type: 'button', className: 'pw-btn pw-btn--sm pw-btn--ghost', onClick: () => setCollapsed(new Set(branches.map((_, i) => i))) }, T('全部收起')))),
        h('div', { className: 'pw-hm-canvas' },
          h('div', { className: 'pw-hm-tree' },
            h('div', { className: 'pw-hm-root' },
              h('small', null, project.code || 'PROJECT'),
              h('b', null, project.name),
              h('small', null, T`${branches.length} 个分支 · ${totalItems} 项内容${hub ? T(' · 含环节产出') : ''}`)),
            h('div', { className: 'pw-hm-fork' }, branches.map((st, si) => {
              const isCollapsed = collapsed === null ? defaultCollapsed.has(si) : collapsed.has(si)
              const items = safeArray(st.items)
              const jointClass = 'pw-hm-joint' + (st.tone === 'todo' ? ' is-todo' : '') + (st.tone === 'risk' ? ' is-risk' : '') + (st.isStage && dragOverStage === st.stageKey ? ' is-drag-over' : '')
              const jointTitle = (st.tip || st.title) + (isCollapsed ? T('（点击展开）') : T('（点击收起）'))
              const joint = st.isStage && st.stageKey
                ? h('div', {
                    className: jointClass + ' pw-hm-joint--stage',
                    onClick: (event) => {
                      const target = event.target
                      if (target && typeof target.closest === 'function' && target.closest('[data-inline-edit], .pw-inline-editor, .pw-hm-stage-del, .pw-drag-handle')) return
                      toggle(si)
                    },
                    title: jointTitle,
                  },
                    h('div', { className: 'pw-hm-joint-head' },
                      h('span', {
                        className: 'pw-drag-handle pw-hm-drag',
                        draggable: !reorderingStages,
                        title: T('拖动调整环节顺序'),
                        'aria-label': T('拖动调整环节顺序'),
                        onClick: (event) => event.stopPropagation(),
                        onDragStart: (event) => {
                          event.stopPropagation()
                          if (event.dataTransfer) {
                            event.dataTransfer.effectAllowed = 'move'
                            event.dataTransfer.setData('text/plain', st.stageKey)
                          }
                          setDragStage(st.stageKey)
                        },
                        onDragEnd: () => { setDragStage(''); setDragOverStage('') },
                      }, '⋮⋮'),
                      h('b', { className: 'pw-hm-toggle-label' }, h('span', { className: 'pw-hm-sign' }, isCollapsed ? '＋' : '−'), String(si + 1).padStart(2, '0')),
                      h(InlineEditText, {
                        value: st.title,
                        as: 'span',
                        className: 'pw-hm-stage-name',
                        ariaLabel: T('环节名称'),
                        disabled: stageDeleting === st.stageKey,
                        onSave: (next) => renameStageApi(project.id, st.stageKey, next),
                      }),
                      h('button', { type: 'button', className: 'pw-hm-stage-del', title: T('删除环节'), 'aria-label': T('删除环节'), disabled: stageDeleting === st.stageKey, onClick: (event) => { event.stopPropagation(); void handleDeleteStage(st) } },
                        stageDeleting === st.stageKey ? h('span', { className: 'pw-hm-stage-del-busy' }, T('删除中…')) : h(Icon, { name: 'trash', size: 11 }))),
                    h('small', null, st.sub || T`${items.length} 项`))
                : h('button', {
                    type: 'button',
                    className: jointClass,
                    onClick: () => toggle(si),
                    'aria-expanded': isCollapsed ? 'false' : 'true',
                    title: jointTitle,
                  },
                    h('b', null, h('span', { className: 'pw-hm-sign' }, isCollapsed ? '＋' : '−'), String(si + 1).padStart(2, '0'), ' ', st.title),
                    h('small', null, st.sub || T`${items.length} 项`))
              return h('div', {
                key: si,
                className: 'pw-hm-limb pw-hm-twig',
                onDragOver: st.isStage && st.stageKey ? (event) => {
                  if (!dragStage || dragStage === st.stageKey) return
                  event.preventDefault()
                  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
                  if (dragOverStage !== st.stageKey) setDragOverStage(String(st.stageKey))
                } : undefined,
                onDrop: st.isStage && st.stageKey ? (event) => {
                  event.preventDefault()
                  const source = dragStage || (event.dataTransfer && event.dataTransfer.getData('text/plain')) || ''
                  const targetKey = String(st.stageKey)
                  setDragStage('')
                  setDragOverStage('')
                  if (source && source !== targetKey) void moveStageTo(source, targetKey)
                } : undefined,
                onDragLeave: st.isStage && st.stageKey ? (event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) {
                    setDragOverStage((current) => current === String(st.stageKey) ? '' : current)
                  }
                } : undefined,
              },
                joint,
                !isCollapsed && items.length > 0 && h('div', { className: 'pw-hm-fork pw-hm-fork--leaf' }, items.map((it, ii) => {
                  const inner = [h('b', { key: 't', className: 'pw-hm-leaf-title' }, it.title)]
                  if (it.meta) inner.push(h('small', { key: 'm' }, it.meta))
                  if (it.unread > 0) inner.push(h('span', { key: 'u', className: 'pw-hm-update' }, T`${it.unread} 条更新`))
                  return h('div', { key: ii, className: 'pw-hm-limb' }, it.sessionId
                    ? h('button', { type: 'button', className: 'pw-hm-leaf is-session', onClick: () => canOpenSession(ctx, it.sessionId), title: it.tooltip || it.title }, inner)
                    : (it.path || it.url)
                      ? h('a', { className: 'pw-hm-leaf', ...(it.path ? docPathProps(it.path) : docAnchorProps(it.url)), title: it.tooltip || it.title }, inner)
                      : h('span', { className: 'pw-hm-leaf ' + (it.dead ? 'is-dead' : 'is-static'), title: it.tooltip || it.title }, inner))
                })))
            })))))
    }

    function projectWorkspaceFor(ctx, project, state) {
      try {
        const get = (name) => typeof ctx?.get === 'function' ? ctx.get(name) : ctx?.[name]
        const items = safeArray(get('workspaces')?.list?.getSnapshot?.()?.items)
        const convs = safeArray(project.conversations)
        for (const conv of convs) {
          const hit = items.find(w => safeArray(w.sessionIds).includes(conv.sessionId))
          if (hit) return { id: hit.workspaceId, path: hit.path || '', title: hit.title || hit.path || T('工作区') }
        }
        for (const conv of convs) {
          const s = safeArray(state?.sessions).find(x => x.id === conv.sessionId)
          if (s && s.cwd) {
            const hit = items.find(w => w.path && w.path.toLowerCase() === String(s.cwd).toLowerCase())
            if (hit) return { id: hit.workspaceId, path: hit.path || '', title: hit.title || hit.path || T('工作区') }
          }
        }
        if (items.length === 1) return { id: items[0].workspaceId, path: items[0].path || '', title: items[0].title || items[0].path || T('工作区') }
      } catch { /* optional */ }
      return null
    }

    function assistPresets() {
      return [
        [T('汇总近况'), T('请根据这个项目的环节产出和最近对话，写一份简洁的项目近况摘要：已完成什么、正在做什么、接下来 3 件最优先的事。')],
        [T('检查缺口'), T('请检查这个项目各环节目前还缺哪些材料、证据或数据，按优先级列出最需要补的 3 项，并说明原因。')],
        [T('归位新资料'), T('请扫描今天新产出的资料，把尚未归入环节的文档归到合适的环节；无法确定的列出来问我。')],
        [T('更新项目说明'), T('请根据最新进展更新这个项目在工作台里的项目说明与下一步行动，改掉过时或含糊的表述。')],
      ]
    }

    function AssistantTab({ project, state, ctx }) {
      const [text, setText] = useState('')
      const hub = hubProjectFor(state, project)
      const stats = hub ? hubStats(hub) : null
      const workspace = projectWorkspaceFor(ctx, project, state)
      const conversations = safeArray(project.conversations)
      const main = conversations.find(c => c.role === 'main') || conversations[0] || null
      const pending = hub ? safeArray(hub.pending).length : 0
      function buildPrompt() {
        const lines = [T('【项目工作台 · 项目指令】'), T`项目：${project.name}（${project.code || project.id}）`]
        if (project.description) lines.push(T`项目说明：${project.description}`)
        if (stats) lines.push(T`项目环节：${stats.stages} 个 · 产出条目 ${stats.items} 项 · 文件及目录 ${stats.files} 个${pending ? T` · 待归入 ${pending} 项` : ''}`)
        if (workspace) lines.push(T`工作区：${workspace.title}`)
        lines.push('', T('请围绕该项目完成下面这条指令。先读取项目现状（工作台档案、环节产出与相关文档），完成后汇报你改了什么、还有什么没做：'), '', text.trim())
        return lines.join('\n')
      }
      function submit() {
        const body = text.trim()
        if (!body) { uiStore.notify(T('先写下要对该项目下达的指令'), 'error'); return }
        try {
          const get = (name) => typeof ctx?.get === 'function' ? ctx.get(name) : ctx?.[name]
          const svc = get('uiWorkspace')
          if (!svc || typeof svc.startSession !== 'function') throw new Error(T('会话服务不可用'))
          const options = { prompt: buildPrompt(), whenDraftExists: 'replace' }
          if (workspace && workspace.id) svc.startSession(workspace.id, options)
          else svc.startSession(undefined, options)
          uiStore.notify(T('已打开新对话并带入指令；检查后按发送即可执行'), 'success')
          setText('')
        } catch (error) { uiStore.notify(String(error?.message || error || T('无法创建项目对话')), 'error') }
      }
      return h('div', { className: 'pw-asst' },
        h('div', { className: 'pw-asst-intro' },
          h('p', { className: 'pw-kicker' }, T('PROJECT ASSISTANT / 项目对话')),
          h('h3', null, T('直接对这个项目下达指令')),
          h('p', null, T('写下你要助手对这个项目做的完善或修改；点击「发送到新对话」后，DSH 会打开一个新对话，并把项目身份、现状摘要和你的指令填入输入框。你可在确认内容后按发送键执行，随后就在对话里继续与助手沟通。'))),
        h('div', { className: 'pw-asst-ws' },
          h('span', null, T('项目 '), h('b', null, project.code || project.id)),
          stats && h('span', null, T('环节 '), h('b', null, String(stats.stages)), T(' · 产出 '), h('b', null, String(stats.items)), pending ? T` · 待归入 ${pending}` : ''),
          workspace && h('span', null, T('工作区 '), h('b', null, workspace.title)),
          main && h('span', null, T('主对话 '), h('b', null, clip(main.title || main.sessionId, 28)))),
        h('div', { className: 'pw-asst-box' },
          h('label', { className: 'pw-asst-label', htmlFor: 'pw-asst-input' }, T('给你的指令')),
          h('textarea', { id: 'pw-asst-input', className: 'pw-asst-input', rows: 5, placeholder: T('例如：把今天新生成的两份报告归入对应环节，并检查预试验准备还缺什么。'), value: text, onChange: e => setText(e.target.value), onKeyDown: e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') submit() } }),
          h('div', { className: 'pw-asst-presets' }, assistPresets().map(([label, value]) => h('button', { key: label, type: 'button', className: 'pw-asst-preset', onClick: () => setText(value) }, label))),
          h('div', { className: 'pw-asst-actions' },
            h('span', { className: 'pw-asst-hint' }, T('Ctrl/⌘ + Enter 发送 · 指令会先填入新对话输入框，不会自动执行')),
            h('div', { className: 'pw-asst-buttons' },
              main && h('button', { type: 'button', className: 'pw-btn pw-btn--sm', onClick: () => canOpenSession(ctx, main.sessionId), title: T('打开当前项目主对话，继续原有上下文') }, h(Icon, { name: 'external', size: 12 }), T('打开项目主对话')),
              h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: submit, disabled: !text.trim() }, h(Icon, { name: 'spark', size: 14 }), T('发送到新对话')))),
          h('details', { className: 'pw-asst-preview' },
            h('summary', null, T('查看将带入新对话的内容')),
            h('pre', null, buildPrompt()))),
        h('p', { className: 'pw-asst-foot' }, T('想直接延续项目长期上下文，可点「打开项目主对话」在原有对话里输入；「发送到新对话」会新开一个对话，并把项目、环节和当前指令一起带过去。')))
    }

    function InlineEditText({ value, placeholder, multiline = false, onSave, as = 'p', className = '', disabled = false, ariaLabel }) {
      const [editing, setEditing] = useState(false)
      const [draft, setDraft] = useState(String(value ?? ''))
      const [busy, setBusy] = useState(false)
      const cancelRef = useRef(false)
      const savingRef = useRef(false)
      const inputRef = useRef(null)
      useEffect(() => {
        if (!editing) setDraft(String(value ?? ''))
      }, [value, editing])
      useEffect(() => {
        if (!editing || !inputRef.current) return
        try { inputRef.current.focus(); if (inputRef.current.select) inputRef.current.select() } catch { /* focus is best effort */ }
      }, [editing])
      async function commit() {
        if (busy || savingRef.current) return
        const raw = String(draft ?? '')
        const next = multiline ? raw.trim() : raw.replace(/\s+/g, ' ').trim()
        if (next === String(value ?? '').trim()) { setEditing(false); return }
        savingRef.current = true
        setBusy(true)
        let ok = true
        try { ok = await onSave(next) } catch (error) {
          ok = false
          uiStore.notify(String(error?.message || error || T('保存失败')), 'error')
        }
        savingRef.current = false
        setBusy(false)
        if (ok !== false) setEditing(false)
      }
      function cancel() {
        cancelRef.current = true
        setEditing(false)
      }
      if (editing) {
        return h(multiline ? 'textarea' : 'input', {
          ref: inputRef,
          className: `${className} pw-inline-editor${multiline ? ' is-multiline' : ''}`,
          value: draft,
          rows: multiline ? 4 : undefined,
          disabled: busy,
          'aria-label': ariaLabel || T('双击编辑'),
          title: T('双击编辑'),
          onChange: event => setDraft(event.target.value),
          onBlur: () => {
            if (busy) return
            if (cancelRef.current) { cancelRef.current = false; return }
            void commit()
          },
          onKeyDown: event => {
            if (event.key === 'Escape') { event.preventDefault(); cancel(); return }
            if (event.key === 'Enter' && (!multiline || event.ctrlKey || event.metaKey)) {
              event.preventDefault()
              event.currentTarget.blur()
            }
          },
        })
      }
      const Tag = as || 'p'
      const hasValue = Boolean(value && String(value).trim())
      return h(Tag, {
        className: `${className} pw-inline-editable${hasValue ? '' : ' is-placeholder'}`,
        title: T('双击编辑'),
        'data-inline-edit': 'true',
        onDoubleClick: event => {
          if (disabled) return
          event.preventDefault()
          event.stopPropagation()
          cancelRef.current = false
          setDraft(String(value ?? ''))
          setEditing(true)
        },
      }, hasValue ? value : (placeholder || ''))
    }

    function ProjectDetail({ project, state, catalog, ui, ctx }) {
      const updateBusy = ui.reviewBusy || state.review.running
      const isArchived = project.status === 'archived'
      const stage = stageMeta(catalog, project.stage)
      const stages = safeArray(catalog.devStages)
      const activeIndex = stages.findIndex(s => s.id === project.stage)
      const hub = hubProjectFor(state, project)
      const hubCount = hub ? safeArray(hub.stages).reduce((n, st) => n + safeArray(st.items).length, 0) : 0
      const tabs = [
        ['overview', T('项目档案')],
        ['hub', T('环节产出'), hubCount],
        ['map', T('项目脑图')],
        ['versions', T('版本与发布'), safeArray(project.releases).length],
        ['publishing', T('内容作品'), safeArray(project.productions).length + safeArray(project.publications).length],
        ['conversations', T('对话分支'), safeArray(project.conversations).length],
      ]
      async function setStage(nextStage) {
        if (nextStage === project.stage) return
        await savePatch(project.id, { stage: nextStage }, T`开发阶段已设为 ${stageMeta(catalog, nextStage).label}`)
      }
      async function toggleAuto() {
        await savePatch(project.id, { autoUpdate: !project.autoUpdate }, !project.autoUpdate ? T('已开启自动内容更新') : T('已关闭自动内容更新；已归档数据不受影响'))
      }
      const activeTab = tabs.some(([id]) => id === ui.tab) ? ui.tab : 'overview'
      return h(React.Fragment, null,
        h('div', { className: 'pw-project-head' },
          h('div', { className: 'pw-project-kicker' },
            h('span', null, project.code), h('span', null, '·'), h('span', null, labelOf(catalog, 'projectTypes', project.type, project.type)),
            h('span', null, '·'), h('span', null, T`最近更新 ${formatTime(project.updatedAt, 'full')}`)),
          h('div', { className: 'pw-project-title-row' },
            h(InlineEditText, {
              as: 'h2', className: 'pw-project-title', value: project.name, disabled: isArchived,
              ariaLabel: T('项目名称'),
              onSave: async next => {
                if (!next) { uiStore.notify(T('项目名称不能为空'), 'error'); return false }
                return savePatch(project.id, { name: next }, T('已保存修改'))
              },
            }),
            h('div', { className: 'pw-project-actions' },
              h('button', { type: 'button', className: 'pw-btn pw-btn--sm', title: T('双击档案中的标题、简介、近况、初衷或规划可直接编辑'), onClick: () => uiStore.openModal({ type: 'editProject', projectId: project.id }) }, h(Icon, { name: 'edit', size: 13 }), T('编辑档案')),
              !isArchived && h('button', { type: 'button', className: 'pw-btn pw-btn--sm', disabled: updateBusy, onClick: () => runReviewAction('manual', [project.id]) }, h(Icon, { name: 'spark', size: 13 }), T('整理此项目')),
              isArchived
                ? h('button', { type: 'button', className: 'pw-btn pw-btn--sm', onClick: () => savePatch(project.id, { status: 'active' }, T('项目已恢复为「推进中」')) }, h(Icon, { name: 'restore', size: 13 }), T('恢复项目'))
                : h('button', { type: 'button', className: 'pw-btn pw-btn--sm pw-btn--ghost', onClick: () => uiStore.openModal({ type: 'confirmArchive', projectId: project.id }) }, h(Icon, { name: 'archive', size: 13 }), T('归档')))),
          h(InlineEditText, {
            as: 'p', className: 'pw-project-summary', multiline: true, value: project.summary, disabled: isArchived,
            placeholder: T('还没有写下项目定义。用「编辑档案」补充初衷、成功标准和边界。'),
            ariaLabel: T('项目定义（一句话是什么）'),
            onSave: next => savePatch(project.id, { summary: next }, T('已保存修改')),
          }),
          isArchived && h('div', { className: 'pw-archive-banner', role: 'status' },
            h('span', null, h('b', null, T('归档项目')), T` · 已于 ${formatTime(project.archivedAt, 'date')} 归档。对话可能在 DSH 里已经隐藏，但项目档案、版本、作品与对话快照都保存在这里。`),
            h('span', { className: 'pw-chip pw-chip--ink' }, T('不计入自动整理'))),
          h('div', { className: 'pw-status-callout' },
            h('div', { className: 'pw-status-rail' }, h('span', { 'aria-hidden': 'true' }), h('span', null, 'NOW')),
            h('div', { className: 'pw-status-copy' },
              h(InlineEditText, {
                as: 'p', multiline: true, value: project.statusSummary, disabled: isArchived,
                placeholder: T('尚未整理近况。点击「整理此项目」读取关联对话中的新增内容，或先在「编辑档案」补充。'),
                ariaLabel: T('当前近况'),
                onSave: next => savePatch(project.id, { statusSummary: next }, T('已保存修改')),
              }),
              h('small', null, project.lastReviewedAt ? T`上次整理 ${formatTime(project.lastReviewedAt, 'short')} · 自动更新起点 ${formatTime(project.reviewFromAt, 'short')}` : T`尚未整理 · 自动更新起点 ${formatTime(project.reviewFromAt, 'short')} · ${project.autoUpdate ? T('自动内容更新已开启') : T('自动内容更新已关闭')}`))),
          h('div', { className: 'pw-stage-wrap' },
            h('div', { className: 'pw-stagebar', role: 'group', 'aria-label': T('开发阶段') },
              stages.map((item, index) => h('button', {
                key: item.id, type: 'button', title: item.description,
                className: `pw-stage-btn${item.id === project.stage ? ' is-active' : (activeIndex >= 0 && index < activeIndex ? ' is-done' : '')}`,
                'aria-pressed': item.id === project.stage ? 'true' : 'false',
                onClick: () => setStage(item.id),
              }, h('b', null, item.label), h('span', null, item.name)))),
            h('p', { className: 'pw-stage-desc' }, h('b', null, `${stage.label} ${stage.name} · `), stage.description || T('按你的 ai-dev-flow 阶段推进。'))),
          h('div', { className: 'pw-tabs', role: 'tablist', 'aria-label': T('项目档案分区') },
            tabs.map(([id, label, count]) => h('button', {
              key: id, type: 'button', role: 'tab', 'aria-selected': activeTab === id ? 'true' : 'false',
              className: `pw-tab${activeTab === id ? ' is-active' : ''}`, onClick: () => uiStore.set({ tab: id }),
            }, label, count ? h('em', null, String(count)) : null))),
        h('div', { className: 'pw-content' },
          updateBusy && h('div', { className: 'pw-busy', role: 'status' }, h('span', { className: 'pw-spinner', 'aria-hidden': 'true' }), T('正在读取关联对话并整理项目近况…你可以继续浏览，但暂时不要重复提交。')),
          activeTab === 'overview' && h(OverviewTab, { project, state, catalog }),
          activeTab === 'hub' && h(HubTab, { project, state }),
          activeTab === 'map' && h(MapTab, { project, state, ctx }),
          activeTab === 'versions' && h(VersionsTab, { project, state, catalog }),
          activeTab === 'publishing' && h(PublishingTab, { project, state, catalog, ctx }),
          activeTab === 'conversations' && h(ConversationsTab, { project, state, catalog, ctx }))))
    }

    function OverviewTab({ project, state, catalog }) {
      const [newAction, setNewAction] = useState('')
      const [addingAction, setAddingAction] = useState(false)
      const intent = project.intent || {}
      const plan = project.plan || {}
      const stages = catalog.devStages || []
      async function addAction() {
        const value = newAction.trim()
        if (!value || addingAction) return
        const next = [...safeArray(project.nextActions), { id: localId('act'), title: value, done: false, due: '' }]
        setAddingAction(true)
        const ok = await savePatch(project.id, { nextActions: next })
        setAddingAction(false)
        if (ok) setNewAction('')
      }
      async function toggleAction(item) {
        const next = safeArray(project.nextActions).map(a => a.id === item.id ? { ...a, done: !a.done } : a)
        await savePatch(project.id, { nextActions: next })
      }
      async function removeAction(item) {
        const next = safeArray(project.nextActions).filter(a => a.id !== item.id)
        await savePatch(project.id, { nextActions: next })
      }
      async function cycleMilestone(item) {
        const order = ['todo', 'doing', 'done']
        const nextStatus = order[(order.indexOf(item.status) + 1) % order.length]
        const next = safeArray(plan.milestones).map(m => m.id === item.id ? { ...m, status: nextStatus } : m)
        await savePatch(project.id, { plan: { milestones: next } })
      }
      async function removeMilestone(item) {
        const next = safeArray(plan.milestones).filter(m => m.id !== item.id)
        await savePatch(project.id, { plan: { milestones: next } }, T('已移除里程碑'))
      }
      async function removeChallenge(item) {
        const next = safeArray(project.challenges).filter(c => c.id !== item.id)
        await savePatch(project.id, { challenges: next }, T('已移除难点记录'))
      }
      const ms = safeArray(plan.milestones)
      return h(React.Fragment, null,
        h(SectionFrame, {
          no: '01', title: T('开发初衷'), en: 'ORIGIN / INTENT',
          actions: h(ActionLink, { onClick: () => uiStore.openModal({ type: 'editProject', projectId: project.id }) }, T('编辑档案')),
        },
        h(InlineEditText, {
          as: intent.origin ? 'blockquote' : 'p',
          className: intent.origin ? 'pw-quote' : 'pw-empty-copy',
          multiline: true, value: intent.origin,
          placeholder: T('还没有登记开发初衷。写清楚「为什么是这件事、凭什么是这个形态」，后面的取舍才有依据。'),
          ariaLabel: T('开发初衷 / 产品哲学'),
          onSave: next => savePatch(project.id, { intent: { origin: next } }, T('已保存修改')),
        }),
        h('div', { className: 'pw-meta-grid' },
          h('div', { className: `pw-meta-block${intent.targetAudience ? '' : ' is-empty'}` },
            h('span', { className: 'pw-meta-k' }, T('服务对象 / ICP')), h(InlineEditText, {
              as: 'p', className: 'pw-meta-v', multiline: true, value: intent.targetAudience,
              placeholder: T('待补充：做给谁用 / 给谁读。'), ariaLabel: T('目标用户 / 读者'),
              onSave: next => savePatch(project.id, { intent: { targetAudience: next } }, T('已保存修改')),
            })),
          h('div', { className: `pw-meta-block${intent.successCriteria ? '' : ' is-empty'}` },
            h('span', { className: 'pw-meta-k' }, T('一句话成功标准')), h(InlineEditText, {
              as: 'p', className: 'pw-meta-v', multiline: true, value: intent.successCriteria,
              placeholder: T('待补充：怎么算成？标准改了就回到 P-1。'), ariaLabel: T('一句话成功标准'),
              onSave: next => savePatch(project.id, { intent: { successCriteria: next } }, T('已保存修改')),
            }))),
        h('div', { className: 'pw-inline-facts' },
          h('span', null, T('阶段 '), h('b', null, stages.find(s => s.id === project.stage)?.label || project.stage)),
          h('span', null, T('当前版本 '), h('b', null, project.currentVersion || 'v0.1.0')),
          h('span', null, T('自动更新 '), h('b', null, project.autoUpdate ? 'ON' : 'OFF')),
          h('span', null, T('登记 '), h('b', null, formatTime(project.createdAt, 'date'))),
          safeArray(project.tags).length > 0 && h('span', null, T('标签 '), h('b', null, project.tags.join(' / '))))),
        h(SectionFrame, {
          no: '02', title: T('使用场景与痛点'), en: 'USE CASES / PAIN POINTS',
          actions: h(ActionLink, { onClick: () => uiStore.openModal({ type: 'editProject', projectId: project.id }) }, T('编辑')),
        },
        h('div', { className: 'pw-grid-2' },
          h('div', { className: 'pw-card' },
            h('div', { className: 'pw-card-k' }, h('span', null, T('使用场景 / SCENARIOS')), h('span', { className: 'pw-code' }, String(safeArray(intent.useCases).length).padStart(2, '0'))),
            safeArray(intent.useCases).length ? h('ul', { className: 'pw-list' }, intent.useCases.map((item, i) => h('li', { key: i }, item))) : h(EmptyCopy, null, T('还没有登记使用场景。'))),
          h('div', { className: 'pw-card pw-card--accent' },
            h('div', { className: 'pw-card-k' }, h('span', null, T('解决痛点 / PAIN')), h('span', { className: 'pw-code' }, String(safeArray(intent.painPoints).length).padStart(2, '0'))),
            safeArray(intent.painPoints).length ? h('ul', { className: 'pw-list is-inverse' }, intent.painPoints.map((item, i) => h('li', { key: i }, item))) : h('p', { className: 'pw-empty-copy', style: { color: 'inherit', opacity: .8 } }, T('还没有登记痛点。')))))),
        h(SectionFrame, {
          no: '03', title: T('规划与设计'), en: 'PLAN / DESIGN',
          actions: h(ActionLink, { onClick: () => uiStore.openModal({ type: 'editProject', projectId: project.id }) }, T('编辑')),
        },
        h('div', { className: 'pw-plan-body' },
          h('div', null,
            h(InlineEditText, {
              as: 'div', className: plan.design ? 'pw-prose' : 'pw-empty-copy', multiline: true, value: plan.design,
              placeholder: T('还没有规划设计。把范围、架构、路径和关键取舍写在这里。'), ariaLabel: T('规划设计'),
              onSave: next => savePatch(project.id, { plan: { design: next } }, T('已保存修改')),
            }),
            h('div', { className: 'pw-grid-2 pw-mt-12' },
              h('div', { className: 'pw-card' }, h('div', { className: 'pw-card-k' }, T('本阶段范围 / IN')), h(InlineEditText, {
                as: 'p', className: 'pw-meta-v', multiline: true, value: plan.scope, placeholder: T('待补充'), ariaLabel: T('本阶段范围 / IN'),
                onSave: next => savePatch(project.id, { plan: { scope: next } }, T('已保存修改')),
              })),
              h('div', { className: 'pw-card' }, h('div', { className: 'pw-card-k' }, T('明确不做 / OUT')), h(InlineEditText, {
                as: 'p', className: 'pw-meta-v', multiline: true, value: plan.outOfScope, placeholder: T('待补充'), ariaLabel: T('明确不做 / OUT'),
                onSave: next => savePatch(project.id, { plan: { outOfScope: next } }, T('已保存修改')),
              })))),
          h('div', { className: 'pw-card' },
            h('div', { className: 'pw-card-k' }, h('span', null, T('里程碑 / MILESTONES')), h(ActionLink, { onClick: () => uiStore.openModal({ type: 'milestone', projectId: project.id }) }, T('＋ 添加'))),
            ms.length === 0 ? h(EmptyCopy, null, T('还没有里程碑。')) : h('div', { className: 'pw-milestones' },
              ms.map(item => h('div', { key: item.id, className: `pw-milestone is-${item.status}` },
                h('button', { type: 'button', className: 'pw-step-toggle', title: item.status === 'done' ? T('已完成（点击改回待办）') : item.status === 'doing' ? T('进行中（点击标为完成）') : T('待办（点击标为进行中）'), onClick: () => cycleMilestone(item) }, item.status === 'done' ? '✓' : item.status === 'doing' ? '→' : '·'),
                h('div', null, h('span', { className: 'pw-milestone-title' }, item.title), (item.due || item.notes) && h('span', { className: 'pw-milestone-meta' }, [item.due, item.notes].filter(Boolean).join(' · '))),
                h('span', { className: 'pw-row-actions' },
                  h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon pw-btn--sm', title: T('编辑里程碑'), onClick: () => uiStore.openModal({ type: 'milestone', projectId: project.id, milestoneId: item.id }) }, h(Icon, { name: 'edit', size: 13 })),
                  h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon pw-btn--sm', title: T('删除里程碑'), onClick: () => removeMilestone(item) }, h(Icon, { name: 'close', size: 13 })))))))),
        h(SectionFrame, {
          no: '04', title: T('难点与风险'), en: 'CHALLENGES / RISKS',
          actions: h(ActionLink, { onClick: () => uiStore.openModal({ type: 'challenge', projectId: project.id }) }, T('＋ 添加')),
        },
        safeArray(project.challenges).length === 0 ? h(EmptyCopy, null, T('还没有难点记录。整理近况时，明确出现的卡点、风险与限制会补充到这里。'))
          : safeArray(project.challenges).map(item => h('div', { key: item.id, className: `pw-issue${item.status === 'resolved' ? ' is-resolved' : ''}` },
            h('div', null,
              h('div', { className: 'pw-issue-title' }, h('span', null, item.title),
                h(Chip, { tone: SEVERITY_TONE[item.severity] || 'muted' }, T`${labelOf(catalog, 'challengeSeverities', item.severity, T('中'))}风险`),
                h(Chip, null, labelOf(catalog, 'challengeStatuses', item.status, T('待解决')))),
              item.detail && h('p', { className: 'pw-issue-detail' }, item.detail)),
            h('span', { className: 'pw-row-actions' },
              h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: T('编辑难点'), onClick: () => uiStore.openModal({ type: 'challenge', projectId: project.id, challengeId: item.id }) }, h(Icon, { name: 'edit', size: 14 })),
              h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: T('移除难点'), onClick: () => removeChallenge(item) }, h(Icon, { name: 'close', size: 14 })))))),
        h(SectionFrame, { no: '05', title: T('下一步'), en: 'NEXT ACTIONS' },
          h('div', { className: 'pw-next-head' },
            h('input', { className: 'pw-input', value: newAction, placeholder: T('写下一个明确的下一步，回车添加…'), 'aria-label': T('新的下一步'), onChange: e => setNewAction(e.target.value), onKeyDown: e => { if (e.key === 'Enter') { e.preventDefault(); addAction() } } }),
            h('button', { type: 'button', className: 'pw-btn', disabled: !newAction.trim() || addingAction, onClick: addAction }, T('＋ 添加'))),
          safeArray(project.nextActions).length === 0 ? h(EmptyCopy, null, T('还没有下一步。确认后的收工整理会把对话里明确的待办补充到这里。'))
            : safeArray(project.nextActions).map(item => h('div', { key: item.id, className: 'pw-next-row' },
              h('input', { type: 'checkbox', className: 'pw-check', checked: Boolean(item.done), 'aria-label': T`标记${item.title}`, onChange: () => toggleAction(item) }),
              h('span', { className: item.done ? 'is-done' : '' }, item.title, item.due && h('span', { className: 'pw-code pw-muted' }, `  ·  ${item.due}`)),
              h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon pw-btn--sm', title: T('移除下一步'), onClick: () => removeAction(item) }, h(Icon, { name: 'close', size: 13 }))))),
        h(SectionFrame, { no: '06', title: T('近况记录'), en: 'PROJECT JOURNAL' },
          safeArray(project.journal).length === 0 ? h(EmptyCopy, null, T('还没有近况记录。登记、手动整理、收工整理和内容作品归档都会留下时间线。'))
            : h('div', { className: 'pw-journal' }, safeArray(project.journal).slice(0, 8).map(item => h('div', { key: item.id, className: 'pw-journal-item' },
              h('div', { className: 'pw-journal-meta' }, h('div', null, formatTime(item.at, 'full')), h('div', null, JOURNAL_SOURCE()[item.source] || item.source || T('记录'))),
              h('div', null,
                h('div', { className: 'pw-journal-summary' }, item.summary || T('更新了项目档案。')),
                safeArray(item.details).length > 0 && h('ul', { className: 'pw-list is-plain pw-journal-details' }, item.details.map((d, i) => h('li', { key: i }, d)))))))))
    }

    function VersionsTab({ project, state, catalog }) {
      const releases = [...safeArray(project.releases)].sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
      async function removeRelease(release) {
        const next = safeArray(project.releases).filter(item => item.id !== release.id)
        await savePatch(project.id, { releases: next }, T`已移除版本 ${release.version}`)
      }
      return h(React.Fragment, null,
        h('div', { className: 'pw-version-hero' },
          h('div', null,
            h('p', { className: 'pw-kicker' }, T('CURRENT RELEASE / 当前版本')),
            h('strong', null, project.currentVersion || 'v0.1.0'),
            h('p', null, T`${stageMeta(catalog, project.stage).label} ${stageMeta(catalog, project.stage).name} · ${publishMeta(catalog, project.publishingStage).label} · 更新于 ${formatTime(project.updatedAt, 'full')}`)),
          h('div', { className: 'pw-actions-col' },
            h(Chip, { tone: 'accent' }, T`${safeArray(project.releases).length} 个版本`),
            h('button', { type: 'button', className: 'pw-btn', onClick: () => uiStore.openModal({ type: 'release', projectId: project.id }) }, h(Icon, { name: 'plus', size: 14 }), T('登记版本')))),
        h('div', { className: 'pw-subhead' },
          h('div', null, h('h3', null, T('版本线 / RELEASE LEDGER')), h('p', null, T('每次可交付的变化都留一个版本号，并同时记录开发阶段、内容发布阶段与链接。自动整理检测到的新版本会先以「开发中」登记，等你确认或更新。'))),
        releases.length === 0
          ? h('div', { className: 'pw-card' }, h(EmptyCopy, null, T('还没有版本记录。点击「登记版本」写下第一个可追踪的版本；或者先运行一次「整理近况」。')), h('button', { type: 'button', className: 'pw-btn pw-btn--primary pw-mt-8', onClick: () => uiStore.openModal({ type: 'release', projectId: project.id }) }, T('登记第一个版本')))
          : h('div', { className: 'pw-table-like' }, releases.map(release => {
            const tone = RELEASE_TONE[release.status] || 'muted'
            const isCurrent = release.version === project.currentVersion
            return h('div', { key: release.id, className: 'pw-row-card' },
              h('div', null,
                h('div', { className: 'pw-row-title' },
                  h(Chip, { tone: isCurrent ? 'accent' : 'ink' }, release.version),
                  h('span', null, release.name || T`${release.version} 版本`),
                  h(Chip, { tone }, labelOf(catalog, 'releaseStatuses', release.status, release.status)),
                  isCurrent && h(Chip, { tone: 'muted' }, 'CURRENT'),
                  release.origin === 'auto-review' && h(Chip, { tone: 'muted' }, T('自动检测'))),
                h('p', { className: 'pw-row-sub' }, release.notes || T('暂无版本说明。')),
                h('p', { className: 'pw-row-note' }, T`开发阶段 ${stageMeta(catalog, release.devStage).label}${release.devStage === 'p1' && !release.devStage ? '' : ''} · 内容阶段 ${publishMeta(catalog, release.publishStage).label} · 日期 ${release.date || T('未填')}`),
                release.link && h('p', { className: 'pw-row-note' }, h('a', { href: release.link, target: '_blank', rel: 'noreferrer', style: { color: 'var(--pw-accent)' } }, release.link))),
              h('span', { className: 'pw-row-actions' },
                h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: T`编辑 ${release.version}`, onClick: () => uiStore.openModal({ type: 'release', projectId: project.id, releaseId: release.id }) }, h(Icon, { name: 'edit', size: 14 })),
                h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: T`移除 ${release.version}`, onClick: () => removeRelease(release) }, h(Icon, { name: 'close', size: 14 }))))
          })),
        h('div', { className: 'pw-divider-space' }),
        h('div', { className: 'pw-subhead' },
          h('div', null, h('h3', null, T('档案变更记录 / AUDIT TRAIL')), h('p', null, T('阶段调整、手动编辑、收工整理与撤销操作都会记录在此。最多保留最近 240 条。')))),
        safeArray(project.history).length === 0 ? h(EmptyCopy, null, T('暂无变更记录。')) : h('div', { className: 'pw-table-like' }, safeArray(project.history).slice(0, 30).map(item => h('div', {
          key: item.id, className: 'pw-row-card', style: { gridTemplateColumns: '116px minmax(0,1fr)' },
        },
        h('span', { className: 'pw-journal-meta' }, formatTime(item.at, 'short')),
        h('div', null,
          h('div', { className: 'pw-row-title', style: { fontSize: '12px', fontWeight: 500 } }, h(Chip, null, item.kind || 'edit'), h('span', null, item.summary || T('更新项目档案'))))))))
      )
    }

    function PublishingTab({ project, state, catalog, ctx }) {
      const [discovering, setDiscovering] = useState(false)
      const stages = safeArray(catalog.publishingStages)
      const currentIndex = stages.findIndex(item => item.id === project.publishingStage)
      const productions = safeArray(project.productions)
      const publications = safeArray(project.publications)
      async function setPublishingStage(id) {
        if (id === project.publishingStage) return
        await savePatch(project.id, { publishingStage: id }, T`内容发布阶段：${publishMeta(catalog, id).label}`)
      }
      async function discover() {
        if (discovering) return
        setDiscovering(true)
        try {
          const data = await post(`/projects/${project.id}/discover`, {})
          const parts = []
          const contentAdded = Number(data.contentAdded ?? data.added ?? 0)
          const contentUpdated = Number(data.contentUpdated ?? data.updated ?? 0)
          if (contentAdded) parts.push(T`新增 ${contentAdded} 个内容作品`)
          if (data.releasesAdded) parts.push(T`新增 ${data.releasesAdded} 个版本`)
          if (data.publicationsAdded) parts.push(T`新增 ${data.publicationsAdded} 条发布记录`)
          if (data.assetsAdded) parts.push(T`新增 ${data.assetsAdded} 条资料素材`)
          if (contentUpdated) parts.push(T`更新 ${contentUpdated} 个作品版本`)
          uiStore.notify(parts.length ? T`已从 DSH 对话中归档：${parts.join(isZhLocale() ? '，' : ', ')}` : T('没有发现新的内容作品或发布线索'), 'success')
          store.refresh()
        } catch (error) { uiStore.notify(String(error?.message || error), 'error') }
        setDiscovering(false)
      }
      async function removeProduction(item) {
        const next = productions.filter(p => p.id !== item.id)
        const pubs = publications.map(p => p.productionId === item.id ? { ...p, productionId: '' } : p)
        await savePatch(project.id, { productions: next, publications: pubs }, T`已移除作品「${item.title}」`)
      }
      async function removePublication(item) {
        const next = publications.filter(p => p.id !== item.id)
        await savePatch(project.id, { publications: next }, T('已移除发布记录'))
      }
      const groups = safeArray(catalog.platformGroups)
      return h(React.Fragment, null,
        h('div', { className: 'pw-subhead', style: { marginTop: 0 } },
          h('div', null,
            h('h3', null, T('内容发布路线 / DISTRIBUTION')),
            h('p', null, T('从文本整理、GitHub 更新到 Grok Bot 工作流与平台发布。点击阶段即可更新整体进度；每个作品还有自己的版本与阶段。')))),
        h('div', { className: 'pw-stepper', role: 'group', 'aria-label': T('内容发布阶段') },
          stages.map((item, index) => h('button', {
            key: item.id, type: 'button', title: item.description,
            className: `pw-step${item.id === project.publishingStage ? ' is-active' : (currentIndex >= 0 && index < currentIndex ? ' is-done' : '')}`,
            onClick: () => setPublishingStage(item.id),
          }, h('b', null, String(index).padStart(2, '0')), h('span', null, item.label), item.id === project.publishingStage && h('em', null, 'NOW')))),
        h('p', { className: 'pw-step-desc' }, publishMeta(catalog, project.publishingStage).description || ''),
        h('div', { className: 'pw-subhead' },
          h('div', null,
            h('h3', null, T('内容作品 / PRODUCTIONS')),
            h('p', null, T('归纳在 DSH 对话里产出的博文、视频、动画、幻灯片与卡片，并按版本记录。Grok Bot 或其他工具的作品可手动登记，工作台不猜测外部结果。 Codes, npm packages, releases and docs are recorded under Releases, Publications and Assets.'))),
          h('div', { className: 'pw-toolbar-group' },
            h('button', { type: 'button', className: 'pw-btn', disabled: discovering, onClick: discover }, h(Icon, { name: 'scan', size: 14 }), discovering ? T('正在扫描产物…') : T('扫描 DSH 对话产物')),
            h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: () => uiStore.openModal({ type: 'production', projectId: project.id }) }, h(Icon, { name: 'plus', size: 14 }), T('登记作品')))),
        productions.length === 0
          ? h('div', { className: 'pw-card' }, h(EmptyCopy, null, T('还没有内容作品。若这个项目在 DSH 对话里生成过博文或动画，点击「扫描 DSH 对话产物」；也可以手动登记来自 Grok Bot 或其他工具的作品。')))
          : productions.map(item => h('div', { key: item.id, className: 'pw-production' },
            h('div', { className: 'pw-production-main' },
              h('div', { className: 'pw-production-k' },
                h(Chip, { tone: 'accent' }, PRODUCTION_TYPE_LABEL()[item.type] || item.type),
                h(Chip, { tone: 'ink' }, item.version),
                h(Chip, null, publishMeta(catalog, item.stage).label),
                h(Chip, { tone: 'muted' }, WORKFLOW_LABEL()[item.workflow] || item.workflow),
                item.origin === 'auto' && h(Chip, { tone: 'muted' }, T('对话自动归档'))),
              h('h4', null, item.title),
              item.notes && h('p', { className: 'pw-production-notes' }, item.notes),
              h('div', { className: 'pw-production-foot' },
                item.sourceSessionTitle && h('span', null, T`来源：${item.sourceSessionTitle}`),
                item.artifactPath && h('span', { className: 'pw-code', title: item.artifactPath }, T`产物：${clip(item.artifactPath, 64)}`)),
              safeArray(item.versions).length > 0 && h('div', { className: 'pw-version-mini', title: T('版本历史') },
                safeArray(item.versions).map(v => h('span', { key: v.id, title: `${formatTime(v.at, 'full')} · ${publishMeta(catalog, v.stage).label}\n${v.notes || ''}` }, `${v.version} · ${formatTime(v.at, 'date')}`))),
              h('div', { className: 'pw-toolbar-group pw-mt-8' },
                item.sourceSessionId && h('button', { type: 'button', className: 'pw-btn pw-btn--sm', onClick: () => canOpenSession(ctx, item.sourceSessionId) }, h(Icon, { name: 'external', size: 12 }), T('打开来源对话')),
                h('button', { type: 'button', className: 'pw-btn pw-btn--sm', onClick: () => uiStore.openModal({ type: 'production', projectId: project.id, productionId: item.id }) }, h(Icon, { name: 'edit', size: 12 }), T('编辑 / 新版本')))),
            h('span', { className: 'pw-row-actions' },
              h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: T('移除作品'), onClick: () => removeProduction(item) }, h(Icon, { name: 'close', size: 14 }))))),
        h('div', { className: 'pw-subhead' },
          h('div', null,
            h('h3', null, T('已发布到什么平台 / PUBLICATIONS')),
            h('p', null, T('每条记录保存平台、发布名称、内容形态、状态、链接与对应作品。平台分层参考你提供的《发布平台.docx》。'))),
          h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: () => uiStore.openModal({ type: 'publication', projectId: project.id }) }, h(Icon, { name: 'plus', size: 14 }), T('登记发布'))),
        publications.length === 0
          ? h('div', { className: 'pw-card' }, h(EmptyCopy, null, T('还没有平台发布记录。发布后把平台、发布的名称和链接记在这里，之后的版本迭代就能追溯到渠道表现。')))
          : h('div', { className: 'pw-table-like' }, publications.map(item => {
            const linked = productions.find(p => p.id === item.productionId)
            return h('div', { key: item.id, className: 'pw-row-card' },
              h('div', null,
                h('div', { className: 'pw-row-title' },
                  h(Chip, { tone: 'ink' }, platformName(catalog, item.platform)),
                  h('span', null, item.title || T('未命名发布')),
                  h(Chip, { tone: PUB_TONE[item.status] || 'muted' }, labelOf(catalog, 'publicationStatuses', item.status, item.status)),
                  h(Chip, { tone: 'muted' }, labelOf(catalog, 'contentTypes', item.contentType, item.contentType))),
                h('p', { className: 'pw-row-note' }, [item.account ? T`账号 ${item.account}` : '', item.publishedAt ? T`日期 ${item.publishedAt}` : '', linked ? T`作品 ${linked.title}` : ''].filter(Boolean).join(' · ') || T('尚未填写账号、日期或关联作品')),
                item.notes && h('p', { className: 'pw-row-sub' }, item.notes),
                item.url && h('p', { className: 'pw-row-note' }, h('a', { href: item.url, target: '_blank', rel: 'noreferrer', style: { color: 'var(--pw-accent)' } }, item.url))),
              h('span', { className: 'pw-row-actions' },
                h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: T('编辑发布记录'), onClick: () => uiStore.openModal({ type: 'publication', projectId: project.id, publicationId: item.id }) }, h(Icon, { name: 'edit', size: 14 })),
                h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: T('移除发布记录'), onClick: () => removePublication(item) }, h(Icon, { name: 'close', size: 14 }))))
          })),
        h('details', { className: 'pw-details' },
          h('summary', null, T('发布平台分层与优先级（来自你的发布平台设置）')),
          h('div', { className: 'pw-details-body' }, groups.map(group => h('div', { key: group.id, className: 'pw-platform-group' },
            h('h5', null, h('b', null, group.label), ' · ', group.note),
            h('div', { className: 'pw-platform-list' }, safeArray(catalog.platforms).filter(platform => platform.group === group.id).map(platform => h('span', { key: platform.id, className: 'pw-platform-pill', title: platform.role }, platform.name, h('em', null, platform.priority)))))))))
      
    }

    function ConversationsTab({ project, state, catalog, ctx }) {
      const linked = safeArray(project.conversations)
      const assets = safeArray(project.assets)
      const updateBusy = uiStore.state.reviewBusy || state.review.running
      const [refreshingLinks, setRefreshingLinks] = useState(false)
      function sessionMeta(sessionId) { return safeArray(state.sessions).find(item => item.id === sessionId) }
      async function refreshLinks() {
        if (refreshingLinks) return
        setRefreshingLinks(true)
        try {
          const data = await post(`/projects/${project.id}/refresh-links`, {})
          if (data.skipped) {
            uiStore.notify(String(data.reason || T('项目缺少画像或种子对话，未改动自动关联')), 'info')
          } else {
            const added = safeArray(data.added).length
            const removed = safeArray(data.removed).length
            const kept = safeArray(data.manualOrDedicated).length
            const tail = added ? T('；请再运行一次「整理」以导入新增对话的近况与产出') : ''
            uiStore.notify(T`自动关联已重算：新增 ${added} 个、移除 ${removed} 个，保留手动/专属对话 ${kept} 个${tail}`, 'success')
          }
          store.refresh()
        } catch (error) { uiStore.notify(String(error?.message || error), 'error') }
        setRefreshingLinks(false)
      }
      async function setMain(conv) {
        const next = linked.map(item => ({ ...item, role: item.sessionId === conv.sessionId ? 'main' : 'branch' }))
        await savePatch(project.id, { conversations: next }, T`已将「${clip(conv.title, 28)}」设为主对话`)
      }
      async function removeConv(conv) {
        const next = linked.filter(item => item.sessionId !== conv.sessionId)
        await savePatch(project.id, { conversations: next }, T('已解除该对话的关联；原对话不受影响'))
      }
      async function removeAsset(asset) {
        const next = assets.filter(item => item.id !== asset.id)
        await savePatch(project.id, { assets: next }, T('已移除素材链接'))
      }
      return h(React.Fragment, null,
        h('div', { className: 'pw-subhead', style: { marginTop: 0 } },
          h('div', null,
            h('h3', null, T('关联对话与分支 / SOURCES')),
            h('p', null, T('一个项目可以拆成多个对话分支。主对话用于识别项目主线，其他分支负责计划、模型选型、数据、测试等专题；归档对话也会保留快照与关联。'))),
          h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
            h('button', { type: 'button', className: 'pw-btn', disabled: refreshingLinks, onClick: refreshLinks, title: T('按当前项目摘要、标签、规划与手动关联的种子对话，重新计算自动关联；只替换自动关联条目') }, h(Icon, { name: 'scan', size: 14 }), refreshingLinks ? T('正在重算…') : T('重新匹配自动关联')),
            h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: () => uiStore.openModal({ type: 'addSessions', projectId: project.id }) }, h(Icon, { name: 'plus', size: 14 }), T('关联对话')))),
        linked.length === 0
          ? h('div', { className: 'pw-card' }, h(EmptyCopy, null, T('还没有关联对话。点击「关联对话」从已自检的 DSH 对话中选择主对话和多个分支。')))
          : linked.map(conv => {
            const meta = sessionMeta(conv.sessionId)
            const isArchived = Boolean(conv.archived || meta?.archived)
            const title = meta?.title || conv.title || T('未命名对话')
            return h('div', { key: conv.sessionId, className: 'pw-session-row' },
              h('div', { onClick: () => canOpenSession(ctx, conv.sessionId), style: { cursor: 'pointer' }, title: T('在 DSH 中打开该对话') },
                h('div', { className: 'pw-session-title' },
                  h(Chip, { tone: conv.role === 'main' ? 'accent' : 'muted' }, conv.role === 'main' ? T('主对话') : T('分支')),
                  h('span', null, title),
                  isArchived && h(Chip, { tone: 'ink', title: T('DSH 侧栏可能已隐藏该对话，工作台保留档案') }, T('已归档 · 工作台留档'))),
                h('div', { className: 'pw-session-meta' },
                  `${conv.sessionId}`,
                  meta && typeof meta.messageCount === 'number' ? T` · ${meta.messageCount} 条消息` : '',
                  meta?.workspaceTitle ? ` · ${meta.workspaceTitle}` : '',
                  conv.addedAt ? T` · 关联于 ${formatTime(conv.addedAt, 'short')}` : '')),
              h('span', { className: 'pw-row-actions' },
                h('button', { type: 'button', className: 'pw-btn pw-btn--sm', onClick: () => canOpenSession(ctx, conv.sessionId), title: T('在 DSH 中打开该对话') }, h(Icon, { name: 'external', size: 12 }), T('打开')),
                conv.role !== 'main' && h('button', { type: 'button', className: 'pw-btn pw-btn--sm pw-btn--ghost', onClick: () => setMain(conv) }, T('设为主对话')),
                h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon pw-btn--sm', title: T('解除关联'), onClick: () => removeConv(conv) }, h(Icon, { name: 'close', size: 13 }))))
          }),
        h('div', { className: 'pw-card pw-mt-12' },
          h('div', { className: 'pw-card-k' }, h('span', null, T('近况自动整理 / REVIEW')), h(Chip, { tone: project.autoUpdate ? 'accent' : 'muted' }, project.autoUpdate ? T('自动更新 ON') : T('自动更新 OFF'))),
          h('div', { className: 'pw-toolbar', style: { padding: '0 0 9px' } },
            h('span', { className: 'pw-muted', style: { fontSize: '12px' } }, project.autoUpdate ? T('每天收工提醒确认后会整理启用自动更新的推进中项目。') : T('已关闭自动更新；仍可随时手动整理这个项目。')),
            h('div', { className: 'pw-toolbar-group' },
              h(Switch, { checked: Boolean(project.autoUpdate), label: project.autoUpdate ? T('保持开启') : T('开启自动更新'), onChange: async checked => { await savePatch(project.id, { autoUpdate: checked }, checked ? T('已开启自动内容更新') : T('已关闭自动内容更新')) } }),
              !isArchivedNow(project) && h('button', { type: 'button', className: 'pw-btn pw-btn--sm', disabled: updateBusy, onClick: () => runReviewAction('manual', [project.id]) }, h(Icon, { name: 'spark', size: 13 }), T('立即整理此项目')))),
          h('div', { className: 'pw-inline-facts', style: { marginTop: 2 } },
            h('span', null, T('上次整理 '), h('b', null, project.lastReviewedAt ? formatTime(project.lastReviewedAt, 'full') : T('从未'))),
            h('span', null, T('只读取此时间后的新增对话 '), h('b', null, formatTime(project.reviewFromAt, 'full'))),
            h('span', null, T('自动更新开关 '), h('b', null, project.autoUpdate ? 'ON' : 'OFF')))),
        h('div', { className: 'pw-subhead' },
          h('div', null, h('h3', null, T('链接与素材 / ASSETS')), h('p', null, T('记录仓库、设计稿、发布页、演示视频等外部入口；不抓取外部平台数据。'))),
          h('button', { type: 'button', className: 'pw-btn', disabled: isArchivedNow(project), onClick: () => uiStore.openModal({ type: 'asset', projectId: project.id }) }, h(Icon, { name: 'plus', size: 14 }), T('添加链接 / 素材'))),
        assets.length === 0 ? h(EmptyCopy, null, T('还没有外部链接。把仓库、设计稿或已发布链接放在这里，项目就有一个统一的入口。'))
          : h('div', { className: 'pw-table-like' }, assets.map(asset => h('div', { key: asset.id, className: 'pw-row-card' },
            h('div', null,
              h('div', { className: 'pw-row-title' }, h(Chip, null, asset.kind === 'link' ? T('链接') : asset.kind === 'file' ? T('文件') : T('备注')), h('span', null, asset.label)),
              (asset.url || asset.path) && h('p', { className: 'pw-row-note pw-code' }, asset.url ? h('a', { href: asset.url, target: '_blank', rel: 'noreferrer', style: { color: 'var(--pw-accent)' } }, asset.url) : asset.path),
              asset.notes && h('p', { className: 'pw-row-sub' }, asset.notes)),
            h('span', { className: 'pw-row-actions' },
              h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: T('编辑素材'), onClick: () => uiStore.openModal({ type: 'asset', projectId: project.id, assetId: asset.id }) }, h(Icon, { name: 'edit', size: 14 })),
              h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: T('移除素材'), onClick: () => removeAsset(asset) }, h(Icon, { name: 'close', size: 14 })))))))
    }

    function isArchivedNow(project) { return project.status === 'archived' }

    function NewProjectModal() {
      const { catalog } = store
      const [form, setForm] = useState({ name: '', type: 'code', summary: '', stage: 'p0', autoUpdate: true })
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')
      function set(key, value) { setForm(old => ({ ...old, [key]: value })) }
      async function submit(e) {
        e.preventDefault()
        if (busy) return
        if (!form.name.trim()) { setError(T('请填写项目名称')); return }
        setBusy(true); setError('')
        try {
          const data = await post('/projects', { ...form, name: form.name.trim() })
          uiStore.set({ modal: null, selectedId: data.project.id, tab: 'overview', filter: 'all' })
          store.refresh()
          uiStore.notify(T('项目档案已创建'), 'success')
        } catch (err) { setError(String(err?.message || err)); setBusy(false) }
      }
      return h(ModalFrame, {
        title: T('新建项目档案'), kicker: T('NEW PROJECT / 建立索引'), onClose: () => uiStore.closeModal(),
        size: 'compact',
        footer: h(React.Fragment, null,
          error && h('span', { className: 'pw-foot-left', style: { color: 'var(--pw-danger)' }, role: 'alert' }, error),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, T('取消')),
          h('button', { type: 'submit', form: 'pw-new-project-form', className: 'pw-btn pw-btn--primary', disabled: busy }, busy ? T('创建中…') : T('创建项目'))),
      },
      h('form', { id: 'pw-new-project-form', onSubmit: submit },
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: T('项目名称'), full: true }, h('input', { className: 'pw-input', value: form.name, autoFocus: true, placeholder: T('例如：项目管理工作台'), onChange: e => set('name', e.target.value) })),
          h(Field, { label: T('项目类型') }, h('select', { className: 'pw-select', value: form.type, onChange: e => set('type', e.target.value) }, safeArray(catalog.projectTypes).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: T('开发阶段') }, h('select', { className: 'pw-select', value: form.stage, onChange: e => set('stage', e.target.value) }, safeArray(catalog.devStages).map(item => h('option', { key: item.id, value: item.id }, `${item.label} · ${item.name}`)))),
          h(Field, { label: T('一句话说明'), full: true }, h('textarea', { className: 'pw-textarea', style: { minHeight: 78 }, value: form.summary, placeholder: T('它是什么、为谁解决什么问题？'), onChange: e => set('summary', e.target.value) })),
          h(Field, { label: T('自动内容更新'), full: true, hint: T('开启后，你确认收工整理时，会读取关联对话中新增的内容并更新近况；可随时关闭。') },
            h(Switch, { checked: form.autoUpdate, label: form.autoUpdate ? T('已开启') : T('已关闭'), onChange: value => set('autoUpdate', value) })))))
    }

    function EditProjectModal({ projectId }) {
      const { state, catalog } = store
      const project = projectById(state, projectId)
      if (!project) return null
      const initial = {
        name: project.name || '', type: project.type || 'code', status: project.status || 'active', stage: project.stage || 'p0',
        currentVersion: project.currentVersion || 'v0.1.0', publishingStage: project.publishingStage || 'not_started',
        autoUpdate: project.autoUpdate !== false, tags: safeArray(project.tags).join(', '), summary: project.summary || '', statusSummary: project.statusSummary || '',
        origin: project.intent?.origin || '', targetAudience: project.intent?.targetAudience || '', successCriteria: project.intent?.successCriteria || '',
        useCases: safeArray(project.intent?.useCases).join('\n'), painPoints: safeArray(project.intent?.painPoints).join('\n'),
        design: project.plan?.design || '', scope: project.plan?.scope || '', outOfScope: project.plan?.outOfScope || '',
      }
      const [form, setForm] = useState(initial)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')
      function set(key, value) { setForm(old => ({ ...old, [key]: value })) }
      async function submit(e) {
        e.preventDefault()
        if (busy) return
        if (!form.name.trim()) { setError(T('项目名称不能为空')); return }
        setBusy(true); setError('')
        try {
          await patch(`/projects/${project.id}`, {
            name: form.name.trim(), type: form.type, status: form.status, stage: form.stage,
            currentVersion: normalizeVersionUi(form.currentVersion), publishingStage: form.publishingStage,
            autoUpdate: form.autoUpdate, tags: form.tags.split(/[,，\n]+/).map(s => s.trim()).filter(Boolean),
            summary: form.summary, statusSummary: form.statusSummary,
            intent: { origin: form.origin, targetAudience: form.targetAudience, successCriteria: form.successCriteria, useCases: inputLines(form.useCases), painPoints: inputLines(form.painPoints) },
            plan: { design: form.design, scope: form.scope, outOfScope: form.outOfScope },
          })
          uiStore.set({ modal: null })
          store.refresh()
          uiStore.notify(T('项目档案已更新'), 'success')
        } catch (err) { setError(String(err?.message || err)); setBusy(false) }
      }
      return h(ModalFrame, {
        title: T('编辑项目档案'), kicker: `EDIT / ${project.code}`, description: T('这些是判断层的项目信息，由你维护。收工整理只会更新近况、下一步、难点与自动检测的作品，不会偷改你的初衷和规划。'),
        size: 'wide', onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          error && h('span', { className: 'pw-foot-left', style: { color: 'var(--pw-danger)' }, role: 'alert' }, error),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, T('取消')),
          h('button', { type: 'submit', form: 'pw-edit-project-form', className: 'pw-btn pw-btn--primary', disabled: busy }, busy ? T('保存中…') : T('保存档案'))),
      },
      h('form', { id: 'pw-edit-project-form', onSubmit: submit },
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: T('项目名称'), full: true }, h('input', { className: 'pw-input', value: form.name, onChange: e => set('name', e.target.value) })),
          h(Field, { label: T('类型') }, h('select', { className: 'pw-select', value: form.type, onChange: e => set('type', e.target.value) }, safeArray(catalog.projectTypes).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: T('项目状态') }, h('select', { className: 'pw-select', value: form.status, onChange: e => set('status', e.target.value) }, safeArray(catalog.projectStatuses).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: T('开发阶段') }, h('select', { className: 'pw-select', value: form.stage, onChange: e => set('stage', e.target.value) }, safeArray(catalog.devStages).map(item => h('option', { key: item.id, value: item.id }, `${item.label} · ${item.name}`)))),
          h(Field, { label: T('当前版本') }, h('input', { className: 'pw-input', value: form.currentVersion, placeholder: 'v0.1.0', onChange: e => set('currentVersion', e.target.value) })),
          h(Field, { label: T('内容发布阶段') }, h('select', { className: 'pw-select', value: form.publishingStage, onChange: e => set('publishingStage', e.target.value) }, safeArray(catalog.publishingStages).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: T('标签'), hint: T('用逗号分隔，便于筛选。') }, h('input', { className: 'pw-input', value: form.tags, placeholder: T('DSH, 插件, 可发布'), onChange: e => set('tags', e.target.value) })),
          h(Field, { label: T('自动内容更新'), full: true }, h(Switch, { checked: form.autoUpdate, label: form.autoUpdate ? T('已开启') : T('已关闭'), onChange: value => set('autoUpdate', value) })),
          h(Field, { label: T('项目定义（一句话是什么）'), full: true }, h('textarea', { className: 'pw-textarea', value: form.summary, onChange: e => set('summary', e.target.value) })),
          h(Field, { label: T('当前近况'), full: true }, h('textarea', { className: 'pw-textarea', value: form.statusSummary, onChange: e => set('statusSummary', e.target.value) }))),
        h('div', { className: 'pw-form-section' }, T('01 · 开发初衷 / INTENT')),
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: T('开发初衷 / 产品哲学'), full: true }, h('textarea', { className: 'pw-textarea', style: { minHeight: 110 }, value: form.origin, placeholder: T('该不该做？为什么是这件事、为什么是这种形态？'), onChange: e => set('origin', e.target.value) })),
          h(Field, { label: T('目标用户 / 读者') }, h('textarea', { className: 'pw-textarea', value: form.targetAudience, onChange: e => set('targetAudience', e.target.value) })),
          h(Field, { label: T('一句话成功标准') }, h('textarea', { className: 'pw-textarea', value: form.successCriteria, onChange: e => set('successCriteria', e.target.value) })),
          h(Field, { label: T('使用场景'), hint: T('每行一个场景。') }, h('textarea', { className: 'pw-textarea', value: form.useCases, onChange: e => set('useCases', e.target.value) })),
          h(Field, { label: T('解决的痛点'), hint: T('每行一个痛点。') }, h('textarea', { className: 'pw-textarea', value: form.painPoints, onChange: e => set('painPoints', e.target.value) }))),
        h('div', { className: 'pw-form-section' }, T('02 · 规划与设计 / PLAN')),
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: T('规划设计'), full: true }, h('textarea', { className: 'pw-textarea', style: { minHeight: 110 }, value: form.design, placeholder: T('产品形态、架构、实现路径、关键取舍…'), onChange: e => set('design', e.target.value) })),
          h(Field, { label: T('本阶段范围 / IN') }, h('textarea', { className: 'pw-textarea', value: form.scope, onChange: e => set('scope', e.target.value) })),
          h(Field, { label: T('明确不做 / OUT') }, h('textarea', { className: 'pw-textarea', value: form.outOfScope, onChange: e => set('outOfScope', e.target.value) })))))
    }

    function SettingsModal() {
      const { state } = store
      const settings = state.settings
      const [form, setForm] = useState({ ...settings })
      const [busy, setBusy] = useState(false)
      function set(key, value) { setForm(old => ({ ...old, [key]: value })) }
      async function save() {
        if (busy) return
        setBusy(true)
        try {
          await post('/settings', {
            enabled: form.enabled, reviewEnabled: form.reviewEnabled, reviewTime: form.reviewTime,
            intervalDays: Math.max(1, Math.min(30, Number(form.intervalDays) || 1)),
            autoScanOnStart: form.autoScanOnStart, promptCandidates: form.promptCandidates, autoCapture: form.autoCapture !== false, classifyOutputsWithModel: form.classifyOutputsWithModel === true, scanDirs: safeArray(form.scanDirs), timezone: settings.timezone,
          })
          setBusy(false); uiStore.closeModal(); store.refresh(); uiStore.notify(T('提醒与自检设置已保存'), 'success')
        } catch (error) { setBusy(false); uiStore.notify(String(error?.message || error), 'error') }
      }
      async function preview() {
        try {
          await post('/settings', {
            enabled: form.enabled, reviewEnabled: true, reviewTime: form.reviewTime,
            intervalDays: Math.max(1, Math.min(30, Number(form.intervalDays) || 1)),
            autoScanOnStart: form.autoScanOnStart, promptCandidates: form.promptCandidates, autoCapture: form.autoCapture !== false, classifyOutputsWithModel: form.classifyOutputsWithModel === true, scanDirs: safeArray(form.scanDirs), timezone: settings.timezone,
          })
          await scheduleAction('preview')
          uiStore.closeModal()
        } catch (error) { uiStore.notify(String(error?.message || error), 'error') }
      }
      return h(ModalFrame, {
        title: T('收工整理设置'), kicker: T('REVIEW CADENCE / 提醒与周期'), size: 'compact', onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: preview, title: T('保存设置并立即弹出整理确认框，便于测试') }, T('预览收工提醒')),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, T('取消')),
          h('button', { type: 'button', className: 'pw-btn pw-btn--primary', disabled: busy, onClick: save }, busy ? T('保存中…') : T('保存设置'))),
      },
      h('div', { className: 'pw-grid-2' },
        h(Field, { label: T('每天触发时间'), hint: T`时区：${settings.timezone}。到点后会先弹窗询问，不会未经确认直接整理。` },
          h('input', { type: 'time', className: 'pw-input', value: form.reviewTime || '21:30', onChange: e => set('reviewTime', e.target.value) })),
        h(Field, { label: T('整理周期（天）'), hint: T('可选 1、3、7 天，或 1–30 的自定义天数。') },
          h('div', { className: 'pw-quick-cadence' },
            [1, 3, 7].map(days => h('button', { key: days, type: 'button', className: `pw-pill${Number(form.intervalDays) === days ? ' is-active' : ''}`, onClick: () => set('intervalDays', days) }, T`每 ${days} 日`)),
            h('input', { type: 'number', min: 1, max: 30, className: 'pw-input', value: form.intervalDays, 'aria-label': T('自定义整理周期天数'), onChange: e => set('intervalDays', e.target.value) }), h('span', { className: 'pw-muted', style: { fontSize: '11px' } }, T('天'))))),
      h('div', { className: 'pw-review-option' },
        h('div', null, h('b', null, T('启用收工整理提醒')), h('div', { className: 'pw-muted', style: { fontSize: '11px' } }, T('到点弹出对话框，由你决定现在整理、稍后提醒或跳过。'))),
        h(Switch, { checked: Boolean(form.reviewEnabled), label: form.reviewEnabled ? 'ON' : 'OFF', onChange: value => set('reviewEnabled', value) })),
      h('div', { className: 'pw-review-option' },
        h('div', null, h('b', null, T('启动时自检对话')), h('div', { className: 'pw-muted', style: { fontSize: '11px' } }, T('登录 DSH 后静默扫描变化的对话；新候选出现时再弹窗。'))),
        h(Switch, { checked: Boolean(form.autoScanOnStart), label: form.autoScanOnStart ? 'ON' : 'OFF', onChange: value => set('autoScanOnStart', value) })),
      h('div', { className: 'pw-review-option' },
        h('div', null, h('b', null, T('新候选自动弹窗')), h('div', { className: 'pw-muted', style: { fontSize: '11px' } }, T('关闭后候选仍会显示在侧栏「待确认候选」，由你手动打开。'))),
        h(Switch, { checked: Boolean(form.promptCandidates), label: form.promptCandidates ? 'ON' : 'OFF', onChange: value => set('promptCandidates', value) })),
      h('div', { className: 'pw-review-option' },
        h('div', null, h('b', null, T('自动归档交付物')), h('div', { className: 'pw-muted', style: { fontSize: '11px' } }, T('项目工作台已自动归档交付物，仍可手动调整；此开关只影响无需模型的确定性索引，不改变收工整理。'))),
        h(Switch, { checked: form.autoCapture !== false, label: form.autoCapture !== false ? 'ON' : 'OFF', onChange: value => set('autoCapture', value) })),
      h('div', { className: 'pw-review-option' },
        h('div', null, h('b', null, T('用当前模型复核「待归类」产出')), h('div', { className: 'pw-muted', style: { fontSize: '11px' } }, T('只对自动条目中置信不足的产出调用当前 DSH 默认模型；模型仍不确定的留在「待归类」。关闭时完全按本地规则分类，不产生模型调用；开启后在下次整理时生效。'))),
        h(Switch, { checked: form.classifyOutputsWithModel === true, label: form.classifyOutputsWithModel === true ? 'ON' : 'OFF', onChange: value => set('classifyOutputsWithModel', value) })),
      h(Field, { label: T('默认搜索文件夹（所有项目）'), hint: T('每行一个绝对路径。这里的文件夹会为所有项目的名称/标签匹配自动扫描；项目专用文件夹请在项目详情的「环节产出」页添加。') },
        h('textarea', {
          className: 'pw-textarea', rows: 3, spellCheck: false,
          placeholder: 'D:/资料/项目文档',
          value: safeArray(form.scanDirs).join('\n'),
          onChange: e => set('scanDirs', inputLines(e.target.value)),
        })),
      h('p', { className: 'pw-footnote' }, T('默认每 1 日在 21:30 询问一次。若到点时 DSH 没打开，下次打开会补问；稍后提醒固定延后 1 小时。跳过本轮会按周期排下一次。')))
    }

    function ReleaseModal({ projectId, releaseId }) {
      const { state, catalog } = store
      const project = projectById(state, projectId)
      if (!project) return null
      const existing = safeArray(project.releases).find(item => item.id === releaseId)
      const [form, setForm] = useState(existing ? {
        version: existing.version || 'v0.1.0', name: existing.name || '', status: existing.status || 'planned',
        devStage: existing.devStage || project.stage, publishStage: existing.publishStage || project.publishingStage,
        date: existing.date || todayStamp(), link: existing.link || '', notes: existing.notes || '',
      } : { version: project.currentVersion || 'v0.1.0', name: '', status: 'in_progress', devStage: project.stage, publishStage: project.publishingStage, date: todayStamp(), link: '', notes: '' })
      const [setCurrent, setSetCurrent] = useState(!existing || existing.version === project.currentVersion)
      const [error, setError] = useState('')
      function set(key, value) { setForm(old => ({ ...old, [key]: value })) }
      async function submit(e) {
        e.preventDefault()
        const version = normalizeVersionUi(form.version, '')
        if (!version) { setError(T('版本号格式应为 v0.1.0 / v1.2 / v2.0.0-beta.1')); return }
        const item = { ...(existing || { id: localId('rel'), createdAt: Date.now() }), ...form, version, name: form.name.trim() || T`${version} 版本` }
        const releases = existing ? safeArray(project.releases).map(r => r.id === existing.id ? item : r) : [...safeArray(project.releases), item]
        const body = { releases }
        if (setCurrent || form.status === 'released') body.currentVersion = version
        const ok = await savePatch(project.id, body, existing ? T`版本 ${version} 已更新` : T`版本 ${version} 已登记`)
        if (ok) uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: existing ? T`编辑版本 ${existing.version}` : T('登记一个项目版本'), kicker: T('RELEASE / 版本线'), size: 'compact', onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          error && h('span', { className: 'pw-foot-left', style: { color: 'var(--pw-danger)' }, role: 'alert' }, error),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, T('取消')),
          h('button', { type: 'submit', form: 'pw-release-form', className: 'pw-btn pw-btn--primary' }, T('保存版本'))),
      },
      h('form', { id: 'pw-release-form', onSubmit: submit },
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: T('版本号') }, h('input', { className: 'pw-input', value: form.version, placeholder: 'v0.2.0', onChange: e => set('version', e.target.value) })),
          h(Field, { label: T('版本名称') }, h('input', { className: 'pw-input', value: form.name, placeholder: T('例如：首个可用版本'), onChange: e => set('name', e.target.value) })),
          h(Field, { label: T('版本状态') }, h('select', { className: 'pw-select', value: form.status, onChange: e => set('status', e.target.value) }, safeArray(catalog.releaseStatuses).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: T('日期') }, h('input', { type: 'date', className: 'pw-input', value: form.date, onChange: e => set('date', e.target.value) })),
          h(Field, { label: T('开发阶段快照') }, h('select', { className: 'pw-select', value: form.devStage, onChange: e => set('devStage', e.target.value) }, safeArray(catalog.devStages).map(item => h('option', { key: item.id, value: item.id }, `${item.label} · ${item.name}`)))),
          h(Field, { label: T('内容发布阶段快照') }, h('select', { className: 'pw-select', value: form.publishStage, onChange: e => set('publishStage', e.target.value) }, safeArray(catalog.publishingStages).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: T('版本链接'), full: true }, h('input', { className: 'pw-input', value: form.link, placeholder: T('GitHub Release / Demo / 发布页 URL'), onChange: e => set('link', e.target.value) })),
          h(Field, { label: T('变更与验收说明'), full: true }, h('textarea', { className: 'pw-textarea', value: form.notes, placeholder: T('这个版本交付了什么、通过了哪些验证、还遗留什么？'), onChange: e => set('notes', e.target.value) })),
          h(Field, { label: T('当前版本'), full: true }, h(Switch, { checked: setCurrent, label: setCurrent ? T('保存后设为当前版本') : T('只记录历史版本'), onChange: setSetCurrent })))))
    }

    function PublicationModal({ projectId, publicationId }) {
      const { state, catalog } = store
      const project = projectById(state, projectId)
      if (!project) return null
      const existing = safeArray(project.publications).find(item => item.id === publicationId)
      const presetIds = new Set(safeArray(catalog.platforms).map(item => item.id))
      const initialPlatform = existing ? (presetIds.has(existing.platform) ? existing.platform : 'other') : 'github'
      const [form, setForm] = useState(existing ? {
        platform: initialPlatform, customPlatform: presetIds.has(existing.platform) ? '' : existing.platform,
        title: existing.title || '', contentType: existing.contentType || 'article', status: existing.status || 'published',
        url: existing.url || '', publishedAt: existing.publishedAt || todayStamp(), account: existing.account || '',
        productionId: existing.productionId || '', notes: existing.notes || '',
      } : { platform: 'github', customPlatform: '', title: '', contentType: 'article', status: 'published', url: '', publishedAt: todayStamp(), account: '', productionId: '', notes: '' })
      function set(key, value) { setForm(old => ({ ...old, [key]: value })) }
      async function submit(e) {
        e.preventDefault()
        const platform = form.platform === 'other' ? (form.customPlatform.trim() || 'other') : form.platform
        if (!form.title.trim()) { uiStore.notify(T('请填写发布的名称'), 'error'); return }
        const item = { ...(existing || { id: localId('pub'), createdAt: Date.now() }), ...form, platform, title: form.title.trim(), productionId: form.productionId || '' }
        const publications = existing ? safeArray(project.publications).map(p => p.id === existing.id ? item : p) : [...safeArray(project.publications), item]
        const body = { publications }
        if (item.status === 'published' && project.publishingStage !== 'published' && project.publishingStage !== 'retrospective') body.publishingStage = 'published'
        if (item.status === 'published' && item.productionId) {
          let changed = false
          const productions = safeArray(project.productions).map(p => {
            if (p.id !== item.productionId) return p
            changed = true
            return { ...p, stage: p.stage === 'retrospective' ? p.stage : 'published' }
          })
          if (changed) body.productions = productions
        }
        const ok = await savePatch(project.id, body, existing ? T('发布记录已更新') : T('已登记发布记录'))
        if (ok) uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: existing ? T('编辑发布记录') : T('登记平台发布'), kicker: T('DISTRIBUTION / 已发布到哪'), size: 'compact', onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, T('取消')),
          h('button', { type: 'submit', form: 'pw-publication-form', className: 'pw-btn pw-btn--primary' }, T('保存发布记录'))),
      },
      h('form', { id: 'pw-publication-form', onSubmit: submit },
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: T('发布平台') }, h('select', { className: 'pw-select', value: form.platform, onChange: e => set('platform', e.target.value) },
            safeArray(catalog.platformGroups).map(group => h('optgroup', { key: group.id, label: group.label }, safeArray(catalog.platforms).filter(p => p.group === group.id).map(p => h('option', { key: p.id, value: p.id }, `${p.name} · ${p.priority}`)))),
            h('option', { value: 'other' }, T('其他 / 自定义渠道')))),
          form.platform === 'other' && h(Field, { label: T('自定义平台名称') }, h('input', { className: 'pw-input', value: form.customPlatform, placeholder: T('例如：LinkedIn'), onChange: e => set('customPlatform', e.target.value) })),
          h(Field, { label: T('发布的名称 / 标题'), full: form.platform === 'other' }, h('input', { className: 'pw-input', value: form.title, autoFocus: true, placeholder: T('该平台实际使用的名称'), onChange: e => set('title', e.target.value) })),
          h(Field, { label: T('内容形态') }, h('select', { className: 'pw-select', value: form.contentType, onChange: e => set('contentType', e.target.value) }, safeArray(catalog.contentTypes).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: T('发布状态') }, h('select', { className: 'pw-select', value: form.status, onChange: e => set('status', e.target.value) }, safeArray(catalog.publicationStatuses).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: T('发布链接') }, h('input', { className: 'pw-input', value: form.url, placeholder: 'https://…', onChange: e => set('url', e.target.value) })),
          h(Field, { label: T('发布日期') }, h('input', { type: 'date', className: 'pw-input', value: form.publishedAt, onChange: e => set('publishedAt', e.target.value) })),
          h(Field, { label: T('账号 / 栏目') }, h('input', { className: 'pw-input', value: form.account, placeholder: T('例如：个人号 / 专栏'), onChange: e => set('account', e.target.value) })),
          h(Field, { label: T('关联内容作品'), full: true }, h('select', { className: 'pw-select', value: form.productionId, onChange: e => set('productionId', e.target.value) },
            h('option', { value: '' }, T('不关联 / 直接发布')),
            safeArray(project.productions).map(item => h('option', { key: item.id, value: item.id }, `${PRODUCTION_TYPE_LABEL()[item.type] || item.type} · ${item.title} · ${item.version}`)))),
          h(Field, { label: T('备注'), full: true }, h('textarea', { className: 'pw-textarea', value: form.notes, placeholder: T('发布时的版本、反馈、数据或注意事项…'), onChange: e => set('notes', e.target.value) })))))
    }

    function ProductionModal({ projectId, productionId }) {
      const { state, catalog } = store
      const project = projectById(state, projectId)
      if (!project) return null
      const existing = safeArray(project.productions).find(item => item.id === productionId)
      const [form, setForm] = useState(existing ? {
        title: existing.title || '', type: existing.type || 'article', workflow: existing.workflow || 'dsh', version: existing.version || 'v0.1',
        stage: existing.stage || 'text_editing', sourceSessionId: existing.sourceSessionId || '', artifactPath: existing.artifactPath || '', notes: existing.notes || '',
      } : { title: '', type: 'article', workflow: 'dsh', version: 'v1.0', stage: 'text_editing', sourceSessionId: '', artifactPath: '', notes: '' })
      const [error, setError] = useState('')
      function set(key, value) { setForm(old => ({ ...old, [key]: value })) }
      async function submit(e) {
        e.preventDefault()
        if (!form.title.trim()) { setError(T('请填写内容作品标题')); return }
        const version = normalizeVersionUi(form.version, '')
        if (!version) { setError(T('版本号格式应为 v0.1 / v1.0.0')); return }
        const now = Date.now()
        let versions = safeArray(existing?.versions).slice()
        if (versions.length === 0 || !versions.some(v => v.version === version)) {
          versions.push({ id: localId('prv'), version, at: now, stage: form.stage, notes: form.notes || (existing ? T`更新到 ${version}` : T('手动登记内容作品')), artifactPath: form.artifactPath || '' })
        } else if (existing) {
          versions = versions.map(v => v.version === version ? { ...v, stage: form.stage, notes: form.notes || v.notes, artifactPath: form.artifactPath || v.artifactPath } : v)
        }
        const source = safeArray(state.sessions).find(item => item.id === form.sourceSessionId)
        const conv = safeArray(project.conversations).find(item => item.sessionId === form.sourceSessionId)
        let item
        if (existing) item = { ...existing, ...form, title: form.title.trim(), version, sourceSessionTitle: source?.title || conv?.title || existing.sourceSessionTitle || '', versions, updatedAt: now }
        else item = { id: localId('prd'), ...form, title: form.title.trim(), version, sourceSessionTitle: source?.title || conv?.title || '', origin: 'manual', versions, createdAt: now, updatedAt: now }
        const productions = existing ? safeArray(project.productions).map(p => p.id === existing.id ? item : p) : [...safeArray(project.productions), item]
        const body = { productions }
        if (project.publishingStage === 'not_started' && form.stage !== 'not_started') body.publishingStage = form.stage
        const ok = await savePatch(project.id, body, existing ? T('内容作品已更新并记录版本') : T('内容作品已登记'))
        if (ok) uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: existing ? T('编辑内容作品 / 记录新版本') : T('登记内容作品'), kicker: `PRODUCTION / ${project.code}`, size: 'compact',
        description: T('修改版本号并保存会自动追加一条版本历史；同一版本再次编辑会更新该版本的说明。DSH 对话里产出的作品可点「扫描 DSH 对话产物」自动归档。'),
        onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          error && h('span', { className: 'pw-foot-left', style: { color: 'var(--pw-danger)' }, role: 'alert' }, error),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, T('取消')),
          h('button', { type: 'submit', form: 'pw-production-form', className: 'pw-btn pw-btn--primary' }, T('保存作品'))),
      },
      h('form', { id: 'pw-production-form', onSubmit: submit },
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: T('作品标题'), full: true }, h('input', { className: 'pw-input', value: form.title, autoFocus: true, placeholder: T('例如：从对话到交付：项目工作台复盘'), onChange: e => set('title', e.target.value) })),
          h(Field, { label: T('作品类型') }, h('select', { className: 'pw-select', value: form.type, onChange: e => set('type', e.target.value) }, Object.entries(PRODUCTION_TYPE_LABEL()).map(([id, label]) => h('option', { key: id, value: id }, label)))),
          h(Field, { label: T('生产工作流') }, h('select', { className: 'pw-select', value: form.workflow, onChange: e => set('workflow', e.target.value) }, Object.entries(WORKFLOW_LABEL()).map(([id, label]) => h('option', { key: id, value: id }, label)))),
          h(Field, { label: T('版本号') }, h('input', { className: 'pw-input', value: form.version, placeholder: 'v1.0', onChange: e => set('version', e.target.value) })),
          h(Field, { label: T('当前阶段') }, h('select', { className: 'pw-select', value: form.stage, onChange: e => set('stage', e.target.value) }, safeArray(catalog.publishingStages).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: T('来源对话（可选）'), full: true }, h('select', { className: 'pw-select', value: form.sourceSessionId, onChange: e => set('sourceSessionId', e.target.value) },
            h('option', { value: '' }, T('不关联 DSH 对话 / 外部工具作品')),
            safeArray(project.conversations).map(conv => h('option', { key: conv.sessionId, value: conv.sessionId }, `${conv.role === 'main' ? T('主 · ') : T('分支 · ')}${conv.title || conv.sessionId}`)))),
          h(Field, { label: T('产物路径 / 链接'), full: true }, h('input', { className: 'pw-input', value: form.artifactPath, placeholder: T('本地文件路径或外部工具链接'), onChange: e => set('artifactPath', e.target.value) })),
          h(Field, { label: T('版本说明 / 备注'), full: true }, h('textarea', { className: 'pw-textarea', value: form.notes, placeholder: T('这一版做了什么、主题是什么、发在哪…'), onChange: e => set('notes', e.target.value) })))))
    }

    function ChallengeModal({ projectId, challengeId }) {
      const { state, catalog } = store
      const project = projectById(state, projectId)
      if (!project) return null
      const existing = safeArray(project.challenges).find(item => item.id === challengeId)
      const [form, setForm] = useState(existing ? { title: existing.title || '', detail: existing.detail || '', status: existing.status || 'open', severity: existing.severity || 'medium' } : { title: '', detail: '', status: 'open', severity: 'medium' })
      function set(key, value) { setForm(old => ({ ...old, [key]: value })) }
      async function submit(e) {
        e.preventDefault()
        if (!form.title.trim()) { uiStore.notify(T('请填写难点标题'), 'error'); return }
        const item = existing ? { ...existing, ...form, title: form.title.trim() } : { id: localId('chl'), ...form, title: form.title.trim(), createdAt: Date.now() }
        const next = existing ? safeArray(project.challenges).map(c => c.id === existing.id ? item : c) : [...safeArray(project.challenges), item]
        const ok = await savePatch(project.id, { challenges: next }, existing ? T('难点记录已更新') : T('已添加难点记录'))
        if (ok) uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: existing ? T('编辑难点 / 风险') : T('添加难点 / 风险'), kicker: `CHALLENGE / ${project.code}`, size: 'compact', onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, T('取消')),
          h('button', { type: 'submit', form: 'pw-challenge-form', className: 'pw-btn pw-btn--primary' }, T('保存难点'))),
      },
      h('form', { id: 'pw-challenge-form', onSubmit: submit },
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: T('难点 / 风险标题'), full: true }, h('input', { className: 'pw-input', value: form.title, autoFocus: true, placeholder: T('一句话说清楚卡在哪里'), onChange: e => set('title', e.target.value) })),
          h(Field, { label: T('严重程度') }, h('select', { className: 'pw-select', value: form.severity, onChange: e => set('severity', e.target.value) }, safeArray(catalog.challengeSeverities).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: T('状态') }, h('select', { className: 'pw-select', value: form.status, onChange: e => set('status', e.target.value) }, safeArray(catalog.challengeStatuses).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: T('详细说明 / 影响'), full: true }, h('textarea', { className: 'pw-textarea', value: form.detail, placeholder: T('现象、影响、已经尝试过什么、下一步怎么验证…'), onChange: e => set('detail', e.target.value) })))))
    }

    function MilestoneModal({ projectId, milestoneId }) {
      const { state } = store
      const project = projectById(state, projectId)
      if (!project) return null
      const existing = safeArray(project.plan?.milestones).find(item => item.id === milestoneId)
      const [form, setForm] = useState(existing ? { title: existing.title || '', status: existing.status || 'todo', due: existing.due || '', notes: existing.notes || '' } : { title: '', status: 'todo', due: '', notes: '' })
      function set(key, value) { setForm(old => ({ ...old, [key]: value })) }
      async function submit(e) {
        e.preventDefault()
        if (!form.title.trim()) { uiStore.notify(T('请填写里程碑标题'), 'error'); return }
        const item = existing ? { ...existing, ...form, title: form.title.trim() } : { id: localId('mil'), ...form, title: form.title.trim() }
        const next = existing ? safeArray(project.plan?.milestones).map(m => m.id === existing.id ? item : m) : [...safeArray(project.plan?.milestones), item]
        const ok = await savePatch(project.id, { plan: { milestones: next } }, existing ? T('里程碑已更新') : T('已添加里程碑'))
        if (ok) uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: existing ? T('编辑里程碑') : T('添加里程碑'), kicker: `MILESTONE / ${project.code}`, size: 'compact', onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, T('取消')),
          h('button', { type: 'submit', form: 'pw-milestone-form', className: 'pw-btn pw-btn--primary' }, T('保存里程碑'))),
      },
      h('form', { id: 'pw-milestone-form', onSubmit: submit },
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: T('里程碑标题'), full: true }, h('input', { className: 'pw-input', value: form.title, autoFocus: true, placeholder: T('例如：P1 核心功能验收通过'), onChange: e => set('title', e.target.value) })),
          h(Field, { label: T('状态') }, h('select', { className: 'pw-select', value: form.status, onChange: e => set('status', e.target.value) }, [['todo', T('待办')], ['doing', T('进行中')], ['done', T('已完成')]].map(([id, label]) => h('option', { key: id, value: id }, label)))),
          h(Field, { label: T('目标日期（可选）') }, h('input', { className: 'pw-input', value: form.due, placeholder: '2026-12-31', onChange: e => set('due', e.target.value) })),
          h(Field, { label: T('说明'), full: true }, h('textarea', { className: 'pw-textarea', value: form.notes, placeholder: T('验收口径、依赖或备注…'), onChange: e => set('notes', e.target.value) })))))
    }

    function AssetModal({ projectId, assetId }) {
      const { state } = store
      const project = projectById(state, projectId)
      if (!project) return null
      const existing = safeArray(project.assets).find(item => item.id === assetId)
      const [form, setForm] = useState(existing ? { label: existing.label || '', kind: existing.kind || 'link', url: existing.url || '', path: existing.path || '', notes: existing.notes || '' } : { label: '', kind: 'link', url: '', path: '', notes: '' })
      function set(key, value) { setForm(old => ({ ...old, [key]: value })) }
      async function submit(e) {
        e.preventDefault()
        if (!form.label.trim() && !form.url.trim() && !form.path.trim()) { uiStore.notify(T('请至少填写名称或链接'), 'error'); return }
        const item = existing ? { ...existing, ...form, label: form.label.trim() || form.url.trim() || T('未命名素材') } : { id: localId('ast'), ...form, label: form.label.trim() || form.url.trim() || T('未命名素材'), createdAt: Date.now() }
        const next = existing ? safeArray(project.assets).map(a => a.id === existing.id ? item : a) : [...safeArray(project.assets), item]
        const ok = await savePatch(project.id, { assets: next }, existing ? T('素材链接已更新') : T('已添加素材链接'))
        if (ok) uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: existing ? T('编辑链接 / 素材') : T('添加链接 / 素材'), kicker: `ASSET / ${project.code}`, size: 'compact', onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, T('取消')),
          h('button', { type: 'submit', form: 'pw-asset-form', className: 'pw-btn pw-btn--primary' }, T('保存素材'))),
      },
      h('form', { id: 'pw-asset-form', onSubmit: submit },
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: T('显示名称'), full: true }, h('input', { className: 'pw-input', value: form.label, autoFocus: true, placeholder: T('例如：GitHub 仓库 / 设计稿 / Demo 视频'), onChange: e => set('label', e.target.value) })),
          h(Field, { label: T('类型') }, h('select', { className: 'pw-select', value: form.kind, onChange: e => set('kind', e.target.value) }, [['link', T('链接')], ['file', T('本地文件')], ['note', T('备注')]].map(([id, label]) => h('option', { key: id, value: id }, label)))),
          h(Field, { label: T('链接 URL') }, h('input', { className: 'pw-input', value: form.url, placeholder: 'https://…', onChange: e => set('url', e.target.value) })),
          h(Field, { label: T('本地路径'), full: true }, h('input', { className: 'pw-input', value: form.path, placeholder: T('C:\\… 或相对路径'), onChange: e => set('path', e.target.value) })),
          h(Field, { label: T('说明'), full: true }, h('textarea', { className: 'pw-textarea', value: form.notes, placeholder: T('这是什么、为什么重要…'), onChange: e => set('notes', e.target.value) })))))
    }

    function AddSessionsModal({ projectId }) {
      const { state } = store
      const project = projectById(state, projectId)
      const [search, setSearch] = useState('')
      const [selected, setSelected] = useState(() => new Set())
      const [busy, setBusy] = useState(false)
      if (!project) return null
      const linked = new Set(safeArray(project.conversations).map(item => item.sessionId))
      const query = search.trim().toLowerCase()
      const list = safeArray(state.sessions).filter(item => {
        if (linked.has(item.id)) return false
        if (!query) return true
        return `${item.title} ${item.workspaceTitle || ''} ${item.id} ${item.cwd || ''}`.toLowerCase().includes(query)
      })
      function toggle(id) {
        setSelected(old => { const next = new Set(old); if (next.has(id)) next.delete(id); else next.add(id); return next })
      }
      async function submit() {
        if (selected.size === 0 || busy) return
        setBusy(true)
        const byId = new Map(safeArray(state.sessions).map(item => [item.id, item]))
        const added = [...selected].map(id => {
          const s = byId.get(id)
          return { sessionId: id, title: s?.title || T('未命名对话'), role: 'branch', label: '手动关联', historical: true, addedAt: Date.now(), archived: Boolean(s?.archived) }
        })
        const ok = await savePatch(project.id, { conversations: [...safeArray(project.conversations), ...added] }, T`已关联 ${added.length} 个对话`)
        setBusy(false)
        if (ok) uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: T('关联对话与分支'), kicker: `SOURCES / ${project.code}`, size: 'wide',
        description: T('从已自检的 DSH 对话中选择。归档对话也可以加入；关联只建立项目索引，不会重新激活原对话，也不会改动原对话。'),
        onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          h('span', { className: 'pw-foot-left' }, T`已选 ${selected.size} 个对话`),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, T('取消')),
          h('button', { type: 'button', className: 'pw-btn pw-btn--primary', disabled: selected.size === 0 || busy, onClick: submit }, busy ? T('关联中…') : T('加入项目'))),
      },
      h('div', { className: 'pw-search', style: { margin: '0 0 9px', background: 'var(--pw-surface)' } },
        h(Icon, { name: 'search', size: 14 }),
        h('input', { value: search, placeholder: T('搜索对话标题、工作区、cwd 或 session id…'), autoFocus: true, 'aria-label': T('搜索待关联对话'), onChange: e => setSearch(e.target.value), style: { background: 'var(--pw-paper)' } })),
      h('div', { className: 'pw-pick-list' },
        list.length === 0 ? h(EmptyCopy, null, state.scan.running ? T('对话自检仍在进行，请稍后再看。') : T('没有可添加的对话。所有已知对话都已关联，或没有匹配搜索。'))
          : list.map(item => h('label', { key: item.id, className: 'pw-pick' },
            h('input', { type: 'checkbox', checked: selected.has(item.id), onChange: () => toggle(item.id) }),
            h('span', null,
              h('b', null, item.title || T('未命名对话'), item.archived && h('span', { className: 'pw-chip pw-chip--ink', style: { marginLeft: '6px' } }, T('已归档'))),
              h('small', null, T`${item.workspaceTitle || T('未归属工作区')} · ${item.messageCount || 0} 条 · ${formatTime(item.updatedAt, 'date')} · ${item.id}`))))))
    }

    function ConfirmArchiveModal({ projectId }) {
      const { state } = store
      const project = projectById(state, projectId)
      if (!project) return null
      async function confirm() {
        const ok = await savePatch(project.id, { status: 'archived' }, T('项目已归档；可以在「已归档」类目继续查看与管理'))
        if (ok) uiStore.set({ modal: null, filter: 'archived', selectedId: project.id })
      }
      return h(ModalFrame, {
        title: T('把这个项目归档？'), kicker: T('ARCHIVE / 保留记录'), size: 'compact', onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, T('先不归档')),
          h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: confirm }, T('归档项目'))),
      },
      h('p', { className: 'pw-prose', style: { marginTop: 0 } }, T`「${project.name}」会进入独立的「已归档」类目。`),
      h('ul', { className: 'pw-list pw-mt-8' },
        h('li', null, T('所有档案字段、版本、内容作品、发布记录与历史都会保留；')),
        h('li', null, T('关联对话的标题、版本与线索继续留在工作台，即使原对话已在 DSH 中归档不可见；')),
        h('li', null, T('不会自动整理这个项目，但你可以随时点「恢复项目」再继续推进。'))))
    }

    function candidatePromptKey(candidates) {
      return safeArray(candidates).map(c => `${c.id}:${c.signature || ''}`).sort().join('|')
    }
    function readPromptedKey() {
      try { return localStorage.getItem(PROMPT_STORAGE_KEY) || '' } catch { return '' }
    }
    function writePromptedKey(value) {
      try { if (value) localStorage.setItem(PROMPT_STORAGE_KEY, value); else localStorage.removeItem(PROMPT_STORAGE_KEY) } catch { /* storage may be disabled */ }
    }

    function CandidatesModal() {
      const { state } = store
      const candidates = safeArray(state.candidates)
      const [names, setNames] = useState(() => Object.fromEntries(candidates.map(c => [c.id, c.name || ''])))
      const [autoMap, setAutoMap] = useState(() => Object.fromEntries(candidates.map(c => [c.id, true])))
      const [busy, setBusy] = useState('')
      const [error, setError] = useState('')
      useEffect(() => {
        if (candidates.length === 0 && uiStore.state.modal?.type === 'candidates') uiStore.closeModal()
      }, [candidates.length])
      function isAuto(id) { return autoMap[id] !== false }
      async function registerOne(candidate, quiet = false) {
        const data = await post(`/candidates/${encodeURIComponent(candidate.id)}/register`, {
          autoUpdate: isAuto(candidate.id), name: (names[candidate.id] || candidate.name || '').trim(),
        })
        if (!quiet) {
          const extra = data.productionAdded ? T`；同时从对话归档了 ${data.productionAdded} 个内容作品` : ''
          uiStore.notify(T`「${candidate.name}」已登记为项目${extra}`, 'success')
        }
        return data
      }
      async function handleRegister(candidate) {
        if (busy) return
        setBusy(candidate.id); setError('')
        try {
          await registerOne(candidate)
          await store.refresh()
          setBusy('')
        } catch (err) { setError(String(err?.message || err)); setBusy('') }
      }
      async function handleDismiss(candidate) {
        if (busy) return
        setBusy(candidate.id); setError('')
        try {
          await post(`/candidates/${encodeURIComponent(candidate.id)}/dismiss`, {})
          await store.refresh()
          setBusy('')
        } catch (err) { setError(String(err?.message || err)); setBusy('') }
      }
      async function registerAll() {
        if (busy || candidates.length === 0) return
        setBusy('all'); setError('')
        let success = 0
        let productions = 0
        let failed = 0
        for (const candidate of candidates) {
          try {
            const data = await registerOne(candidate, true)
            success += 1; productions += Number(data.productionAdded || 0)
          } catch { failed += 1 }
        }
        await store.refresh()
        setBusy('')
        writePromptedKey(candidatePromptKey(store.snapshot?.candidates || []))
        if (failed === 0) {
          uiStore.closeModal()
          uiStore.notify(T`已登记 ${success} 个项目${productions ? T`，并从 DSH 对话归档 ${productions} 个内容作品` : ''}`, 'success')
        } else {
          uiStore.notify(T`${success} 个已登记，${failed} 个失败；失败的候选已保留，可重试。`, 'error')
        }
      }
      function later() {
        writePromptedKey(candidatePromptKey(candidates))
        uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: T('对话自检：这些值得做项目管理吗？'), kicker: T('CONVERSATION SELF-CHECK / 待确认候选'), size: 'wide',
        description: T('工作台只根据本地可解释信号找出候选，不会自动登记。逐项确认是否建立项目档案，以及是否开启自动内容更新；标题可先直接改。'),
        onClose: later,
        footer: h(React.Fragment, null,
          h('span', { className: 'pw-foot-left' }, T`共 ${candidates.length} 个待确认 · 已勾选自动更新 ${candidates.filter(c => isAuto(c.id)).length} 个`),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', disabled: Boolean(busy), onClick: later }, T('稍后处理')),
          h('button', { type: 'button', className: 'pw-btn pw-btn--accent', disabled: Boolean(busy) || candidates.length === 0, onClick: registerAll }, busy === 'all' ? T('正在逐个登记…') : T('全部登记（按当前勾选）'))),
      },
      h('div', { className: 'pw-cand-toolbar' },
        h('p', null, T('高置信 = 标题 / 工作区明确标注开发项目，或同时出现构建意图与交付产物；中等置信可能是原型、工作流或内容资产，建议你快速复核。')),
        state.scan.running && h('span', { className: 'pw-chip pw-chip--accent' }, T`新对话自检中 ${state.scan.done}/${state.scan.total || '…'}`)),
      error && h('div', { className: 'pw-busy', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), error),
      candidates.length === 0 ? h('div', { className: 'pw-card' }, h(EmptyCopy, null, T('当前没有待确认候选。')))
        : candidates.map((candidate, index) => h('article', { key: candidate.id, className: 'pw-cand' },
          h('div', { className: 'pw-cand-num', 'aria-hidden': 'true' }, String(index + 1).padStart(2, '0')),
          h('div', { className: 'pw-cand-main' },
            h('div', { className: 'pw-cand-tags' },
              h(Chip, { tone: candidate.confidence === 'high' ? 'accent' : 'warn' }, candidate.confidenceLabel || (candidate.confidence === 'high' ? T('高置信') : T('可复核'))),
              h(Chip, { tone: 'ink' }, labelOf(store.catalog, 'projectTypes', candidate.kind, candidate.kind)),
              candidate.suggestedCode && h(Chip, null, candidate.suggestedCode),
              h(Chip, { tone: 'muted' }, T`${candidate.sessions?.length || 1} 个对话`)),
            h('input', { className: 'pw-cand-name', 'aria-label': T('登记后的项目名称'), value: names[candidate.id] ?? candidate.name, onChange: e => setNames(old => ({ ...old, [candidate.id]: e.target.value })) }),
            candidate.summary && h('p', { className: 'pw-cand-summary' }, candidate.summary),
            h('div', { className: 'pw-cand-reasons' }, safeArray(candidate.reasons).map((reason, i) => h('span', { key: i }, reason))),
            h('div', { className: 'pw-cand-sessions' },
              safeArray(candidate.sessions).slice(0, 4).map(session => h('div', { key: session.sessionId },
                h('b', null, session.role === 'main' ? 'MAIN' : 'BRANCH'), h('span', null, clip(session.title || session.sessionId, 86)))),
              safeArray(candidate.sessions).length > 4 && h('div', null, h('b', null, `+${candidate.sessions.length - 4}`), h('span', null, T('更多分支已包含在本次登记中')))),
            h('div', { className: 'pw-cand-actions' },
              h(Switch, { checked: isAuto(candidate.id), label: T('登记后开启自动内容更新'), onChange: value => setAutoMap(old => ({ ...old, [candidate.id]: value })) }),
              h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--sm', disabled: Boolean(busy), onClick: () => handleDismiss(candidate) }, busy === candidate.id ? T('处理中…') : T('暂不登记')),
              h('button', { type: 'button', className: 'pw-btn pw-btn--primary', disabled: Boolean(busy), onClick: () => handleRegister(candidate) }, busy === candidate.id ? T('登记中…') : (isAuto(candidate.id) ? T('登记并开启自动更新') : T('仅登记'))))))))
    }

    function ReviewPromptModal() {
      const { state } = store
      const settings = state.settings
      const due = state.schedule.pendingReview
      const autoProjects = safeArray(state.projects).filter(p => p.status === 'active' && p.autoUpdate)
      const [days, setDays] = useState(Number(settings.intervalDays) || 1)
      const [savingDays, setSavingDays] = useState(false)
      async function applyDays(next) {
        const value = Math.max(1, Math.min(30, Math.trunc(Number(next) || 1)))
        setDays(value)
        if (value === Number(state.settings.intervalDays)) return
        setSavingDays(true)
        try {
          await post('/settings', { intervalDays: value })
          setSavingDays(false)
          uiStore.notify(T`整理周期已改为每 ${value} 日`, 'success')
        } catch (error) { setSavingDays(false); uiStore.notify(String(error?.message || error), 'error') }
      }
      async function snoozeClose() { await scheduleAction('snooze'); uiStore.closeModal() }
      async function skip() { await scheduleAction('skip'); uiStore.closeModal() }
      function now() { uiStore.closeModal(); runReviewAction('scheduled', null) }
      return h(ModalFrame, {
        title: T('今天收工前，整理一下项目近况吗？'), kicker: T('DAILY REVIEW / 收工整理'), size: 'compact',
        description: T`计划时间 ${formatTime(due?.dueAt || state.schedule.nextReviewAt, 'full')}。只在你点击「现在整理」后，才会读取关联对话的新增内容并更新开启自动更新的项目。`,
        onClose: snoozeClose,
        footer: h(React.Fragment, null,
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: snoozeClose }, T('稍后提醒（1 小时）')),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: skip }, T('跳过本轮')),
          h('button', { type: 'button', className: 'pw-btn pw-btn--accent', onClick: now }, h(Icon, { name: 'spark', size: 14 }), T('现在整理'))),
      },
      h('div', { className: 'pw-card pw-mt-8' },
        h('div', { className: 'pw-card-k' }, h('span', null, T('本次会整理')), h('span', { className: 'pw-code' }, T`${autoProjects.length} 个项目`)),
        autoProjects.length === 0 ? h(EmptyCopy, null, T('当前没有「推进中 + 自动内容更新开启」的项目。确认整理只会完成这一轮提醒，不改动任何档案。'))
          : h('ul', { className: 'pw-list' }, autoProjects.slice(0, 6).map(project => h('li', { key: project.id }, T`${project.name} · 自 ${formatTime(project.lastReviewedAt || project.reviewFromAt, 'short')} 起的新增内容`)), autoProjects.length > 6 && h('li', null, T`还有 ${autoProjects.length - 6} 个项目…`))),
      h('div', { className: 'pw-mt-12' },
        h('div', { className: 'pw-card-k', style: { marginBottom: '7px' } }, h('span', null, T('整理周期 / CADENCE')), savingDays && h('span', null, T('保存中…'))),
        h('div', { className: 'pw-quick-cadence', role: 'group', 'aria-label': T('调整整理周期') },
          [1, 3, 7].map(value => h('button', { key: value, type: 'button', className: `pw-pill${Number(days) === value ? ' is-active' : ''}`, onClick: () => applyDays(value) }, T`每 ${value} 日`)),
          h('span', { style: { width: '1px', height: '18px', background: 'var(--pw-line)', margin: '0 3px' } }),
          h('input', { type: 'number', min: 1, max: 30, className: 'pw-input', value: days, 'aria-label': T('自定义周期天数'), onChange: e => setDays(e.target.value), onBlur: e => applyDays(e.target.value) }),
          h('span', { className: 'pw-muted', style: { fontSize: '11px' } }, T('天')))),
      autoProjects.length > 0 && h('p', { className: 'pw-footnote' }, T('自动整理只会：更新当前近况；追加明确的下一步、难点与版本；归档 DSH 对话中新出现的博文 / 视频 / 动画作品。它不会改动你的初衷、规划设计、开发阶段，也不会删除任何东西。确认后的结果可整次撤销。')))
    }

    function ReviewResultModal({ report }) {
      const [busy, setBusy] = useState(false)
      if (!report) return null
      const items = safeArray(report.items)
      const modeText = mode => mode === 'llm' ? T('模型整理') : mode === 'local' ? T('本地摘录') : mode === 'none' ? T('无新增') : mode === 'error' ? T('读取失败') : mode === 'llm+local' ? T('模型 + 本地') : String(mode || T('整理'))
      async function undo() {
        if (busy) return
        setBusy(true)
        try {
          const data = await post('/review/undo', { reportId: report.id })
          uiStore.closeModal(); uiStore.notify(data.message || T('已撤销本次整理'), 'success')
          await store.refresh()
        } catch (error) { setBusy(false); uiStore.notify(String(error?.message || error), 'error') }
      }
      function openFirst() {
        const first = items.find(item => item.projectId)
        if (first) openProject(first.projectId)
        else uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: report.trigger === 'scheduled' ? T('收工整理完成') : T('近况整理完成'), kicker: `REVIEW REPORT / ${formatTime(report.at, 'full')}`, size: 'wide',
        description: T('确认后的自动更新已写入项目档案。每一项变更都有记录；若之后没有手动改过这个项目，可以整次撤销。'),
        onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          h('span', { className: 'pw-foot-left' }, report.undoneAt ? T`已于 ${formatTime(report.undoneAt, 'short')} 撤销` : T('撤销会恢复到这次整理之前；被后续编辑过的项目会跳过')),
          !report.undoneAt && items.some(item => item.analysisMode !== 'error') && h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', disabled: busy, onClick: undo }, busy ? T('撤销中…') : T('撤销这次整理')),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, T('关闭')),
          h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: openFirst }, T('去工作台查看'))),
      },
      h('div', { className: 'pw-review-hero' },
        h('div', null,
          h('p', { className: 'pw-kicker' }, report.trigger === 'scheduled' ? T('SCHEDULED / 收工确认') : T('MANUAL / 手动整理')),
          h('h3', null, items.length ? T`已整理 ${items.length} 个项目近况` : T('这次没有可整理的项目')),
        h('p', null, report.analysisMode === 'local' ? T('本次摘要使用本地摘录模式；没有用模型生成摘要。') : report.analysisMode === 'llm' ? T('本次使用当前 DSH 默认模型完成摘要与更新。') : T('详见每个项目的说明。'))),
        h('span', { className: 'pw-review-count', 'aria-hidden': 'true' }, String(items.length).padStart(2, '0'))),
      report.warnings?.length > 0 && h('div', { className: 'pw-card', style: { background: 'color-mix(in srgb, var(--pw-warning) 10%, var(--pw-paper))', marginBottom: '9px' } },
        h('div', { className: 'pw-card-k' }, T('提醒 / WARNINGS')),
        h('ul', { className: 'pw-list' }, report.warnings.map((warning, i) => h('li', { key: i }, warning)))),
      items.length === 0 && h('div', { className: 'pw-card' },
        h(EmptyCopy, null, T('没有项目被纳入自动整理。请确认项目处于「推进中」并且已开启「自动内容更新」，或在下一次整理时选择手动归档。'))),
      items.map(item => h('article', { key: item.projectId, className: `pw-report-item${item.noNewMessages ? ' is-empty' : ''}` },
        h('div', { className: 'pw-report-head' },
          h('h4', null, item.projectName),
          h('span', { className: 'pw-row-actions' },
            item.suggestedStage && h(Chip, { tone: 'warn' }, T`建议阶段 → ${stageMeta(store.catalog, item.suggestedStage).label}`),
            h(Chip, { tone: item.analysisMode === 'error' ? 'danger' : item.analysisMode === 'llm' ? 'accent' : 'muted' }, modeText(item.analysisMode)))),
        item.summary && h('p', { className: 'pw-report-summary' }, item.summary),
        safeArray(item.progress).length > 0 && h('ul', { className: 'pw-list', style: { marginBottom: '8px' } }, item.progress.slice(0, 5).map((line, i) => h('li', { key: i }, line))),
        safeArray(item.changes).length > 0 && h('div', { className: 'pw-report-changes' }, item.changes.map((change, i) => h('span', { key: i }, change))),
        item.messageCount > 0 && h('p', { className: 'pw-footnote', style: { marginTop: '8px' } }, T`读取 ${item.sourceCount} 个有关联新增内容的对话，共 ${item.messageCount} 条新消息。`),
        safeArray(item.warnings).length > 0 && h('div', { className: 'pw-footnote', style: { color: 'var(--pw-warning)' } }, item.warnings.join(' · ')))))
    }

    function ModalHost() {
      const ui = useUi()
      const modal = ui.modal
      if (!modal) return null
      switch (modal.type) {
        case 'newProject': return h(NewProjectModal)
        case 'editProject': return h(EditProjectModal, { projectId: modal.projectId })
        case 'settings': return h(SettingsModal)
        case 'release': return h(ReleaseModal, { projectId: modal.projectId, releaseId: modal.releaseId })
        case 'publication': return h(PublicationModal, { projectId: modal.projectId, publicationId: modal.publicationId })
        case 'production': return h(ProductionModal, { projectId: modal.projectId, productionId: modal.productionId })
        case 'challenge': return h(ChallengeModal, { projectId: modal.projectId, challengeId: modal.challengeId })
        case 'milestone': return h(MilestoneModal, { projectId: modal.projectId, milestoneId: modal.milestoneId })
        case 'asset': return h(AssetModal, { projectId: modal.projectId, assetId: modal.assetId })
        case 'addSessions': return h(AddSessionsModal, { projectId: modal.projectId })
        case 'confirmArchive': return h(ConfirmArchiveModal, { projectId: modal.projectId })
        case 'assignOutput': return h(PendingAssignModal, { projectId: modal.projectId, item: modal.item, currentStage: modal.currentStage, onClose: () => uiStore.closeModal() })
        case 'candidates': return h(CandidatesModal)
        case 'reviewPrompt': return h(ReviewPromptModal)
        case 'reviewResult': return h(ReviewResultModal, { report: modal.report })
        default: return null
      }
    }

    function ToastLayer() {
      const ui = useUi()
      const toast = ui.toast
      if (!toast) return null
      const cls = toast.tone === 'error' ? ' is-error' : toast.tone === 'success' ? ' is-success' : ''
      return h('div', { className: `pw-toast${cls}`, role: toast.tone === 'error' ? 'alert' : 'status', 'aria-live': 'polite' },
        h('span', { style: { flex: 1 } }, toast.text),
        h('button', { type: 'button', 'aria-label': T('关闭通知'), onClick: () => uiStore.set({ toast: null }) }, '×'))
    }

    function OverlayHost({ ctx }) {
      activeCtx = ctx
      useStore()
      const ui = useUi()
      const { state } = store
      const modalOpen = Boolean(ui.modal)
      const candidates = safeArray(state?.candidates)
      const key = candidatePromptKey(candidates)
      useEffect(() => {
        if (!state || !state.settings.enabled || modalOpen || ui.reviewBusy || state.review?.running) return
        if (state.settings.promptCandidates && candidates.length > 0 && readPromptedKey() !== key) {
          writePromptedKey(key)
          uiStore.openModal({ type: 'candidates' })
          return
        }
        // Leftover candidates that were already shown (or "later") must not
        // block the due review prompt forever.
        if (state.schedule.pendingReview) uiStore.openModal({ type: 'reviewPrompt' })
      }, [state?.meta?.revision, state?.scan?.phase, state?.schedule?.pendingReview?.id, key, modalOpen, ui.reviewBusy, state?.review?.running])
      return h('div', { className: 'pw-overlay-host' },
        h('style', null, CSS + HUB_CSS),
        modalOpen && h(ModalHost),
        h(ToastLayer))
    }

    return {
      inject: ['slots', 'uiWorkspace'],
      apply(ctx) {
        activeCtx = ctx
        const localeSvc = typeof ctx?.get === 'function' ? ctx.get('locale') : (ctx && ctx.locale)
        if (localeSvc) {
          const applyLocale = () => {
            try {
              const snap = typeof localeSvc.getLocale === 'function' ? localeSvc.getLocale()
                : (typeof localeSvc.getSnapshot === 'function' ? localeSvc.getSnapshot() : null)
              const active = snap && snap.active ? String(snap.active) : ''
              if (!active || active === ACTIVE_LOCALE) return
              ACTIVE_LOCALE = active
              if (store.rawCatalog) store.catalog = localizeCatalog(store.rawCatalog)
              store.emit()
              uiStore.emit()
            } catch { /* locale service is optional */ }
          }
          applyLocale()
          ctx.effect(() => {
            let off = null
            try { off = typeof localeSvc.subscribe === 'function' ? localeSvc.subscribe(applyLocale) : null } catch { /* optional */ }
            return () => { try { if (typeof off === 'function') off() } catch { /* already disposed */ } }
          }, 'project-workbench: locale sync')
        }
        ctx.effect(() => {
          store.start()
          return () => store.stop()
        }, 'project-workbench: live state polling')
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL, order: 7, label: () => T('项目工作台'),
        }, WorkbenchLauncherIcon))
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: PANEL,
          children: { 'project-workbench.chat': { kind: 'single', scope: 'session' } },
        }, (props) => h(Workbench, { ...props, ctx })))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay', id: 'project-workbench-overlay', order: 60,
        }, (props) => h(OverlayHost, { ...props, ctx })))
      },
    }
  },
})
