# Changelog

## 0.3.16

- Fixed the Windows native folder picker: the 0.3.15 `Shell.Application.BrowseForFolder` call blocked inside a PowerShell child process without showing any dialog (the UI stayed at 选择中…). Replaced it with `System.Windows.Forms.FolderBrowserDialog` (`Add-Type -AssemblyName System.Windows.Forms`, `-STA`, UTF-8 output, encoded command), which was verified live through the DSH desktop window — the native 浏览文件夹 dialog appeared, Downloads was selected with the mouse/accessibility, OK returned `C:\Users\sam92\Downloads`, and cancel returns an empty path.
- Fixed pending-item assignment dialog not appearing in the real Harness desktop UI: the dialog was previously rendered locally inside the HubTab subtree, where it was clipped/hidden by the host panel container. Moved it to the global `ModalHost` via `uiStore.openModal({ type: 'assignOutput', projectId, item })`, the same overlay path used by New Project. Verified live in the running Harness window: clicking a 待归入 document title opens the 选择归入环节 dialog with the project's stages; Escape/取消 closes it. Clicking 选择文件夹… in the live panel opens the Windows 浏览文件夹 dialog; selecting 下载 and clicking 确定 returns the absolute path and shows the duplicate-folder toast. The folder selection→scan flow and pending assignment→stage move were also exercised end-to-end against a copy of live state (outputs.v1.json unchanged).
- Updated picker tests for the Windows Forms command; total tests remain 46 (all passing).

## 0.3.15

- Native folder picker for the project search-folder panel: a new `选择文件夹…` button and the `添加并扫描` button (when the input is empty) call `POST /project-workbench/api/pick-folder`, which opens the OS folder chooser and returns the selected absolute path; the UI fills the path and immediately adds + scans it. Manual absolute-path input still works.
- Cross-platform picker (`lib/folder-picker.js`): Windows `powershell.exe -STA` + `Shell.Application.BrowseForFolder` (encoded command, UTF-8 path), macOS `osascript choose folder`, Linux `zenity` with `kdialog` fallback. Cancel returns an empty path; unsupported systems report a friendly message asking for a pasted path. Dialog timeout 5 minutes; request goes through the authenticated same-origin Workbench API.
- Tests: 46 total, adding picker invocation/encoding/normalization/cancel/Linux-fallback/unsupported-platform coverage.

## 0.3.14

- Pending outputs are now directly assignable from the UI: clicking a 待归入 file title opens a stage-picker dialog listing the project's stages; choosing one saves `project.outputAssignments[familyKey] = {stage, title, path, at}` in `state.v1.json`, records a journal/history entry, invalidates the hub cache and moves the item into the selected stage in the read-only exporter snapshot. `outputs.v1.json` is still never rewritten.
- New endpoint `POST /projects/:id/assign-output` (`{path?, title?, stage}`), new gateway action `assign_output{projectId, stage, path?, title?}` and service `assignPendingOutput` validate the target stage against the project's configured stages. The exporter applies assignments to both folderFiles and rule-discovered pending items (including ambiguous ones) while preserving dedupe and ignored handling.
- The 待归入 hint now points to clicking the file title; assignment dialog copy is bilingual. End-to-end tested on a copy of live data: PRJ-003 pending 4 → 3, selected item appears in the chosen stage, outputs hash unchanged. Tests: 43 total.

## 0.3.13

- Manual-entry folder discoveries now auto-file instead of always asking the user: `outputs_hub.py` matches each `project.folderFiles` family name against the manual entry's stage `keywords` (same OR/`a+b` semantics as existing discovery). When exactly one stage matches and the entry is `auto: true`, the link is added to that stage in memory for the hub snapshot — `outputs.v1.json` is still never rewritten. Zero or multiple matching stages go to 待归入; ignored entries and already-linked families are skipped. Legacy/ambiguous files keep the previous pending behaviour.
- Live PRJ-001 check: `鹦鹉颗粒饲料_课题论证` now appears under 立项与目标 and `和尚鹦鹉营养需求与颗粒饲料综述` under 营养证据, pending drops from 2 to 0.
- Tests: 41 total, adding unique/ambiguous keyword auto-filing and read-only guarantees.

## 0.3.12

- Restored stage outputs after the 0.3.11 release: the read-only exporter no longer widens every project's `match` rule with broad project tags (which inflated pending discovery to hundreds of items and pushed export beyond the client/hub timeout), added a per-export directory-listing cache (live export ~16s → ~4s), raised the hub export timeout to 25s and the client state timeout to 30s. Manual `outputs.v1.json` entries keep their original configured match rules and stage counts.
- Folder search now works for manually curated stage-output entries too: matches are stored in `state.v1.json` as `project.folderFiles` (never rewriting `outputs.v1.json`) and merged into the visible 待归入 list by the exporter without duplicates or duplicate version families. Manual scan honors the entry's `match` rule (OR terms, `a+b` AND), skips families already linked or in `ignored`, collapses versions to the newest file, and clears that folder's entries on removal. Auto-generated entries keep the existing classify-and-append path.
- Folder hint copy now explains the `match` priority; tests updated. Tests: 40 total.

