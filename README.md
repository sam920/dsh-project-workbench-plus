# Project Workbench Plus（项目工作台增强版）· dsh-project-workbench-plus

> **代码项目太多，全靠自己记忆会管不过来。**
>
> 本包是基于 [B3DDD/dsh-project-workbench](https://github.com/B3DDD/dsh-project-workbench) `0.2.0`（MIT）的独立增强分支，包名改为 `dsh-project-workbench-plus`、版本 `0.3.17`。与原作者无隶属关系；上游版权与许可见 [LICENSE](LICENSE)，修改说明见 [NOTICE.md](NOTICE.md)。English README: [README.en.md](README.en.md)。

**Project Workbench Plus（项目工作台增强版）** 聚焦四个核心功能：**项目档案、环节产出、项目脑图、项目专属对话**，并附带安全的本地文档直开。它住在 DeepSeek Harness 里：自检 DSH 对话，把正在推进的项目收成可打开、可接着做的项目档案（初衷、阶段、版本、近况、内容作品、发布记录）。

## 相比上游 0.2.0 增强了什么

- **环节产出**：可选读取 `DSH_HOME/storages/project-workbench/outputs.v1.json`，按阶段（环节）列出交付文档、版本、待归入资料；文件点击通过同源 Host 接口交给系统默认程序打开（Windows `explorer.exe` / macOS `open` / Linux `xdg-open`），不再依赖外部文档服务或浏览器标签页。
- **项目搜索文件夹（0.3.17）**：每个项目的「环节产出」页都有「项目搜索文件夹」面板，可添加 / 移除任意本地文件夹并立即扫描；点击「选择文件夹…」（或在输入框为空时点击「添加并扫描」）会打开系统原生文件夹选择框，选完自动填入并立即添加扫描，也支持直接粘贴绝对路径；系统递归查找与项目名称或标签相关的文件（文件名或子目录名匹配，项目同名文件夹内的支持文件全部纳入），支持文档、表格、演示、图片、媒体、压缩包、代码/Notebook、配置与科研数据格式（`.py`、`.js`、`.ts`、`.ipynb`、`.yaml`、`.pdb`、`.fasta`、`.fastq`、`.vcf`、`.parquet` 等），自动归入环节产出并按既有规则分类。跳过隐藏项、符号链接、依赖/构建/缓存/版本库目录；单项目单次最多纳入 300 个文件（按修改时间取最新）。手工维护的 `outputs.v1.json` 条目不会被改写：其文件夹发现结果保存在 `state.v1.json` 的 `project.folderFiles`，由只读导出器自动归入唯一命中环节关键词的环节（内存中归类，不改写配置），只有零个或多个环节都匹配时才进入「待归入」。若手工条目配置了 `match` 规则，则按该规则匹配并跳过已关联/已忽略的版本系列。提醒设置里还可配置对所有项目生效的「默认搜索文件夹」。「待归入」里的文件标题可点击，弹出环节选择框由用户选择归入哪个环节；选择结果保存在 `project.outputAssignments`，导出快照中移动到所选环节，仍不改写手工 `outputs.v1.json`。
- **移除误入文档（0.3.17）**：「待归入」和「已归入」的每张产出卡片右侧都有删除按钮。点击后把该文档从工作台移除并记为忽略（保存在 `state.v1.json` 的 `project.ignoredOutputs`），立即从环节产出和待归入中消失；不改写手工 `outputs.v1.json`，也不删除磁盘上的原文件。后续文件夹扫描、自动发现、重新归类（含自动管理条目）和导出都不会再次收入它，同系列的历史版本一并隐藏。
- **改归环节（0.3.17）**：在「环节产出」里双击已归入文档的标题，会弹出「重新选择所属环节」选择框（当前环节有标记），选择其他环节后条目立即移到新环节；结果同样只保存在 `project.outputAssignments`，不改写 `outputs.v1.json`，版本系列文件合并显示，「待归类」中的条目也可直接改归到正式环节。待归入文档仍保持单击标题选择环节。
- **环节自由管理（0.3.17）**：在「环节产出」和「项目脑图」中都可以双击环节名称就地编辑、拖动左侧把手调整环节顺序、点右侧垃圾桶删除环节；「环节产出」底部与脑图顶部可添加新环节。所有改动保存在 `state.v1.json`（不改写手工 `outputs.v1.json`），两处共用同一快照自动联动；删除已有环节时其文档会移到「待归入」便于重新归入，重新添加同名环节可恢复原环节和文档。
- **项目脑图**：每个项目都有「项目脑图」页签，由项目档案、环节产出、内容作品、资料素材、里程碑、下一步、风险、对话分支自动生成；可折叠、可点击打开本地文件/外链。
- **项目专属对话**：项目详情右侧常驻内嵌对话栏，每个项目自动创建/复用属于自己的 DSH 会话（未分组的纯 `cwd` 会话，不会被 DSH 普通「新建会话」复用）；输入框保持空白，项目身份通过 Host 侧隐藏系统上下文注入，不会污染普通新对话。
- **本地文档直开**：`POST /project-workbench/api/open-doc` 校验路径后用系统默认程序打开文件或目录。
- **自动归档（0.3.1）**：Agent 创建项目时自动关联当前对话；已关联的活跃对话在助手回复 / 回合结束后自动做确定性增量扫描（不调用模型）。内容作品仍只含博文/视频/动画/幻灯片/卡片；npm 包、GitHub Release 与本地发布包会分别自动登记到版本、发布记录与资料素材，并带 `origin: "auto-capture"`、来源会话与消息序号，手动记录优先、重复扫描幂等。
- **中英双语（0.3.1）**：插件管理器标题/描述/详情文档和整个界面（含服务端下发的类型/阶段/平台标签）跟随 DSH 当前语言自动切换中文或 English；日期格式同步切换。
- **双击就地编辑（0.3.1）**：项目概览里的标题、简介、当前近况、开发初衷、目标用户、成功标准、规划设计、阶段范围和明确不做，直接鼠标双击文字即可编辑；Enter 保存单行、Ctrl/Cmd+Enter 或失焦保存多行，Esc 取消，原有「编辑档案」弹窗继续保留全部字段。
- **工具改进**：`project_workbench_get` 同时返回 `outputs` 环节产出；`project_workbench` 网关的 action/input 契约内联在工具描述里（不需要额外 skill）；`patchJson` 同时接受对象与 JSON 字符串。
- **稳定性和隐私修复**：部分修改设置不再重置其他设置；整理近况按对话记录进度，读取失败不丢消息；待确认候选不再压住每日整理提醒；无变化 PATCH 不再污染历史；本地文档允许目录只来自显式工作区/cwd/下载目录与用户配置，**不会默认把整个用户主目录加入白名单**。

## 安装

要求：DeepSeek Harness `^0.3.0-rc.4 || ^0.4.0-rc.1`（本包在 `0.3.0-rc.5` 上验证，并在本机 `0.4.0-rc.2` 上完成运行与回归）。纯 JavaScript Host + Web Client，外加一个**可选**的 Python 3 导出脚本（没有 Python 时仅「环节产出」为空，其余功能不受影响）。

- npm：`dsh plugin add dsh-project-workbench-plus`（npm 与 GitHub Release 最新均为 `0.3.17`）。
- GitHub Release 预构建包（最新已发布 0.3.17，无需 npm）：`dsh plugin add https://github.com/sam920/dsh-project-workbench-plus/releases/download/v0.3.17/dsh-project-workbench-plus-0.3.17.tgz`
- GitHub 源码：`dsh plugin add github:sam920/dsh-project-workbench-plus`（main 为 0.3.17 源码）
- 本地 tgz：在 DSH 的「插件」页选择 `dsh-project-workbench-plus-0.3.17.tgz`（或本地构建的 0.3.17 tgz）安装（desktop profile 由应用管理，请用应用内插件页）。
- 仓库地址：<https://github.com/sam920/dsh-project-workbench-plus>；问题反馈：<https://github.com/sam920/dsh-project-workbench-plus/issues>
- 安装后重启/刷新 DSH；左侧栏出现「项目工作台」。

> 不要与上游 `dsh-project-workbench` 同时启用：两者提供同名侧栏/工具/存储，会冲突。

## 用它

1. 左侧栏打开 **项目工作台**（English UI: **Project workbench**），首次打开约 1–2 秒后自动自检对话；在候选弹窗逐项确认登记。界面语言跟随 DSH 设置，不需要单独安装语言包。
2. 在项目里编辑档案、切换开发阶段、登记版本、内容作品与平台发布。
3. 「环节产出」「项目脑图」「项目专属对话」在每个项目详情中可用；在「环节产出」里可添加自己的项目搜索文件夹（详见下文配置）。
4. 顶部「整理近况」「提醒设置」与上游一致。Agent 可调用 `project_workbench`（`action` + `input`）：`list / get / create / update / scan / register_candidate / run_review / refresh_links / add_folder / remove_folder / scan_folders / discover_productions / rebuild_auto_productions`；`get` 返回项包含 `outputs`。

## 可选配置

所有状态都在 `$DSH_HOME/storages/project-workbench/`（默认 `~/.dsh/storages/project-workbench/`）；不会上传任何项目数据。

### 1. 环节产出 / 项目脑图数据（`outputs.v1.json`）

原版没有「环节」概念，本增强用一份**可选**的本机 JSON 描述每个项目的阶段和关联文件。文件不存在时环节产出为空，不影响其它功能。示例见 [examples/outputs.v1.example.json](examples/outputs.v1.example.json)：

```json
{
  "version": 1,
  "projects": [
    {
      "code": "PRJ-001",
      "match": "我的项目 关键词",
      "auto": true,
      "ignored": [],
      "scanDirs": ["D:/资料/项目文档"],
      "stages": [
        {
          "name": "需求与设计",
          "status": "进行中",
          "note": "可选备注",
          "keywords": "需求 设计 方案",
          "links": ["D:/资料/项目文档/需求说明_V2.pdf"],
          "versions": {}
        }
      ]
    }
  ]
}
```

- `projectId` / `code` / `name` 任一与工作台项目匹配即可（优先 `projectId`，其次 `code`，最后 `name`）。
- `match` 是项目的文件名匹配词：空格分隔为 OR，`a+b` 表示同时包含。
- `stages[].keywords` 同理；文档标题唯一命中一个阶段时会显示在该阶段，多个/零个命中进入「待归入」。
- `links` 可写绝对文件路径、目录路径或 `@交付台账族名`。
- 自动发现是只读的：不会写回你的 JSON，也不会移动/归档文件；扫描范围包括 `scanDirs`、已关联路径所在目录、`$WORKBENCH_SCAN_DIRS`、用户 Downloads 目录，以及项目页或提醒设置中由用户添加的文件夹（Host 的通用自动发现最多扫到 2 层子目录，项目级搜索文件夹最多 6 层；`outputs_hub.py` 自身的自动发现仍只扫顶层）。
- **用户添加的搜索文件夹**：项目级列表保存在 `state.v1.json` 的 `project.scanDirs`，扫描结果与最近一次状态保存在 `project.folderScan`，并同步进自动条目的 `scanDirs` 供导出器与「文件打开白名单」识别。匹配时优先使用该项目的 `outputs.v1.json` 条目里已有的 `match` 规则（空格为 OR，`a+b` 为 AND）；没有配置时按项目名称/标签匹配文件名或子目录名，与项目同名的文件夹内支持文件全部纳入。修改项目标签后重新扫描即可按新关键词匹配。手工维护的 `outputs.v1.json` 条目永不被改写，文件夹发现结果保存在 `project.folderFiles`；只读导出器会按该条目各阶段的 `keywords` 做唯一命中自动归入（内存中显示，不改写配置），仅无法唯一判定的进入「待归入」；自动条目则直接追加并按分类器归类。移除文件夹不会删除已归入的链接，同时清理对应 `folderFiles`。`settings.scanDirs` 是全局默认列表；项目页添加的文件夹只作用于当前项目。
- 若你使用与上游同结构的交付台账（`records[].output_path/src_paths/workspace/task`），可放到 `$DSH_HOME/storages/project-workbench/ledger.json` 或设置 `WORKBENCH_LEDGER` 启用 `@族名` 链接；两者都未配置时，会回退读取工作区根目录的 `AI产出交付台账.json`（2026-12-30 本地兼容补丁）。

**自动生成条目**：新项目通过自检关联历史对话时，插件会写入一条 `autoGenerated: true` 的条目，并按「阶段分类」自动归档对话里交付过的文件；你手写的条目的 `stages`/`links`（没有 `autoGenerated: true`）**不会被自动改写**（`set_output_taxonomy` 只会写入 `taxonomy` 字段）。旧版留下的 `autoGenerated: true` 条目如果没有 `taxonomySource` / `sources` / `classifications` 这些插件记账字段，也按用户自有条目保护，不会自动重分类。自动条目包含：

- `taxonomySource`：`default`（通用项目生命周期兜底：规划与立项 / 调研与设计 / 执行与产出 / 验证与评估 / 交付与发布 / 复盘与归档）、`project-plan`（由项目 `plan.milestones` 生成）、`configured`（项目自定义）。
- `taxonomy[]`：`{name, description, keywords, examples}`。可用 `project_workbench` 的 `set_output_taxonomy` action 设置（自动条目立即重新分类），或直接编辑文件后把 `taxonomySource` 设为 `configured`，下一次整理（`run_review`）会重新分类。
- `corrections`：把某个文件固定到指定阶段，键可以是绝对路径、文件名或版本系列名（去掉 `_V3` 等后缀），值为阶段名；例如 `{"需求说明": "调研与设计"}`。
- `classifications`：每个文件的分类结果 `{stage, confidence, candidates, artifactKind, status, source, reason?}`；`artifactKind`（文档/演示/数据表…）与 `status`（draft/final/revising…）是独立维度，不是阶段；`source` 为 `correction` / `classifier` / `llm`。
- `sources`：分类用到的来源对话标题与回复上下文（本机保存），用于在 taxonomy 或 corrections 变化后离线重新分类。
- `llmVerification` / `llmClassification`：可选的模型复核缓存与最近一次复核记录；只有开启了模型复核才会出现。

自动分类只把项目名称作为「项目主题词」并从阶段证据中降权（摘要和标签常会直接写出各工作流，不再降权），阶段判断来自阶段名、说明、关键词、示例，以及文件名、路径、来源对话标题和回复上下文；「方案 / 报告 / 模板」等文档形式词也会降权，不能单独决定阶段。不包含任何领域内置词。置信度不足的文件不会硬塞进某个阶段，而是进入「待归类」并显示候选；`classifications` 会通过导出器传给界面。自动条目的产出会在每次 `run_review` 时按新增对话增量补入并重新分类；手工条目不受影响。

**可选 LLM 复核（默认关闭）**：在「提醒设置 → 用当前模型复核『待归类』产出」打开 `settings.classifyOutputsWithModel` 后，`run_review` 只把自动条目里仍处于「待归类」的文件（每项目本轮最多 24 个，按 12 个一批）交给当前 DSH 默认模型。模型会收到项目名称/摘要/标签、完整阶段定义（名称、说明、关键词、示例）、待归类文件名、来源对话标题和回复上下文片段；它必须从封闭阶段表中选一个原样 `name` 或返回 `null`，低置信（`< 0.6`）、不存在的阶段名一律当作 `null`。模型仍不确定的文件留在「待归类」，并作为负结果缓存，不会每次整理都重复调用。复核结果写入 `llmVerification`（键为项目名称/摘要/标签、taxonomy 与文件证据的指纹；这些输入变化会自动重问），可在 `run_review` 用 `classifyWithModel: true/false` 单次覆盖设置（`classifyWithModel: true` 可在 `useModel: false` 时只做分类复核；不显式指定时 `useModel: false` 会跳过模型调用）；想强制重问可删除对应条目的 `llmVerification`。关闭开关后不会产生任何分类模型调用，已接受的模型结果仍按缓存保留。手工整理条目永远不会送模型复核。

**对话自动关联规则**：

- 自动关联只会在项目**还没有历史对话**时尝试一次，且初始最多自动挂载 **1 个**最高分对话；只有项目名称、没有摘要/标签/意图/规划时不会猜测，项目保持空，等待你手动选择种子对话。
- 匹配依据包括项目名称、摘要、标签、意图/规划和手动关联的种子对话（`label: 手动关联`；种子只使用标题与用户词，不使用助手/工具循环词）。项目有非名称标签时，候选至少命中 2 个不同标签词（标签词不足 2 个时命中 1 个），避免单个歧义词（如 `cap`）或“人工智能”这类泛化词把周报、新书推荐吸进来；无标签但有种子的项目则要求命中一个非项目名称的种子/画像上下文词。
- 同一个对话可以同时属于多个项目：匹配只排除本项目已关联的对话，不再使用跨项目的全局排除。
- 手动「关联对话」会写入 `label: 手动关联` 与 `historical: true`；下一次 `run_review` 会从消息 0 全量读取一次，并采集其中所有显式文件链接（不要求文件名重复项目名或标题），之后才按增量整理。
- `project_workbench` 新增 `refresh_links{projectId}`：按当前画像和种子重算自动关联，只替换 `label: 自检自动关联` 的对话（最多 6 个），保留项目专属对话和手动关联；项目既无画像也无种子时返回 `skipped`，不猜测。新增的自动对话需再运行一次 `run_review` 才会导入近况和产出。

### 2. 本地文档打开白名单（`allowed-roots.json`）

默认只允许打开：当前 DSH 工作区目录、已关联到项目对话的会话 `cwd`、用户 `Downloads` 目录。如需打开其它目录（例如 `D:/资料`），任选其一：

- 环境变量 `WORKBENCH_ALLOWED_ROOTS`（多个路径用系统路径分隔符 `;` / `:` 分隔）
- 文件 `$DSH_HOME/storages/project-workbench/allowed-roots.json`：`{"roots": ["D:/资料", "E:/归档"]}`（示例见 [examples/allowed-roots.example.json](examples/allowed-roots.example.json)）

路径会先 `realpath` 再判断是否在允许目录内；符号链接/目录穿越不能越界。**不会**默认放行用户主目录。

### 3. Python（可选）

「环节产出」导出器 `lib/outputs_hub.py` 仅用标准库。查找顺序：`WORKBENCH_OUTPUTS_PYTHON` → 常见 `python` / `python3` / Windows `py -3` / Python312 路径。也可用 `WORKBENCH_OUTPUTS_DIR` 指向自定义脚本目录。找不到 Python 时环节产出为空，工作台其余功能照常。

其它环境变量：`WORKBENCH_STORE`（存储目录）、`WORKBENCH_OUTPUTS_DB`、`WORKBENCH_STATE_DB`、`WORKBENCH_LEDGER`、`WORKBENCH_DOWNLOADS_DIR`、`WORKBENCH_SCAN_DIRS`（多个扫描目录，系统路径分隔符分隔）、`DSH_HOME`。

## 数据与边界

- 状态保存在 `$DSH_HOME/storages/project-workbench/state.v1.json`（原子写 + `.bak`）；不修改 DSH 核心、其他插件和原始对话。
- 候选识别是本地启发式；最终是否建立档案由你确认。
- 整理若调用 DSH 默认模型，只会把该项目检查点后新增的关联对话片段发给当前配置的模型；不使用模型时仅本地摘录。
- 定时整理始终先询问；不自动发布到任何平台。
- 内容作品识别只接受 DSH 对话中带明确产物路径和交付语句的产物。
- 代码仓库、npm 包、GitHub Release、README、文档与截图集**不进入「内容作品」**：它们分别归入版本记录、发布记录和资料素材。「环节产出」导出器只读；自检会为项目写入或维护一条 `autoGenerated: true` 的条目（手工条目绝不改写），并在 `run_review` 时按新增对话增量补入文件。自动归档只读用户可见的助手文字，不读取工具日志/推理，也不把对话声明当作 npm/GitHub 官方核验；可在项目里手动修正或移除自动记录。
- `settings.autoCapture`（默认 `true`）控制无需模型的自动索引；关闭后不影响手动「扫描 DSH 对话产物」与用户确认的收工整理。
- 文档打开白名单见上（另包含用户添加的项目级 / 全局搜索文件夹）；Host 的同源 API 沿用 DSH Web 服务鉴权。

## 目录结构

- `index.js`：Host 入口（工具、HTTP API、启动自检、定时器、隐藏项目上下文、启动时分离项目专属会话）
- `client.js`：单文件 Web Client（侧栏入口、主面板、全局弹窗、内嵌对话、环节产出、脑图）
- `lib/`：数据模型、候选识别、近况整理、交付物识别（`deliverables.js`）、排程、存储、工具定义、`context.js`、`open-doc.js`、`hub.js`、`outputs_hub.py`
- `examples/`：`outputs.v1.json` 与 `allowed-roots.json` 示例
- `docs/DETAIL.md`（中文）、`docs/DETAIL.en.md`（English）：插件详情说明
- `NOTICE.md`：与上游的关系和修改声明

## 与相似插件的区别

- 本包是 [B3DDD/dsh-project-workbench](https://github.com/B3DDD/dsh-project-workbench) `0.2.0` 的增强分支 `dsh-project-workbench-plus`，不是上游原版。
- 本包与 [Administrator-Y/dsh-workbench-plus](https://github.com/Administrator-Y/dsh-workbench-plus) 不是同一个项目：后者主要提供右侧栏底部停靠、会话状态条、终端识别、文件预览等 UI 增强；本包提供项目档案、环节产出、项目脑图、项目专属对话与本地文档直开。安装时请认准完整包名 `dsh-project-workbench-plus`。

## 开发与许可证

- 上游：`dsh-project-workbench` 0.2.0，MIT License，Copyright (c) 2026 B3DDD。
- 本分支的修改同样以 MIT 许可提供；再分发请保留 `LICENSE` 与本 `NOTICE.md`。详见 [LICENSE](LICENSE)。
