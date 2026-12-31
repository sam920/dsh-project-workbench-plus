# Project workbench · dsh-project-workbench-plus

**Too many code projects to keep in your head?** Project workbench reads your DeepSeek Harness conversations, finds projects in progress, and turns them into project records you can open and continue: goals, stages, versions, status, content works, releases and publications in one place. The interface follows DSH's active language (Chinese or English).

## What it does

- **Conversation scan and confirmation**: reads user and assistant text from top-level DSH conversations (including archived ones) and proposes candidates using local, explainable signals (development numbers, build intent, delivery evidence, titles and workspaces). Nothing is registered automatically; review, rename and confirm each candidate in the dialog.
- **Project record**: one-line definition and status, origin, audience, success criteria, use cases, pain points, design/plan, scope and out-of-scope, milestones, risks, next actions, journal, tags and linked assets.
- **Conversations and branches**: link multiple conversations to one project as main conversation or branches; archived conversations keep their title, session id and archived marker in the workbench.
- **Development stages and releases**: stages from P-1 strategy to maintenance; current version, release ledger, statuses, dev/publishing stage snapshots, links, notes and audit history.
- **Publishing**: tracks publishing stage, platform, published title, content type, status, link, account and date. Includes 30 platform presets plus an npm preset; never publishes to any external platform itself.
- **Content works (DSH conversations only)**: articles, videos, animations, slides and cards with version, stage, workflow, source conversation, artifact path and version history. Only explicit deliveries in linked conversations are detected; Grok Bot and other external tools remain manual.
- **Automatic capture (0.3.1)**: when an Agent creates a project through the tool, the calling conversation is linked automatically. Linked active conversations are scanned incrementally after assistant replies / turn end (debounced, no LLM). Content works stay limited to the five content types. A separate deterministic detector captures explicit npm package publications, GitHub Releases and local release archives into releases, publications and assets with source conversation, message seq, evidence and `origin: "auto-capture"`. Manual records always win; rescans are idempotent; a per-conversation cursor is kept separately from review progress.
- **Inline editing (0.3.1)**: double-click the project title, summary, current status, original intent, target users, success criteria, design, scope or out-of-scope in the overview to edit in place. Enter saves single-line fields, Ctrl/Cmd+Enter or blur saves multiline fields, Esc cancels; the full edit dialog still exposes every field.
- **Archived projects**: archived projects are kept intact and excluded from automatic updates; restore at any time.
- **Wrap-up review**: runs only after you confirm the reminder. Reads new messages since the last checkpoint for active auto-update projects; uses the current DSH default model with a constrained JSON shape, falling back to local excerpts. Review can be undone as a whole.
- **Agent tools and export**: one gateway tool `project_workbench` (`action` + `input`) by default; `agentToolMode: full` exposes the nine individual tools. `project_workbench_get` includes `outputs`; projects can be exported as JSON.
- **UI**: sidebar entry, native main panel, embedded project chat, stage outputs, project mind map and local document opener. Follows DSH light/dark theme tokens; no external fonts or images.

## Use

1. Open **Project workbench** from the sidebar. The first scan starts automatically after 1–2 seconds; review candidates in the dialog.
2. Edit the record, switch stages, register releases, content works and platform publications.
3. Use the links tab to associate source conversations; Agent-created projects link the source conversation automatically.
4. Stage outputs and the project mind map are available on every project; stage output configuration is optional.
5. Use **提醒设置 / Reminder settings** for wrap-up review time, cadence, startup scan and candidate prompts.

## Boundaries

- Candidate detection is heuristic and user-confirmed.
- Only user-visible user/assistant text is read. System prompts, reasoning, tool payloads and subagent internals are never treated as project content.
- Content works are limited to articles, videos, animations, slides and cards. Code repositories, npm packages, GitHub Releases, README/docs and screenshot sets are recorded under releases, publications and assets — not content works.
- Automatic deliverable detection is based on the assistant's visible text and can misclassify an announcement; verify important releases. It is not an official npm/GitHub verification.
- Automatic indexing never calls an LLM and does not overwrite manual records. It can be disabled with `settings.autoCapture = false`.
- Stage outputs come from optional `outputs.v1.json`; `outputs_hub.py` only reads it. Self-check writes/maintains one `autoGenerated: true` entry (hand-written entries are never touched), and `run_review` incrementally appends outputs from new conversation slices. Classification uses the project's configured taxonomy or its milestones, falling back to a generic lifecycle taxonomy; low-confidence files go to a visible `待归类` queue with candidates, and artifact kind / draft-final status are separate facets. No domain keyword table is built in. Optional LLM verification is off by default (`settings.classifyOutputsWithModel`): when enabled, `run_review` sends only `待归类` files to the default model in batches, with the closed stage list plus descriptions/keywords/examples; unknown stages or low confidence count as `null`. Still-uncertain files stay in `待归类` with a negative cache, re-asked only when taxonomy/evidence changes; results and cache live in `llmVerification` / `llmClassification`.
- State lives in `DSH_HOME/storages/project-workbench/state.v1.json` with atomic writes and `.bak`; DSH core, other plugins and original conversations are not modified.
- Review calls the configured DSH model only with the project's new linked conversation slice since the last checkpoint.

## Install and license

**Project Workbench Plus (项目工作台增强版)** is an independent enhanced fork `dsh-project-workbench-plus@0.3.10` based on `dsh-project-workbench` 0.2.0 (MIT, © 2026 B3DDD; see `LICENSE` and `NOTICE.md`). The latest published GitHub Release and npm latest are both 0.3.10; install it with `dsh plugin add dsh-project-workbench-plus`, from the GitHub release tarball or GitHub source, or install a locally built 0.3.10 `.tgz` through the DSH Plugins page. Repository: https://github.com/sam920/dsh-project-workbench-plus . Compatible with DeepSeek Harness `^0.3.0-rc.4 || ^0.4.0-rc.1` (verified on `0.3.0-rc.5`, with a regression pass on `0.4.0-rc.2`). Note: this is not [Administrator-Y/dsh-workbench-plus](https://github.com/Administrator-Y/dsh-workbench-plus), which focuses on sidebar/status-bar UI enhancements; install by the full package name `dsh-project-workbench-plus`.
