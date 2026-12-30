# Changelog

## 0.3.3

- Self-check now auto-enriches newly created projects: when a project has no historical conversations linked yet, strongly related past top-level conversations are attached automatically with the label "自检自动关联", and an auto-discovery pass runs over them. Matching uses distinctive project-name terms (3/4-char Chinese phrases + ASCII tokens) with a one-time backfill of compact term lists from cleaned full message bodies, so conversations whose title/first/last preview do not mention the project but whose middle turns do are still found. A user-message hit is required unless the score is high; project-workbench meta sessions and subagent sessions are skipped.
- Historical conversations are marked `historical: true` and are excluded from the startup `reviewedThrough` baseline. On their first review the cutoff is 0 instead of project creation / addedAt / lastReviewedAt; after that review progress advances to the review time. This fixes newly created projects with historical conversations being told "本次未发现新增对话" and never getting 近况/下一步/难点. Auto-enrichment now also runs one immediate review pass for the project, and the 80-message review budget is spread across all active conversations instead of taking only the tail of the corpus. Init repairs the old mistaken baseline (`reviewedThrough == lastReviewedAt` while `addedAt > lastReviewedAt`) for auto-linked conversations.
- AI output filing: documents/reports/LaTeX/PPT/ZIP files referenced in assistant replies (absolute paths and relative links resolved from the session cwd) of the matched conversations are collected (reference libraries, internal notes, archives and version duplicates filtered; newest file per version family kept) and written into the workbench-owned `outputs.v1.json` as an auto-generated "AI 产出" stage, so the 环节产出 tab and mind map show them immediately. A hand-written outputs entry for the same project is never overwritten.
- Auto-generated stage outputs are now grouped by generic document purpose (核查与审计 / 图表与展示 / 立项与方案 / 报告与写作 / 分析与数据 / 其他产出) instead of one undifferentiated "AI 产出" bucket. Conversation matching uses only the project's own name terms with corpus-normalized scores; no domain-specific vocabulary, skill names, or user-specific folder names are hardcoded. Output files are restricted to the session cwd or standard user folders, with generic reference/tool/cache/temp directories excluded. Added a domain-agnostic test using an unrelated urban-greening project.
- New-project matching only applies to active projects without historical conversations; existing curated projects are left untouched. Added tests for deep-body conversation matching, auto-linking and stage-output generation.

## 0.3.2

- Conversation self-check: periodic refresh is now event-driven. Session events mark a conversation dirty; an idle periodic pass does nothing (no full session listing), and an active pass reads only the dirty conversations instead of enumerating the whole corpus. Manual and startup scans still reconcile metadata and read only new or changed conversations.
- Scan progress now counts only conversations that actually need reading; unchanged sessions are reported as skipped.
- Fixed the unchanged-session comparison: the effective workspace title (including the cwd basename fallback) is compared, so conversations without a registered workspace title are no longer re-read on every scan.
- Tests: added coverage for repeated scans, idle dirty passes and single-session dirty refresh; removed a hard-coded test timestamp so the suite no longer depends on the wall clock.

## 0.3.1

- Auto-capture: projects created through the Agent tool (`project_workbench create`) now link the calling conversation, then immediately scan it. A debounced `session/event` listener incrementally scans linked active conversations after new assistant replies; no LLM is called and manual records always win.
- New deterministic deliverable detector (`lib/deliverables.js`): recognizes explicit npm package publications, GitHub Releases and local release archives in visible assistant text. Captures them under releases, publications and assets with `origin: "auto-capture"`, source conversation/message metadata, idempotent deduplication and a per-conversation cursor (stored separately from the review progress). Added npm platform preset.
- Content works stay scoped to articles, videos, animations, slides and cards; code repositories, npm packages, releases and screenshot/docs assets are no longer conflated with them. Clarified the UI copy for code projects.
- Bilingual client UI: all static client strings and server catalog labels now follow DSH's active locale (Chinese or English). Added English metadata detail document and `README.en.md`; dates and sorting labels use the active locale.
- Added optional `settings.autoCapture` (default true) to control model-free automatic indexing independently of wrap-up review.
- Schema preservation: releases, publications, assets and conversations keep provenance fields (`origin`, `sourceSessionId`, `sourceMessageSeq`, `evidence`, `autoDiscoveryThrough`) so manual and automatic records remain distinguishable.
- Inline editing: double-click project title, summary, current status, original intent, target users, success criteria, design, scope or out-of-scope in the project overview to edit in place. Enter saves single-line fields, Ctrl/Cmd+Enter or blur saves multiline fields, Esc cancels; the full edit dialog remains available for all fields.

## 0.3.0 (fork, based on upstream 0.2.0)

- Renamed package to `dsh-project-workbench-plus`; client module id and Cordis patch name updated accordingly.
- Added 环节产出 (stage outputs) exporter `lib/outputs_hub.py` and hub bridge `lib/hub.js`; optional Python 3, read-only, config via `outputs.v1.json`.
- Added 项目脑图 (project mind map) and 项目专属对话 (embedded per-project chat) with project-scoped runs that stay out of the workspace's reusable-blank session pool.
- Added local document opener `lib/open-doc.js` + `POST /project-workbench/api/open-doc`; allowed roots are explicit workspaces/cwds/Downloads plus user-configured roots (never the whole home directory).
- Removed legacy `127.0.0.1:18765` document-viewer dependency.
- Fixed: partial settings updates resetting unrelated settings; review failed conversation reads skipping unseen messages; pending candidates suppressing the daily review prompt; dangling `skill_map` / `project-workbench` skill reference; `project_workbench_get` now returns `outputs`; `patchJson` accepts objects; no-op patches no longer pollute history; production version normalization preserves prior fields.
- Converted hardcoded personal stage defaults into optional per-project `keywords` configuration.

## 0.2.0

- Upstream release by B3DDD. See https://github.com/B3DDD/dsh-project-workbench.