## 0.3.11

- User-designated project search folders: every project now has a `scanDirs` list (max 20 folders), editable from the **Stage outputs** tab (环节产出). Add a folder with an absolute path and it is scanned immediately; remove it without deleting existing file links; re-scan at any time and see per-folder status plus the last scan summary.
- Recursive folder scanner (`lib/folders.js`): includes files whose name matches the project name/tags anywhere under the folder, and all supported files inside a folder (or subfolder) whose name matches the project. Supports documents, slides, spreadsheets, images, media, archives, code/notebooks, configuration and scientific data formats (`.py`, `.js`, `.ts`, `.ipynb`, `.yaml`, `.pdb`, `.fasta`, `.fastq`, `.vcf`, `.parquet`, etc.). Skips hidden entries, symlinks, dependencies/build/cache/VCS directories and repository metadata; bounded to depth 6, 20,000 visited entries and 300 matched files per project per scan (newest kept when capped).
- Manual `outputs.v1.json` entries remain protected: scanning reports `protected: true` and never rewrites them. Auto entries keep existing links, deduplicate by normalized path, merge `scanDirs` into the generated entry and classify new files with the existing stage classifier.
- New HTTP endpoints `POST /projects/:id/folders` (add + scan), `DELETE /projects/:id/folders` (remove), `POST /projects/:id/scan-folders`; new gateway actions `add_folder`, `remove_folder`, `scan_folders`; `settings.scanDirs` is now persisted, validated, exposed in Reminder settings (one absolute path per line) and scanned for every active project by the existing name/tag auto-discovery.
- Local document opener allow-list now includes project-designated folders and `settings.scanDirs`, so discovered files can be opened directly. The Python exporter merges project `scanDirs` and tags from `state.v1.json` in memory (read-only) and accepts the broader scientific/code file types.
- Tests: 39 total, adding recursive folder matching/subtree inclusion, idempotent re-scan, removal, protected manual entries, settings-level scan folders, and exporter project-folder/tag discovery.

## 0.3.10

- Identity: README/README.en, package description and plugin-manager descriptions now lead with the fixed name **Project Workbench Plus（项目工作台增强版）** and the four core capabilities — project dossiers, stage outputs, project mind map, per-project chat. Added `project-workbench` and `project-dossier` npm keywords.
- Disambiguation: README/README.en and plugin detail docs now explicitly distinguish this package from `Administrator-Y/dsh-workbench-plus` (UI enhancements) and from its upstream `B3DDD/dsh-project-workbench`.
- No runtime code changes; documentation, metadata and version only. Tests: 35 total.

## 0.3.9

- Auto-discovery fixes: mixed-language names/tags such as `乳铁蛋白_bLF` now match each language part; short ASCII names match whole filename tokens (`AI` no longer matches `training`); single-word English project names such as `AlphaFold` auto-link without n-gram padding; and exporter `TYPES` now accepts the `.pdb`, `.cif`, `.fasta`, `.fa`, `.htm` and `.tiff` outputs that auto-import can add.
- Semver prerelease identifiers now use locale-independent code-point ordering.
- Tests: 35 total, adding single-word English name matching, mixed-name/short-token auto-discovery and scientific-output exporter regressions. Docs updated to the published 0.3.8 npm state and the 0.3.9 version.

## 0.3.8

- Auto-enrichment attaches up to six gated matching conversations (manual seeds still keep six; generic/weak candidates remain filtered); auto-import also picks up project files whose names match the project name or tags.
- Local 2026-12-30 audit patch (included in the published v0.3.8 tarball and installed package; `tests/exporter.test.mjs` is present in the source tree but not packed in the release asset): `lib/outputs_hub.py` falls back to the workspace-root `AI产出交付台账.json` when no store ledger or `WORKBENCH_LEDGER` is configured, restoring legacy `@family` stage links. Release/install notes point to GitHub Release v0.3.8; the package was also published to npm as 0.3.8.
- Tests: 32 total including the exporter fallback regression test.

## 0.3.7

- Auto-discovery imports files whose names match the project name or tags; manual entries remain protected and idempotent. Added a corresponding regression test.
- Local 2026-12-30 audit patch (working tree, not part of the published v0.3.7 tarball): `lib/outputs_hub.py` falls back to the workspace-root `AI产出交付台账.json` when no store ledger or `WORKBENCH_LEDGER` is configured, so legacy `@family` links keep their files. Added `tests/exporter.test.mjs`. Release/install notes now point to GitHub Release v0.3.7 while npm remains 0.3.2.

