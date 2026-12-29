# Changelog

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
