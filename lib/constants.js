export const DEV_STAGES = [
  {
    id: 'p-1',
    label: 'P-1',
    name: '战略',
    description: '澄清产品哲学、需求演化、竞争定位与成功标准，由人拍板「该不该做」。',
  },
  {
    id: 'p0',
    label: 'P0',
    name: '定义',
    description: '收敛 proposal：做给谁、解决什么、边界在哪、怎么算成功；由人签字。',
  },
  {
    id: 'p1',
    label: 'P1',
    name: 'SDD 实现',
    description: '照 spec 做出可运行产物 + 通过的 spec 校验；一个 feature 一个会话。',
  },
  {
    id: 'p2',
    label: 'P2',
    name: '验证',
    description: '独立 review + fixture 验收；由人最终验收并决定发布、退回或继续迭代。',
  },
  {
    id: 'released',
    label: '发布',
    name: '已发布',
    description: '某个版本已经对外发布，开始收集反馈并维护。',
  },
  {
    id: 'maintenance',
    label: '维护',
    name: '维护中',
    description: '围绕已发布版本持续修复、迭代与沉淀下一版本。',
  },
]

export const PUBLISHING_STAGES = [
  { id: 'not_started', label: '未启动', description: '尚未开始整理对外内容。' },
  { id: 'text_editing', label: '文本整理', description: '把项目过程与结果整理为可发布文字、脚本或说明。' },
  { id: 'github_updated', label: 'GitHub 更新', description: 'README、Release、代码与示例已经更新。' },
  { id: 'grokbot_workflow', label: 'Grok Bot 工作流', description: '进入 Grok Bot 的选题 / 拆解 / 审稿 / 再分发流程。' },
  { id: 'ready_to_publish', label: '发布准备', description: '标题、简介、封面、标签、素材与发布许可已齐备。' },
  { id: 'published', label: '已发布', description: '至少一个平台已经正式发布。' },
  { id: 'retrospective', label: '复盘沉淀', description: '已回收数据、记录经验，并迭代下一轮内容。' },
]

export const PROJECT_TYPES = [
  { id: 'code', label: '代码 / 开源项目' },
  { id: 'plugin', label: 'DSH 插件' },
  { id: 'skill', label: 'Skill / 技能' },
  { id: 'app', label: 'App / 应用' },
  { id: 'workflow', label: '工作流 / 自动化' },
  { id: 'video', label: '视频 / 动画' },
  { id: 'article', label: '博文 / 报告' },
  { id: 'design', label: '设计 / 原型' },
  { id: 'research', label: '调研 / 研究' },
  { id: 'other', label: '其他可发布内容' },
]

export const PROJECT_STATUSES = [
  { id: 'active', label: '推进中' },
  { id: 'paused', label: '暂停' },
  { id: 'archived', label: '归档' },
]

export const RELEASE_STATUSES = [
  { id: 'planned', label: '计划中' },
  { id: 'in_progress', label: '开发中' },
  { id: 'testing', label: '验证中' },
  { id: 'released', label: '已发布' },
  { id: 'deprecated', label: '已废弃' },
]

export const PUBLICATION_STATUSES = [
  { id: 'planned', label: '计划中' },
  { id: 'draft', label: '草稿' },
  { id: 'review', label: '待审核' },
  { id: 'scheduled', label: '已排期' },
  { id: 'published', label: '已发布' },
]

export const CHALLENGE_STATUSES = [
  { id: 'open', label: '待解决' },
  { id: 'watching', label: '观察中' },
  { id: 'resolved', label: '已解决' },
]

export const CHALLENGE_SEVERITIES = [
  { id: 'low', label: '低' },
  { id: 'medium', label: '中' },
  { id: 'high', label: '高' },
]

/**
 * Publishing presets distilled from 发布平台.docx and the user's 30-platform
 * Grok Bot profile. `group` follows the source document's four-layer view;
 * `priority` is the source profile's P0–P3 signal, not an automatic rule.
 */
export const PLATFORM_GROUPS = [
  { id: 'code', label: '代码社区', note: 'GitHub 做主库，国内做镜像；一次 Release 多处同步。' },
  { id: 'article', label: '技术博文', note: '分层投入：掘金 / 少数派 / InfoQ 认真写，其余可同步。' },
  { id: 'ai', label: 'AI 垂直社区', note: '偏好能点开就跑的 Demo、Notebook 与 Skill。' },
  { id: 'video', label: '视频社区', note: 'B 站长片做深，其他平台做竖屏拆条与分发。' },
  { id: 'other', label: '其他 / 自定义', note: '未列出的渠道可自行填写。' },
]