## 0.3.6

- Distinctive short project names auto-link; generic long names stay empty. Long mixed-conversation review selects project-relevant messages before filling the budget with recent messages. Added a regression test.

## 0.3.5

- Deliverable detection: negation and mixed-version sentences no longer turn "not yet published" or a planned `v0.4.0` into a published release; backtick-wrapped npm/GitHub URLs are cleaned instead of losing the version; local release archives after Chinese punctuation (for example `打包完成：dist\demo.tgz`) are recognized while planned packages stay ignored.
- Auto-discovery safety: automatically discovered content works never rewrite a manually curated work with the same type/title/path, and Windows/forward-slash path variants dedupe together. Relative local archive paths now resolve from the observed session header cwd even when the session cache has not been populated yet.
- Undo safety: reviews that found no new messages now keep an `afterSnapshot`, so undoing them still preserves deterministic auto-capture records added later.
- Background linking respects `autoUpdate: false`: a freshly auto-enriched project is linked but not immediately model-reviewed when automatic content updates are disabled.
- Provenance: `evidence` is preserved on auto-captured and manually normalized publications and assets as well as releases.
- Version handling: prerelease tags sort below their final release (`v1.0.0-beta < v1.0.0`) and numeric prerelease identifiers compare numerically.
- Bilingual client: assistant quick prompts now recompute when the DSH locale changes instead of freezing the locale from module load.
- Inline editing: a ref guard prevents duplicate async saves if blur/keydown race; failures still leave the draft open for retry and do not write the project.
- Docs: npm install notes now state that npm latest is `0.3.2` and the latest published GitHub Release is `0.3.4` while the `0.3.5` source version remains unreleased.
- Tests: 29 total, adding negation/wrapper/local-path detector cases, relative-cwd capture, manual content-work protection, empty-review undo, provenance normalization, gateway ToolRunContext propagation, semver ordering, autoUpdate-off background linking, catalog translation coverage, locale-reactive presets and client module loading.
- Mind map "对话分支" now excludes blank project-dedicated chats (label `项目专属对话` with zero messages). Those entries opened an empty page that looked like a new conversation; clicking any remaining conversation node opens an actual conversation. Project-dedicated chats that already contain messages stay visible.
- Fixed a regression where the journal entries in the project overview had been given a conversation-open click handler by mistake.

## 0.3.4

- Conversation auto-linking redesigned around the project profile (name + summary + tags + intent/plan) and manually linked seed conversations. A name-only generic project with no profile detail or seeds no longer auto-attaches unrelated chats. When the project has non-name tags, a candidate must match at least two distinct tag terms (one when fewer exist), so a single ambiguous word such as `cap` or generic words such as "人工智能" cannot pull in weekly reports, book recommendations or unrelated capacity notes; without tags, seeds require a non-name seed/profile context term. Seed conversations contribute only their title and user-message terms, never assistant/tool-loop terms.
- Auto-linking is now per-project instead of globally exclusive: the same conversation can belong to multiple projects (dedupe only checks the target project). Initial auto-enrichment still runs only for projects without historical conversations and attaches at most its single best match.
- New `refreshAutoLinks(projectId)` service and `project_workbench refresh_links{projectId}` gateway action: recompute auto-links from the current profile and manual seeds, replacing only conversations labeled `自检自动关联`. Dedicated project chats and `手动关联` entries are preserved. Up to six auto links with seeds, one without; returns `skipped` without changes when the project has neither profile detail nor seeds. Also exposed as `POST /project-workbench/api/projects/:id/refresh-links` and a "重新匹配自动关联" button in the client's conversation tab.
- Manually linked historical conversations are written with `label: 手动关联` and `historical: true` (older labels are normalized too). The next `run_review` reads them from message 0 once, and `collectOutputFiles` skips the filename-anchor filter for manually linked sources so explicit file links such as `result_T1.csv` are captured regardless of project name.
- Conversation nodes in the mind map's "对话分支" branch and conversation titles in the conversation list are now clickable and open the session through `uiWorkspace.openSession` (previously mind-map conversation leaves were static text and only the small 打开 button worked).
- Tests: profile/seed matching distinguishes Cap/bLF conversations from generic weekly/book chats; generic name-only project stays empty; a manually linked historical conversation imports outputs without an anchor filename; one conversation can auto-link to two projects; `refreshAutoLinks` replaces only auto entries and preserves manual seeds.

## 0.3.3

