# Project workbench Plus · dsh-project-workbench-plus

> An independent enhanced fork of [B3DDD/dsh-project-workbench](https://github.com/B3DDD/dsh-project-workbench) 0.2.0 (MIT), published as `dsh-project-workbench-plus` version `0.3.1`. Not affiliated with the original author. See [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md). 中文说明见 [README.md](README.md)。

Project workbench lives inside DeepSeek Harness: it scans DSH conversations and turns projects in progress into records you can open and continue — origin, stage, versions, status, content works, releases and publications. The interface follows DSH's active language: Chinese or English.

## Highlights in 0.3.1

- **Automatic capture**: `project_workbench create` links the calling conversation through the tool execution context, then scans it immediately. Linked active conversations are incrementally rescanned after assistant replies / turn end (debounced, no LLM). Manual records always win.
- **Separate engineering deliverables**: npm packages, GitHub Releases and local release archives are detected from explicit user-visible assistant messages and recorded under **releases**, **publications** and **assets** with provenance (`origin: "auto-capture"`, source conversation/message seq, evidence). Content works stay limited to articles, videos, animations, slides and cards.
- **Bilingual UI**: all static interface copy and server-supplied catalog labels (project types, stages, platforms, statuses) follow the active DSH locale. Dates use the active locale. No second language package is needed.
- **npm platform preset** for publication records, plus an optional `settings.autoCapture` (default `true`) for model-free indexing, separate from wrap-up review.
- **Inline editing**: double-click the project title, summary, current status, original intent, target users, success criteria, design, scope or out-of-scope text in the overview to edit it in place. Enter saves single-line fields, Ctrl/Cmd+Enter or blur saves multiline fields, Esc cancels. The full edit dialog remains available for every field.

## Compared with upstream 0.2.0

- **Stage outputs**: optional `DSH_HOME/storages/project-workbench/outputs.v1.json` lists stages and linked files; local documents are opened with the OS default application through the same-origin Host API. The exporter is read-only; absent config simply leaves this tab empty.
- **Project mind map**: generated from the project record, stage outputs, content works, assets, milestones, next actions, risks and conversation branches.
- **Per-project chat**: embedded DSH chat for each project in an ungrouped session; project identity is provided as hidden runtime context, not prefilled into the composer. Startup detaches old project chats from normal workspace reuse.
- **Local document opener**: `POST /project-workbench/api/open-doc` validates the path and hands it to the OS default application.
- **Stability and privacy fixes**: partial settings updates no longer reset other settings; review tracks per-conversation progress and failed reads do not skip messages; pending candidates no longer suppress the daily review prompt; no-op PATCHes do not pollute history; allowed roots never include the whole home directory by default.

## Install

Requires DeepSeek Harness `^0.3.0-rc.4 || ^0.4.0-rc.1` (verified on `0.3.0-rc.5`). Pure JavaScript Host + Web Client, plus an optional Python 3 exporter for stage outputs.

- npm (recommended): `dsh plugin add dsh-project-workbench-plus` or `dsh plugin add dsh-project-workbench-plus@0.3.1` to bypass the short propagation wait.
- GitHub Release tarball: `dsh plugin add https://github.com/sam920/dsh-project-workbench-plus/releases/download/v0.3.1/dsh-project-workbench-plus-0.3.1.tgz`
- GitHub source: `dsh plugin add github:sam920/dsh-project-workbench-plus`
- Repository: https://github.com/sam920/dsh-project-workbench-plus

Do not enable this package together with upstream `dsh-project-workbench`: both register the same sidebar/tool/storage concepts and will conflict.

## Data and boundaries

- State lives in `$DSH_HOME/storages/project-workbench/state.v1.json` (atomic writes + `.bak`); original conversations are never modified. No project data leaves the machine.
- Content works = articles, videos, animations, slides, cards delivered in linked DSH conversations. Code repositories, npm packages, releases, README/docs and screenshots belong under releases, publications and assets instead.
- Automatic deliverable capture reads only user-visible assistant text; it never reads tool outputs, reasoning or system prompts. Treat detected releases as conversation claims, not official npm/GitHub verification; verify or edit important records.
- Stage outputs remain intentionally separate and read-only from optional `outputs.v1.json`; automatic capture never writes that file.
- Wrap-up review is confirmation-gated and may call the configured DSH model with the new conversation slice since the last checkpoint. `settings.autoCapture=false` disables only model-free automatic indexing.
- Document opening is restricted to explicit DSH workspaces, linked conversation cwd, Downloads and configured allowed roots.

## License

MIT. Upstream copyright © 2026 B3DDD. See [LICENSE](LICENSE), [NOTICE.md](NOTICE.md) and [CHANGELOG.md](CHANGELOG.md). Localized plugin detail: [docs/DETAIL.en.md](docs/DETAIL.en.md) / [docs/DETAIL.md](docs/DETAIL.md).
