# 项目工作台 Plus · dsh-project-workbench-plus

> **代码项目太多，全靠自己记忆会管不过来。**
>
> 本包是基于 [B3DDD/dsh-project-workbench](https://github.com/B3DDD/dsh-project-workbench) `0.2.0`（MIT）的独立增强分支，包名改为 `dsh-project-workbench-plus`、版本 `0.3.1`。与原作者无隶属关系；上游版权与许可见 [LICENSE](LICENSE)，修改说明见 [NOTICE.md](NOTICE.md)。English README: [README.en.md](README.en.md)。

它住在 DeepSeek Harness 里：自检 DSH 对话，把正在推进的项目收成可打开、可接着做的项目档案（初衷、阶段、版本、近况、内容作品、发布记录），并在原版基础上增加了**环节产出、项目脑图、项目专属对话、本地文档直开**。

## 相比上游 0.2.0 增强了什么

- **环节产出**：可选读取 `DSH_HOME/storages/project-workbench/outputs.v1.json`，按阶段（环节）列出交付文档、版本、待归入资料；文件点击通过同源 Host 接口交给系统默认程序打开（Windows `explorer.exe` / macOS `open` / Linux `xdg-open`），不再依赖外部文档服务或浏览器标签页。
- **项目脑图**：每个项目都有「项目脑图」页签，由项目档案、环节产出、内容作品、资料素材、里程碑、下一步、风险、对话分支自动生成；可折叠、可点击打开本地文件/外链。
- **项目专属对话**：项目详情右侧常驻内嵌对话栏，每个项目自动创建/复用属于自己的 DSH 会话（未分组的纯 `cwd` 会话，不会被 DSH 普通「新建会话」复用）；输入框保持空白，项目身份通过 Host 侧隐藏系统上下文注入，不会污染普通新对话。
- **本地文档直开**：`POST /project-workbench/api/open-doc` 校验路径后用系统默认程序打开文件或目录。
- **自动归档（0.3.1）**：Agent 创建项目时自动关联当前对话；已关联的活跃对话在助手回复 / 回合结束后自动做确定性增量扫描（不调用模型）。内容作品仍只含博文/视频/动画/幻灯片/卡片；npm 包、GitHub Release 与本地发布包会分别自动登记到版本、发布记录与资料素材，并带 `origin: "auto-capture"`、来源会话与消息序号，手动记录优先、重复扫描幂等。
- **中英双语（0.3.1）**：插件管理器标题/描述/详情文档和整个界面（含服务端下发的类型/阶段/平台标签）跟随 DSH 当前语言自动切换中文或 English；日期格式同步切换。
- **双击就地编辑（0.3.1）**：项目概览里的标题、简介、当前近况、开发初衷、目标用户、成功标准、规划设计、阶段范围和明确不做，直接鼠标双击文字即可编辑；Enter 保存单行、Ctrl/Cmd+Enter 或失焦保存多行，Esc 取消，原有「编辑档案」弹窗继续保留全部字段。
- **工具改进**：`project_workbench_get` 同时返回 `outputs` 环节产出；`project_workbench` 网关的 action/input 契约内联在工具描述里（不需要额外 skill）；`patchJson` 同时接受对象与 JSON 字符串。
- **稳定性和隐私修复**：部分修改设置不再重置其他设置；整理近况按对话记录进度，读取失败不丢消息；待确认候选不再压住每日整理提醒；无变化 PATCH 不再污染历史；本地文档允许目录只来自显式工作区/cwd/下载目录与用户配置，**不会默认把整个用户主目录加入白名单**。

## 安装

要求：DeepSeek Harness `^0.3.0-rc.4 || ^0.4.0-rc.1`（本包在 `0.3.0-rc.5` 上验证）。纯 JavaScript Host + Web Client，外加一个**可选**的 Python 3 导出脚本（没有 Python 时仅「环节产出」为空，其余功能不受影响）。

- npm（推荐）：`dsh plugin add dsh-project-workbench-plus`（刚发布的版本 24 小时内 pnpm 可能默认跳过，可写 `dsh plugin add dsh-project-workbench-plus@0.3.1` 立即安装）。
- GitHub Release 预构建包（无需 npm）：`dsh plugin add https://github.com/sam920/dsh-project-workbench-plus/releases/download/v0.3.1/dsh-project-workbench-plus-0.3.1.tgz`
- GitHub 源码：`dsh plugin add github:sam920/dsh-project-workbench-plus`
- 本地 tgz：在 DSH 的「插件」页选择构建出的 `dsh-project-workbench-plus-0.3.1.tgz` 安装（desktop profile 由应用管理，请用应用内插件页）。
- 仓库地址：<https://github.com/sam920/dsh-project-workbench-plus>；问题反馈：<https://github.com/sam920/dsh-project-workbench-plus/issues>
- 安装后重启/刷新 DSH；左侧栏出现「项目工作台」。

> 不要与上游 `dsh-project-workbench` 同时启用：两者提供同名侧栏/工具/存储，会冲突。

## 用它

1. 左侧栏打开 **项目工作台**（English UI: **Project workbench**），首次打开约 1–2 秒后自动自检对话；在候选弹窗逐项确认登记。界面语言跟随 DSH 设置，不需要单独安装语言包。
2. 在项目里编辑档案、切换开发阶段、登记版本、内容作品与平台发布。
3. 「环节产出」「项目脑图」「项目专属对话」在每个项目详情中可用（详见下文配置）。
4. 顶部「整理近况」「提醒设置」与上游一致。Agent 可调用 `project_workbench`（`action` + `input`）：`list / get / create / update / scan / register_candidate / run_review / discover_productions / rebuild_auto_productions`；`get` 返回项包含 `outputs`。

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
- 自动发现是只读的：不会写回你的 JSON，也不会移动/归档文件；扫描范围仅 `scanDirs`、已关联路径所在目录、`$WORKBENCH_SCAN_DIRS` 以及用户 Downloads 目录（非递归）。
- 若你使用与上游同结构的交付台账（`records[].output_path/src_paths/workspace/task`），可放到 `$DSH_HOME/storages/project-workbench/ledger.json` 或设置 `WORKBENCH_LEDGER` 启用 `@族名` 链接。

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
- 代码仓库、npm 包、GitHub Release、README、文档与截图集**不进入「内容作品」**：它们分别归入版本记录、发布记录和资料素材；「环节产出」仍只来自可选的 `outputs.v1.json`（只读导出，不会自动写回）。自动归档只读用户可见的助手文字，不读取工具日志/推理，也不把对话声明当作 npm/GitHub 官方核验；可在项目里手动修正或移除自动记录。
- `settings.autoCapture`（默认 `true`）控制无需模型的自动索引；关闭后不影响手动「扫描 DSH 对话产物」与用户确认的收工整理。
- 文档打开白名单见上；Host 的同源 API 沿用 DSH Web 服务鉴权。

## 目录结构

- `index.js`：Host 入口（工具、HTTP API、启动自检、定时器、隐藏项目上下文、启动时分离项目专属会话）
- `client.js`：单文件 Web Client（侧栏入口、主面板、全局弹窗、内嵌对话、环节产出、脑图）
- `lib/`：数据模型、候选识别、近况整理、交付物识别（`deliverables.js`）、排程、存储、工具定义、`context.js`、`open-doc.js`、`hub.js`、`outputs_hub.py`
- `examples/`：`outputs.v1.json` 与 `allowed-roots.json` 示例
- `docs/DETAIL.md`（中文）、`docs/DETAIL.en.md`（English）：插件详情说明
- `NOTICE.md`：与上游的关系和修改声明

## 开发与许可证

- 上游：`dsh-project-workbench` 0.2.0，MIT License，Copyright (c) 2026 B3DDD。
- 本分支的修改同样以 MIT 许可提供；再分发请保留 `LICENSE` 与本 `NOTICE.md`。详见 [LICENSE](LICENSE)。