- Self-check now auto-enriches newly created projects: when a project has no historical conversations linked yet, strongly related past top-level conversations are attached automatically with the label "自检自动关联", and an auto-discovery pass runs over them. Matching uses distinctive project-name terms (3/4-char Chinese phrases + ASCII tokens) with a one-time backfill of compact term lists from cleaned full message bodies, so conversations whose title/first/last preview do not mention the project but whose middle turns do are still found. A user-message hit is required unless the score is high; project-workbench meta sessions and subagent sessions are skipped.
- Historical conversations are marked `historical: true` and are excluded from the startup `reviewedThrough` baseline. On their first review the cutoff is 0 instead of project creation / addedAt / lastReviewedAt; after that review progress advances to the review time. This fixes newly created projects with historical conversations being told "本次未发现新增对话" and never getting 近况/下一步/难点. Auto-enrichment now also runs one immediate review pass for the project, and the 80-message review budget is spread across all active conversations instead of taking only the tail of the corpus. Init repairs the old mistaken baseline (`reviewedThrough == lastReviewedAt` while `addedAt > lastReviewedAt`) for auto-linked conversations.
- AI output filing: documents/reports/LaTeX/PPT/ZIP files referenced in assistant replies (absolute paths and relative links resolved from the session cwd) of the matched conversations are collected (reference libraries, internal notes, archives and version duplicates filtered; newest file per version family kept) and written into a workbench-owned `outputs.v1.json` entry (`autoGenerated: true`), so the 环节产出 tab and mind map show them immediately. A hand-written outputs entry for the same project is never overwritten. Output files are restricted to the session cwd or standard user folders, with generic reference/tool/cache/temp directories excluded.
- Stage classification redesigned around research on records classification, project/research lifecycles and human-in-the-loop document classification: stage taxonomy is project data, not a plugin keyword table. Resolution order is an explicit configured `taxonomy` (`taxonomySource: "configured"`), the project's own milestones, then a generic lifecycle fallback (规划与立项 / 调研与设计 / 执行与产出 / 验证与评估 / 交付与发布 / 复盘与归档). Classification evidence is the file name, path, source conversation title and the reply context around that specific file; other files in the same reply are removed first, generic "已生成并交付" boilerplate is ignored, and words from the project name are downweighted as project subject rather than stage evidence (summaries/tags are not, because they often name workstreams). Document-form words (方案/报告/模板/report/draft…) are also downweighted and can never by themselves make a stage win. File format (`artifactKind`) and draft/final status (`status`) are recorded as separate facets. Files that do not clear the score/margin/confidence bar go to a visible `待归类` stage with ranked candidates instead of being forced into a bucket. `corrections` (path / file name / version family -> stage) override the classifier and survive version increments; `classifications` and `sources` are stored for transparency and offline reclassification. `run_review` reapplies taxonomy/corrections and incrementally appends outputs from new conversation slices; new gateway action `set_output_taxonomy` configures a project taxonomy and immediately reclassifies its auto outputs. `outputs_hub.py` passes item classification metadata through for UI candidate hints. No domain-specific vocabulary, skill names or user-specific folder names are hardcoded. Added a domain-agnostic test using an unrelated urban-greening project, plus tests for facets, confidence queue, corrections, taxonomy replacement and incremental output capture.
- Optional LLM classification tier (off by default): new setting `settings.classifyOutputsWithModel` (Settings → "用当前模型复核「待归类」产出") plus per-run `run_review{classifyWithModel?: boolean}`. When enabled, `run_review` sends only auto-entry files still in `待归类` to the current DSH default model — capped at 24 per project per review and batched 12 at a time — together with project name/summary/tags, the closed stage list, descriptions, keywords, examples, file name, conversation title and stored reply context. The verifier must return an exact stage name or null; unknown names and confidence below 0.6 are treated as null; still-uncertain files stay in `待归类`. New `lib/classify-model.js` implements prompt building, strict response validation and soft per-batch failure handling. Decisions (positive and negative) are cached in `llmVerification` keyed by a hash of project name/summary/tags + taxonomy + evidence (`sources` context/title/path), so unchanged files are not re-sent; project/taxonomy/evidence edits invalidate only affected entries. `llmClassification` records the last provider/model/attempted/accepted/calls; `classifications.source` can now be `llm` with an optional `reason`. `run_review{classifyWithModel:true}` can request classification-only model use even with `useModel:false`; otherwise `useModel:false` skips model calls. Model verification never touches hand-curated entries. Review reports now note how many pending outputs the model reviewed/accepted. Added tests with a mock model for prompt/response validation, default-off behavior, one-run override, classification, caching and no duplicate calls.
- Ownership safety: an older `autoGenerated: true` entry that lacks the plugin's own bookkeeping fields (`taxonomySource` / `sources` / `classifications`) is treated as user-curated and is never auto-reclassified or overwritten; only entries with those fields are managed automatically. The PRJ-007 outputs entry was explicitly converted to a hand-curated entry.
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
