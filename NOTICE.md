# NOTICE

`dsh-project-workbench-plus` is an independent fork of
[`dsh-project-workbench`](https://github.com/B3DDD/dsh-project-workbench) 0.2.0
by B3DDD, licensed under the MIT License (see `LICENSE`; Copyright (c) 2026 B3DDD).

This fork keeps the upstream MIT copyright notice and adds modifications
distributed under the same MIT License:

- package rename to `dsh-project-workbench-plus` and version 0.3.0;
- optional stage-outputs (`环节产出`) exporter and UI (`lib/outputs_hub.py`, `lib/hub.js`);
- project mind map, embedded per-project chat and hidden project context (`lib/context.js`, `client.js`, `index.js`);
- local document opener via same-origin API with explicit allow-list (`lib/open-doc.js`, `/project-workbench/api/open-doc`);
- fixes for partial settings updates, per-conversation review progress, candidate-vs-review prompts, gateway tool contract, `get` returning `outputs`, `patchJson` object support and no-op patch history noise.

No endorsement by the upstream author is implied. The fork does not include
any upstream names, logos or personal data beyond the original MIT-licensed
source and its attribution.

Fork maintained by sam920: https://github.com/sam920/dsh-project-workbench-plus