export const PLATFORMS = [
  { id: 'github', name: 'GitHub', group: 'code', priority: 'P0', role: '主仓库 · Release · Star 主指标' },
  { id: 'npm', name: 'npm', group: 'code', priority: 'P0', role: 'JS 包发布 · 版本与安装入口' },
  { id: 'gitee', name: 'Gitee', group: 'code', priority: 'P0', role: '国内访问 · 中文用户 · 仓库镜像' },
  { id: 'atomgit', name: 'AtomGit', group: 'code', priority: 'P0', role: '国产 AI / Agent / Demo 主场' },
  { id: 'gitlink', name: 'GitLink', group: 'code', priority: 'P2', role: '高可信度补充 · 竞赛 / 科研 / AI Infra' },
  { id: 'jihu_gitlab', name: '极狐 GitLab', group: 'code', priority: 'P3', role: '边缘选项 · 企业 DevOps' },
  { id: 'openi', name: 'OpenI 启智', group: 'code', priority: 'P3', role: '可选 · AI 开源与算力' },
  { id: 'juejin', name: '稀土掘金', group: 'article', priority: 'P0', role: '复刻日志主力 · 工程问题 → 实验 → 数据' },
  { id: 'sspai', name: '少数派', group: 'article', priority: 'P1', role: '第一人称体验与工作流精品' },
  { id: 'infoq', name: 'InfoQ 中文站', group: 'article', priority: 'P1', role: '季度精选 · 架构权衡与工程案例' },
  { id: 'wechat_mp', name: '微信公众号', group: 'article', priority: 'P0', role: '自有深度读者 · 完整叙事与沉淀' },
  { id: 'zhihu', name: '知乎', group: 'article', priority: 'P0', role: '搜索问答 · 长文主力' },
  { id: 'oschina', name: '开源中国 OSCHINA', group: 'article', priority: 'P1', role: '每次 Release 发项目动态' },
  { id: 'tencent_cloud', name: '腾讯云开发者社区', group: 'article', priority: 'P1', role: '云上实践 · 真实使用场景' },
  { id: 'aliyun', name: '阿里云开发者社区', group: 'article', priority: 'P1', role: '通义 / 百炼 / 云原生实践' },
  { id: 'huawei_cloud', name: '华为云开发者社区', group: 'article', priority: 'P1', role: '昇腾 / 鸿蒙 / 行业 AI' },
  { id: 'csdn', name: 'CSDN', group: 'article', priority: 'P2', role: '教程 · SEO · 归档，可同步' },
  { id: '51cto', name: '51CTO 博客', group: 'article', priority: 'P2', role: '实用教程与运维安全，可同步' },
  { id: 'segmentfault', name: 'SegmentFault 思否', group: 'article', priority: 'P2', role: '回答具体技术问题' },
  { id: 'v2ex', name: 'V2EX', group: 'article', priority: 'P2', role: '「分享创造」收集真实反馈' },
  { id: 'weibo', name: '微博', group: 'article', priority: 'P2', role: '短观点 · 发布 · 热点' },
  { id: 'cnblogs', name: '博客园', group: 'article', priority: 'P3', role: '暂观察，不作为主阵地' },
  { id: 'modelscope', name: 'ModelScope 魔搭', group: 'ai', priority: 'P0', role: '可体验 Demo / Notebook / Skill' },
  { id: 'waytoagi', name: 'WaytoAGI', group: 'ai', priority: 'P1', role: '照着做就能用的工作流与 Agent 教程' },
  { id: 'bilibili', name: 'B 站', group: 'video', priority: 'P0', role: '主要视频阵地 · 8–20 分钟深度片' },
  { id: 'douyin', name: '抖音', group: 'video', priority: 'P1', role: '曝光入口 · 30–90 秒竖屏拆条' },
  { id: 'xiaohongshu', name: '小红书', group: 'video', priority: 'P1', role: '3:4 封面 · 清单 · 工具流 · 前后对比' },
  { id: 'wechat_channels', name: '视频号', group: 'video', priority: 'P1', role: '微信熟人与职场关系 · 导流公众号' },
  { id: 'kuaishou', name: '快手', group: 'video', priority: 'P2', role: '较低受众层级的 AI 工具教学' },
  { id: 'xigua', name: '西瓜视频', group: 'video', priority: 'P3', role: '顺手同步已有中长视频' },
  { id: 'haokan', name: '好看视频', group: 'video', priority: 'P3', role: '顺手同步已有中长视频' },
]

export const CONTENT_TYPES = [
  { id: 'article', label: '文章 / 博文' },
  { id: 'video', label: '视频' },
  { id: 'repo', label: '代码仓库 / Release' },
  { id: 'demo', label: 'Demo / Skill' },
  { id: 'post', label: '短帖 / 动态' },
  { id: 'other', label: '其他' },
]

export const STAGE_IDS = new Set(DEV_STAGES.map((item) => item.id))
export const PUBLISHING_STAGE_IDS = new Set(PUBLISHING_STAGES.map((item) => item.id))
export const TYPE_IDS = new Set(PROJECT_TYPES.map((item) => item.id))
export const STATUS_IDS = new Set(PROJECT_STATUSES.map((item) => item.id))
export const RELEASE_STATUS_IDS = new Set(RELEASE_STATUSES.map((item) => item.id))
export const PUBLICATION_STATUS_IDS = new Set(PUBLICATION_STATUSES.map((item) => item.id))
export const PLATFORM_IDS = new Set(PLATFORMS.map((item) => item.id))

export function labelOf(items, id, fallback = '') {
  return items.find((item) => item.id === id)?.label || fallback || id || ''
}
