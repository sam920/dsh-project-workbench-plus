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
  .pw-hub-dead { color:var(--pw-danger); font-family:var(--pw-mono); font-size:9.5px; }
  .pw-hub-extra { display:flex; flex-wrap:wrap; gap:4px; align-items:center; }
  .pw-hub-mini { font-family:var(--pw-mono); font-size:9px; color:var(--pw-muted); text-decoration:none; padding:2px 5px; background:var(--pw-paper); border:1px solid var(--pw-line); }
  .pw-hub-mini:hover { color:var(--pw-accent); border-color:var(--pw-accent); }
  .pw-hub-mini.is-dead { opacity:.6; }
  .pw-hub-more { font-family:var(--pw-mono); font-size:9px; color:var(--pw-muted); }
  .pw-hm-bar { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:10px; color:var(--pw-muted); font-size:11.5px; }
  .pw-hm-actions { display:inline-flex; gap:4px; }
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
  a.pw-hm-leaf:hover { border-color:var(--pw-accent); background:var(--pw-soft-accent); }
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
        if (style === 'date') return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(value)
        if (style === 'full') return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(value)
        if (style === 'time') return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(value)
        return new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(value)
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
          throw new Error(data?.error?.message || `打开文档失败（${response.status}）`)
        }
        throw new Error('无法连接项目工作台服务')
      } catch (error) {
        uiStore.notify(`无法打开文档：${String(error?.message || error || '未知错误')}`, 'error')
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
      snapshot: null, catalog: null, error: null, loading: false, started: false,
      listeners: new Set(), timer: null, inFlight: null,
      // Components read the snapshot as `store.state`; keep one source of truth
      // so both the hook and the visible slot render the same fetched object.
      get state() { return this.snapshot },
      subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn) },
      emit() { for (const fn of [...this.listeners]) { try { fn() } catch { /* one view must not block others */ } } },
      async refresh() {
        if (this.inFlight) return this.inFlight
        this.inFlight = (async () => {
          const controller = new AbortController()
          const timer = setTimeout(() => controller.abort(), 9000)
          try {
            const response = await fetch(`${API}/state`, { credentials: 'same-origin', headers: { accept: 'application/json' }, signal: controller.signal })
            const data = await response.json().catch(() => null)
            if (!response.ok || !data || !data.ok) throw new Error(data?.error?.message || `读取工作台失败（${response.status}）`)
            this.snapshot = data.state
            this.catalog = data.catalog || this.catalog
            this.error = null
          } catch (error) {
            this.error = error?.name === 'AbortError'
              ? '读取工作台超时（9 秒）。请确认本地工作台服务仍在运行，再点「重新读取」。'
              : String(error?.message || error || '无法连接项目工作台')
          } finally {
            clearTimeout(timer)
            this.inFlight = null
            this.emit()
          }
        })()
        return this.inFlight
      },
      acceptState(state, catalog) {
        if (state) this.snapshot = state
        if (catalog) this.catalog = catalog
        this.error = null
        this.emit()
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
      React.useSyncExternalStore(
        (onChange) => {
          const off = store.subscribe(onChange)
          if (!store.started) store.start()
          return off
        },
        () => store.snapshot,
        () => null,
      )
      return { state: store.snapshot, catalog: store.catalog || EMPTY_CATALOG, error: store.error }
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
      const response = await fetch(`${API}${path}`, {
        credentials: 'same-origin',
        ...options,
        headers: { accept: 'application/json', ...(options.body !== undefined ? { 'content-type': 'application/json' } : {}), ...(options.headers || {}) },
      })
      const data = await response.json().catch(() => null)
      if (!response.ok || !data || !data.ok) throw new Error(data?.error?.message || `请求失败（${response.status}）`)
      if (data.state) store.acceptState(data.state)
      else await store.refresh()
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
      return found ? found.name : (id === 'other' ? '自定义渠道' : (id || '其他'))
    }
    function projectById(state, id) { return safeArray(state?.projects).find(p => p.id === id) }
    async function canOpenSession(ctx, id) {
      try {
        const get = (name) => typeof ctx?.get === 'function' ? ctx.get(name) : ctx?.[name]
        const svc = get('uiWorkspace')
        if (!svc || typeof svc.openSession !== 'function') throw new Error('会话打开服务不可用')
        let archived = false
        try {
          const snap = get('workspaces')?.list?.getSnapshot?.()
          archived = Array.isArray(snap?.archivedSessionIds) && snap.archivedSessionIds.includes(id)
        } catch { archived = false }
        if (archived) {
          if (typeof window.confirm === 'function' && !window.confirm('该对话已在 DSH 工作区中归档。要从归档恢复并打开吗？')) return
          if (typeof svc.unarchiveSession !== 'function') throw new Error('该对话已归档，请先在左侧工作区取消归档。')
          await svc.unarchiveSession(id)
          uiStore.notify('已从归档恢复对话', 'success')
        }
        svc.openSession(id)
      } catch (error) { uiStore.notify(String(error?.message || error || '无法打开该对话'), 'error') }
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

    function ModalFrame({ title, kicker, description, children, footer, onClose, size = '', closeLabel = '关闭' }) {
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
        uiStore.notify('对话自检已启动，正在阅读历史对话…')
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
        uiStore.notify(String(error?.message || error || '整理失败'), 'error')
      }
    }

    async function scheduleAction(action) {
      try {
        await post('/schedule/action', { action })
        if (action === 'snooze') uiStore.notify('已改到 1 小时后再提醒', 'info')
        if (action === 'skip') uiStore.notify('已跳过本轮，下次按设定周期提醒', 'info')
        if (action === 'preview') uiStore.notify('已触发收工提醒预览', 'info')
      } catch (error) { uiStore.notify(String(error?.message || error), 'error') }
    }

    async function exportWorkbench() {
      try {
        const response = await fetch(`${API}/export`, { credentials: 'same-origin', headers: { accept: 'application/json' } })
        const data = await response.json()
        if (!response.ok || !data?.ok) throw new Error(data?.error?.message || '导出失败')
        const blob = new Blob([JSON.stringify(data.export, null, 2)], { type: 'application/json;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `project-workbench-${todayStamp()}.json`
        document.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
        uiStore.notify('已导出项目档案 JSON', 'success')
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
        ['all', '全部', state.stats.total],
        ['active', '推进中', state.stats.active],
        ['paused', '已暂停', state.stats.paused],
        ['archived', '已归档', state.stats.archived],
      ]
      const query = ui.search.trim().toLowerCase()
      const list = safeArray(state.projects).filter(project => {
        if (ui.filter !== 'all' && project.status !== ui.filter) return false
        if (!query) return true
        return `${project.code} ${project.name} ${project.summary} ${(project.tags || []).join(' ')}`.toLowerCase().includes(query)
      })
      return h('aside', { className: 'pw-rail', 'aria-label': '项目索引' },
        h('div', { className: 'pw-rail-head' }, h('span', null, '档案索引 / INDEX'), h('b', null, String(state.projects.length).padStart(2, '0'))),
        h('div', { className: 'pw-filters', role: 'group', 'aria-label': '按状态筛选项目' },
          filters.map(([id, label, count]) => h('button', {
            key: id, type: 'button', className: `pw-filter${ui.filter === id ? ' is-active' : ''}`,
            'aria-pressed': ui.filter === id ? 'true' : 'false',
            onClick: () => uiStore.set({ filter: id }),
          }, label, ' ', h('span', { style: { opacity: .65, fontFamily: 'var(--pw-mono)', fontSize: '9.5px' } }, String(count))))),
        h('div', { className: 'pw-search' },
          h(Icon, { name: 'search', size: 14 }),
          h('input', {
            type: 'search', value: ui.search, placeholder: '筛选项目名称、标签…',
            'aria-label': '筛选项目', onChange: e => uiStore.set({ search: e.target.value }),
          })),
        h('div', { className: 'pw-project-list' },
          list.length === 0
            ? h('div', { className: 'pw-empty-rail' }, state.projects.length === 0 ? '还没有档案。先新建一个项目，或让工作台自检对话。' : '当前筛选下没有项目。试试切换到「全部」或「已归档」。')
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
                  project.status === 'archived' && h('span', null, ' / 已归档'),
                  project.autoUpdate && project.status === 'active' && h('span', { title: '自动内容更新已开启' }, ' / AUTO')),
                h('span', { className: 'pw-project-meta', style: { opacity: .72 } }, `${type} · ${formatTime(project.updatedAt, 'date')}`)))
            })),
        h('div', { className: 'pw-rail-foot' },
          state.candidates.length > 0 && h('button', {
            type: 'button', className: 'pw-cand-callout', onClick: () => uiStore.openModal({ type: 'candidates' }),
          },
          h('span', { className: 'pw-cand-top' }, h('span', null, '对话自检 / INBOX'), h('span', { className: 'pw-badge' }, String(state.candidates.length))),
          h('strong', null, '有待确认的项目候选'),
          h('small', null, '点开逐项确认是否登记，以及是否自动更新。'))))
    }

    function WorkbenchTop({ state, catalog, ui }) {
      const scan = state.scan
      const schedule = state.schedule
      const cadence = schedule.status === 'pending' ? '等待确认' : schedule.status === 'disabled' ? '已关闭' : schedule.nextReviewAt ? `${formatTime(schedule.nextReviewAt, 'short')} 下次整理` : '未安排'
      return h('header', { className: 'pw-top' },
        h('div', { className: 'pw-mast' },
          h('span', null, h('b', null, '# PROJECT WORKBENCH'), ' / PROJECT ARCHIVE / ', formatTime(state.now, 'date')),
          h('div', { className: 'pw-mast-right' },
            h('span', null, `收工整理 · 每 ${schedule.intervalDays || state.settings.intervalDays} 日 · ${cadence}`),
            h('span', null, `REV ${String(state.meta.revision || 0).padStart(3, '0')}`))),
        h('div', { className: 'pw-hero' },
          h('div', null,
            h('p', { className: 'pw-kicker' }, 'FROM CONVERSATIONS TO DELIVERABLES'),
            h('h1', null, '项目', h('span', null, '工作台')),
            h('p', { className: 'pw-hero-sub' }, '把每一段正在推进的对话，收成可追踪、可发布、可归档的项目档案。从 P-1 到发布，开发版本与内容版本各归其位。')),
          h('div', { className: 'pw-stats', 'aria-label': '项目概览' },
            [[state.stats.total, 'TOTAL / 项目总数'], [state.stats.active, 'IN FLIGHT / 推进中'], [state.stats.archived, 'ARCHIVED / 归档项目'], [state.stats.candidates, 'CANDIDATES / 待确认']].map(([value, label]) =>
              h('div', { className: 'pw-stat', key: label },
                h('span', { className: 'pw-stat-n' }, String(value || 0).padStart(2, '0')),
                h('span', { className: 'pw-stat-k' }, label))))),
        h('div', { className: 'pw-toolbar' },
          h('div', { className: 'pw-toolbar-group' },
            h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: () => uiStore.openModal({ type: 'newProject' }) }, h(Icon, { name: 'plus', size: 14 }), '新建项目'),
            h('button', { type: 'button', className: 'pw-btn', disabled: scan.running, onClick: () => doScan(false) },
              h(Icon, { name: 'scan', size: 15 }), scan.running ? `自检中 ${scan.done}/${scan.total || '…'}` : '自检对话'),
            h('button', { type: 'button', className: 'pw-btn', disabled: ui.reviewBusy || state.review.running, onClick: () => runReviewAction('manual', null) },
              h(Icon, { name: 'spark', size: 15 }), (ui.reviewBusy || state.review.running) ? '正在整理近况…' : '整理近况'),
            h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.openModal({ type: 'settings' }) },
              h(Icon, { name: 'clock', size: 15 }), '提醒设置')),
          h('div', { className: 'pw-toolbar-group' },
            scan.lastScanAt && h('span', { className: 'pw-chip pw-chip--muted' }, `上次自检 ${formatTime(scan.lastScanAt, 'short')}`),
            state.review.modelAvailable ? h('span', { className: 'pw-chip pw-chip--muted', title: '整理时优先用当前 DSH 默认模型总结；失败自动回退本地摘录' }, '模型整理可用') : h('span', { className: 'pw-chip pw-chip--muted' }, '本地摘录模式'),
            h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', onClick: exportWorkbench, title: '导出项目档案 JSON', 'aria-label': '导出项目档案 JSON' }, h(Icon, { name: 'download', size: 16 })))))
    }

    function EmptyWorkspace({ state, filter, ctx }) {
      const archivedView = filter === 'archived'
      return h('div', { className: 'pw-main-empty' },
        h('div', { className: 'pw-big-ghost', 'aria-hidden': 'true' }, archivedView ? 'A—' : '00'),
        h('p', { className: 'pw-kicker' }, archivedView ? 'ARCHIVED PROJECTS / 归档项目' : 'PROJECT LEDGER / 开始建立档案'),
        h('h2', null, archivedView ? '归档项目，也值得被好好记住。' : (state.projects.length ? '这一类目还没有项目。' : '把做过的事，变成有迹可循的项目。')),
        h('p', null, archivedView
          ? '对话归档后看不见了，但工作台会保留项目档案、版本、发布记录和关联对话标题。把已完成或暂停的项目移到这里，它们不会被自动整理覆盖。'
          : '你可以手动新建，也可以让工作台自检所有 DSH 对话。自检只会生成候选与依据，登记与否由你在弹窗里决定。'),
        h('div', { className: 'pw-toolbar-group' },
          h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: () => uiStore.openModal({ type: 'newProject' }) }, h(Icon, { name: 'plus', size: 14 }), '新建项目'),
          state.projects.length === 0 && h('button', { type: 'button', className: 'pw-btn', disabled: state.scan.running, onClick: () => doScan(false) }, h(Icon, { name: 'scan', size: 15 }), state.scan.running ? '正在自检对话…' : '自检我的对话'),
          state.candidates.length > 0 && h('button', { type: 'button', className: 'pw-btn pw-btn--accent', onClick: () => uiStore.openModal({ type: 'candidates' }) }, `查看 ${state.candidates.length} 个待确认候选`),
          archivedView && h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.set({ filter: 'all' }) }, '回到全部项目')))
    }

    function WorkbenchChatView(props) {
      return props.renderSlot('conversation.session', { view: 'chat' })
    }

    class ChatErrorBoundary extends React.Component {
      constructor(props) { super(props); this.state = { error: null } }
      static getDerivedStateFromError(error) { return { error } }
      componentDidCatch(error, info) { try { console.error('[project-workbench] embedded project chat failed', error, info) } catch { /* ignore */ } }
      render() {
        if (this.state.error) return h('div', { className: 'pw-chat-error' }, h(Icon, { name: 'alert', size: 16 }), h('b', null, '内嵌对话暂时无法显示'), h('p', null, String(this.state.error?.message || this.state.error)), h('p', { style: { marginTop: '8px' } }, '可以用右上角「独立打开」在完整对话页继续这个项目的主对话。'))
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

    function projectChatTitle(project) { return '项目对话 · ' + project.name }

    function findLinkedProjectChat(project) {
      const candidates = safeArray(project.conversations).filter(c => c && (c.label === '项目专属对话' || String(c.title || '').startsWith('项目对话 · ')))
      candidates.sort((a, b) => (Number(b.addedAt) || 0) - (Number(a.addedAt) || 0))
      return candidates.length ? candidates[0].sessionId : null
    }

    function linkProjectChat(project, sessionId, title) {
      try {
        const list = safeArray(project.conversations).filter(c => c && c.sessionId !== sessionId)
        list.push({ sessionId, title, role: 'branch', label: '项目专属对话', addedAt: Date.now() })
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
            if (!sessions || typeof sessions.retain !== 'function' || typeof sessions.create !== 'function') throw new Error('会话服务不可用')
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
          } catch (e) { if (!cancelled) setError(String(e?.message || e || '无法创建项目专属对话')) }
        }
        start()
        return () => { cancelled = true; if (current) { try { current.release() } catch { /* ignore */ } } }
      }, [project.id, forceNew])
      if (error) return h('div', { className: 'pw-chat-error' }, h(Icon, { name: 'alert', size: 16 }), h('b', null, '无法创建项目专属对话'), h('p', null, error))
      if (!reference) return h('div', { className: 'pw-chat-loading' }, h('span', { className: 'pw-spinner', 'aria-hidden': 'true' }), '正在准备项目专属对话…')
      if (!kit || typeof kit.SessionProvider !== 'function' || typeof kit.renderFactorySlot !== 'function') return h('div', { className: 'pw-chat-error' }, h('b', null, '当前界面没有提供内嵌对话能力'), h('p', null, '请用右上角「独立打开」，在完整对话页继续这个项目专属对话。'))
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
      if (!open) return h('aside', { className: 'pw-chat-rail', 'aria-label': '项目专属对话（已收起）' },
        h('button', { type: 'button', className: 'pw-chat-expand', title: '展开项目专属对话', onClick: onExpand },
          h(Icon, { name: 'spark', size: 14 }), h('span', null, '项目对话'), h('span', { className: 'pw-chat-expand-sub' }, clip(project.name, 20))))
      const startNew = () => {
        setForceNew(true)
        setGeneration(value => value + 1)
        setActiveSessionId(null)
      }
      const bindSession = (id) => {
        setActiveSessionId(id)
      }
      return h('aside', { className: 'pw-chat', 'aria-label': '项目专属对话' },
        h('div', { className: 'pw-chat-head' },
          h('div', { className: 'pw-chat-head-main' },
            h('p', { className: 'pw-chat-kicker' }, 'PROJECT CHAT / 项目专属对话'),
            h('div', { className: 'pw-chat-title' }, h('b', null, project.name), h('span', null, '新对话 · 独立于项目主对话'))),
          h('div', { className: 'pw-chat-head-actions' },
            h('button', { type: 'button', className: 'pw-chat-mini', title: '为这个项目新建一个专属对话', onClick: startNew }, h(Icon, { name: 'plus', size: 11 }), '新对话'),
            h('button', { type: 'button', className: 'pw-chat-mini', title: '在完整对话页打开当前项目专属对话', disabled: !activeSessionId, onClick: () => activeSessionId && canOpenSession(ctx, activeSessionId) }, h(Icon, { name: 'external', size: 11 }), '独立打开'),
            h('button', { type: 'button', className: 'pw-chat-mini', title: '收起项目专属对话', onClick: onCollapse }, '收起'))),
        h('div', { className: 'pw-chat-sub' }, '这是该项目的专属新对话（不是项目主对话）。直接输入命令并发送，助手在项目工作区执行，进度与结果实时显示在这里；每个项目记住自己的对话，也可随时点「新对话」。'),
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
            h('h2', null, error ? '暂时连不上工作台。' : '正在打开项目索引…'),
            h('p', null, error ? String(error) : '第一次打开时会先读取本地档案和对话自检状态。'),
            h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: () => store.refresh() }, '重新读取')))
      }
      const selected = projectById(state, ui.selectedId) || null
      const layoutClass = selected ? `pw-layout ${chatOpen ? 'is-chat' : 'is-chat-collapsed'}` : 'pw-layout'
      return h('div', { className: 'pw-app' },
        h('style', null, CSS + HUB_CSS),
        h(WorkbenchTop, { state, catalog, ui }),
        h('div', { className: layoutClass },
          h(Rail, { state, catalog, ui }),
          h('main', { className: 'pw-main', 'aria-label': '项目详情' },
            error && h('div', { className: 'pw-busy', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), '同步暂时中断：', String(error)),
            selected ? h(ProjectDetail, { key: selected.id, project: selected, state, catalog, ui, ctx })
              : h(EmptyWorkspace, { state, filter: ui.filter, ctx })),
          selected && h(WorkbenchChatDock, { key: selected.id, project: selected, state, ctx, kit: slotKit, open: chatOpen, onCollapse: () => setChatOpen(false), onExpand: () => setChatOpen(true) })))
    }

    const STATUS_TONE = { active: 'accent', paused: 'warn', archived: 'ink' }
    const SEVERITY_TONE = { low: 'muted', medium: 'warn', high: 'danger' }
    const RELEASE_TONE = { planned: 'muted', in_progress: 'accent', testing: 'warn', released: 'success', deprecated: 'danger' }
    const PUB_TONE = { planned: 'muted', draft: 'warn', review: 'warn', scheduled: 'accent', published: 'success' }
    const JOURNAL_SOURCE = { registration: '登记', manual: '手记', review: '手动整理', scheduled: '收工整理', 'auto-discovery': '作品归档' }
    const PRODUCTION_TYPE_LABEL = { article: '博文', video: '视频', animation: '动画', slides: '幻灯片', card: '卡片', other: '其他' }
    const WORKFLOW_LABEL = { dsh: 'DSH 对话', grokbot: 'Grok Bot', other: '外部工具' }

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

    function HubTab({ project, state }) {
      const hub = hubProjectFor(state, project)
      const empty = !hub || (safeArray(hub.stages).length === 0 && safeArray(hub.pending).length === 0)
      if (empty) return h('div', { className: 'pw-card' }, h(EmptyCopy, null, '这个项目还没有环节产出。在项目对话里让助手扫描资料、建立环节并归入文档后，会显示在这里和「项目脑图」。'))
      const stats = hubStats(hub)
      const pending = safeArray(hub.pending)
      return h('div', { className: 'pw-hub' },
        h('div', { className: 'pw-hub-summary' },
          h('div', { className: 'pw-hub-stat' }, h('b', null, String(stats.stages).padStart(2, '0')), h('span', null, '环节')),
          h('div', { className: 'pw-hub-stat' }, h('b', null, String(stats.items).padStart(2, '0')), h('span', null, '产出条目')),
          h('div', { className: 'pw-hub-stat' }, h('b', null, String(stats.files).padStart(2, '0')), h('span', null, '文件及目录')),
          h('div', { className: 'pw-hub-stat is-warn' }, h('b', null, String(stats.empty).padStart(2, '0')), h('span', null, '暂无材料的环节')),
          h('div', { className: 'pw-hub-src' }, '文档链接来自工作台环节产出', hub.generatedAt ? `快照 ${hub.generatedAt}` : '')),
        pending.length > 0 && h('section', { className: 'pw-hub-stage' },
          h('div', { className: 'pw-hub-stage-head' },
            h('span', { className: 'pw-hub-num' }, '＋'),
            h('h3', { className: 'pw-hub-stage-name' }, '待归入'),
            h(Chip, { tone: 'warn' }, '待确认'),
            h('span', { className: 'pw-hub-count' }, `${pending.length} 项新资料`)),
          h('p', { className: 'pw-hub-note' }, '已自动发现、但尚未唯一匹配到环节的新文档；可直接打开查看。在项目对话里让助手把它归入某个环节或忽略。'),
          h('div', { className: 'pw-hub-grid' }, pending.map((it, ii) => {
            const all = safeArray(it.files), main = all[0] || null
            return h('article', { key: ii, className: 'pw-hub-item' },
              h('div', { className: 'pw-hub-item-head' },
                h('div', { className: 'pw-hub-item-text' },
                  h('div', { className: 'pw-hub-item-title' }, it.name),
                  h('div', { className: 'pw-hub-item-meta' }, main ? h(React.Fragment, null, h('span', { className: 'pw-hub-ftype' }, main.type), main.version ? h('span', null, `V${main.version}`) : null, main.date ? h('span', null, main.date) : null) : h('span', null, '无可用文件'))),
                main && (main.path || main.url) && h('a', { className: 'pw-hub-open', ...(main.path ? docPathProps(main.path) : docAnchorProps(main.url)), title: main.name }, '打开 ', main.type, h(Icon, { name: 'external', size: 12 }))))
          }))),
        safeArray(hub.stages).map((st, si) => h('section', { key: si, className: 'pw-hub-stage' },
          h('div', { className: 'pw-hub-stage-head' },
            h('span', { className: 'pw-hub-num' }, String(si + 1).padStart(2, '0')),
            h('h3', { className: 'pw-hub-stage-name' }, st.name),
            h(Chip, { tone: String(st.status || '').startsWith('待') ? 'warn' : 'success' }, st.status || '待梳理'),
            st.unread > 0 && h('span', { className: 'pw-hub-update' }, `${st.unread} 条更新`),
            h('span', { className: 'pw-hub-count' }, `${safeArray(st.items).length} 项产出`)),
          st.note && h('p', { className: 'pw-hub-note' }, st.note),
          safeArray(st.items).length === 0
            ? h('p', { className: 'pw-hub-empty' }, '这个环节尚未关联产出。')
            : h('div', { className: 'pw-hub-grid' }, safeArray(st.items).map((it, ii) => {
                const all = safeArray(it.files)
                const live = all.filter(f => f && !f.source)
                const shown = live.length ? live : all
                const main = shown[0] || null
                const extra = shown.slice(1)
                return h('article', { key: ii, className: 'pw-hub-item' },
                  h('div', { className: 'pw-hub-item-head' },
                    h('div', { className: 'pw-hub-item-text' },
                      h('div', { className: 'pw-hub-item-title' }, it.name,
                        it.unread > 0 && h('span', { className: 'pw-hub-update' }, `${it.unread} 条更新`),
                        it.missingLatest && h(Chip, { tone: 'warn' }, `历史最高 V${it.highest} · 原件缺失`)),
                      h('div', { className: 'pw-hub-item-meta' },
                        main ? h(React.Fragment, null,
                          h('span', { className: 'pw-hub-ftype' }, main.type),
                          main.version ? h('span', null, `最新 V${main.version}`) : null,
                          main.date ? h('span', null, main.date) : null,
                          shown.length > 1 ? h('span', null, `${shown.length} 个文件`) : null
                        ) : h('span', null, '关联失效'))),
                    main && (main.path || main.url)
                      ? h('a', { className: 'pw-hub-open', ...(main.path ? docPathProps(main.path) : docAnchorProps(main.url)), title: main.name }, '打开 ', main.type, h(Icon, { name: 'external', size: 12 }))
                      : main ? h('span', { className: 'pw-hub-dead' }, '不可打开') : null),
                  extra.length > 0 && h('div', { className: 'pw-hub-extra' },
                    extra.slice(0, 4).map((ff, k) => (ff.path || ff.url)
                      ? h('a', { key: k, className: 'pw-hub-mini', ...(ff.path ? docPathProps(ff.path) : docAnchorProps(ff.url)), title: ff.name }, ff.type, ff.version ? ` V${ff.version}` : '')
                      : h('span', { key: k, className: 'pw-hub-mini is-dead' }, ff.type, ff.version ? ` V${ff.version}` : '')),
                    extra.length > 4 && h('span', { className: 'pw-hub-more' }, `+${extra.length - 4}`)))
              })))
      ))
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
          ? [...stages, { name: '待归入', status: '待确认', note: '自动发现但尚未归入环节', unread: 0, items: pending, pending: true }]
          : stages
        stageList.forEach((st, si) => {
          const items = []
          safeArray(st.items).forEach(it => {
            const all = safeArray(it.files)
            for (const f of all) if (f && f.path) seenFiles.add(normKey(f.path))
            const live = all.filter(f => f && !f.source)
            const main = (live.length ? live : all)[0] || null
            if (!main) {
              items.push({ title: it.name, meta: '原件缺失 / 关联失效', dead: true })
              return
            }
            const meta = `${main.type || mindmapExt(main.name) || '文档'}${main.version ? ' · 最新 V' + main.version : ''}${main.date ? ' · ' + main.date : ''}${all.length > 1 ? ' · ' + all.length + ' 个版本' : ''}`
            const target = main.path ? { path: String(main.path), url: '' } : mindmapOpenTarget(main.url, cwd)
            items.push({ title: it.name, meta, path: target.path, url: target.url, tooltip: main.name || it.name, dead: !target.path && !target.url, unread: Number(it.unread || 0) })
          })
          add({
            key: 'hub-' + si,
            title: st.name,
            tone: st.pending ? 'todo' : 'stage',
            sub: `${st.status || '待梳理'} · ${items.length} 项产出${st.unread > 0 ? ` · ${st.unread} 条更新` : ''}`,
            items,
            collapsedByDefault: true,
            tip: st.pending ? '自动发现但尚未归入环节' : (st.note || ''),
          })
        })
      }

      const workType = { article: '博文', video: '视频', animation: '动画', slides: '幻灯片', card: '卡片', other: '其他' }
      const works = []
      safeArray(project.productions).forEach(pr => {
        if (!pr) return
        const versions = safeArray(pr.versions)
        const lastVer = versions.length ? versions[versions.length - 1] : null
        const art = pr.artifactPath || (lastVer && (lastVer.artifactPath || lastVer.path)) || ''
        const target = mindmapOpenTarget(art, cwd)
        works.push({
          title: pr.title || '未命名作品',
          meta: `${workType[pr.type] || pr.type || '作品'}${pr.version ? ' · ' + pr.version : ''}${pr.stage ? ' · ' + pr.stage : ''}${versions.length > 1 ? ' · ' + versions.length + ' 版' : ''}`,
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
          title: pub.title || pub.name || '未命名发布',
          meta: `发布${pub.platform ? ' · ' + pub.platform : ''}${pub.status ? ' · ' + pub.status : ''}`,
          path: target.path,
          url: target.url,
          tooltip: pub.notes || '',
          dead: !target.path && !target.url,
        })
      })
      safeArray(project.releases).forEach(rel => {
        if (!rel) return
        works.push({
          title: rel.name || rel.title || rel.version || '版本记录',
          meta: `版本${rel.version ? ' ' + rel.version : ''}${rel.status ? ' · ' + rel.status : ''}${rel.date ? ' · ' + rel.date : ''}`,
          tooltip: rel.notes || '',
        })
      })
      add({ key: 'works', title: '内容作品', tone: 'work', sub: `${works.length} 项产出与版本`, items: works, collapsedByDefault: works.length > 8 })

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
        const type = isLink ? '链接' : (mindmapExt(rawPath) || mindmapExt(a.url) || '资料')
        materials.push({
          title: a.label || a.name || '未命名资料',
          meta: `${type}${a.notes ? ' · ' + mindmapClip(a.notes, 24) : ''}`,
          path: target.path,
          url: target.url,
          tooltip: a.notes || rawPath || a.url || '',
          dead: !target.path && !target.url,
        })
        if (rawPath) seenFiles.add(key)
      })
      add({ key: 'materials', title: '资料与素材', tone: 'asset', sub: `${materials.length} 份资料`, items: materials, collapsedByDefault: materials.length > 8 })

      const overview = []
      if (project.summary) overview.push({ title: mindmapClip(project.summary, 64), meta: '项目定义', tooltip: project.summary })
      if (project.statusSummary) overview.push({ title: mindmapClip(project.statusSummary, 64), meta: '当前近况', tooltip: project.statusSummary })
      const intent = project.intent || {}
      if (intent.successCriteria) overview.push({ title: mindmapClip(intent.successCriteria, 64), meta: '成功标准', tooltip: intent.successCriteria })
      if (intent.targetAudience) overview.push({ title: mindmapClip(intent.targetAudience, 64), meta: '面向对象', tooltip: intent.targetAudience })
      const plan = project.plan || {}
      if (plan.outOfScope) overview.push({ title: mindmapClip(plan.outOfScope, 64), meta: '范围之外', tooltip: plan.outOfScope })
      add({ key: 'overview', title: '项目概览', tone: 'info', sub: '定义 · 目标 · 边界', items: overview, collapsedByDefault: false })

      const statusText = { done: '已完成', todo: '待办', doing: '进行中', blocked: '阻塞', dropped: '已放弃' }
      const miles = safeArray(plan.milestones).map(m => ({
        title: m.title || '未命名里程碑',
        meta: `${statusText[m.status] || m.status || '待办'}${m.due ? ' · ' + m.due : ''}${m.notes ? ' · ' + mindmapClip(m.notes, 24) : ''}`,
        tooltip: m.notes || m.title || '',
      }))
      add({ key: 'milestones', title: '里程碑', tone: 'stage', sub: `${miles.length} 项`, items: miles, collapsedByDefault: miles.length > 8 })

      const nexts = safeArray(project.nextActions).map(a => ({
        title: a.title || '未命名待办',
        meta: `${a.done ? '已完成' : '待办'}${a.due ? ' · ' + a.due : ''}`,
        tooltip: a.title || '',
      }))
      add({ key: 'next', title: '下一步', tone: 'todo', sub: `${nexts.filter(x => x.meta.indexOf('已完成') !== 0).length} 项未完成`, items: nexts, collapsedByDefault: nexts.length > 8 })

      const sevText = { high: '高', medium: '中', low: '低' }
      const risks = safeArray(project.challenges).map(c => ({
        title: c.title || '未命名风险',
        meta: `${sevText[c.severity] || c.severity || '风险'} · ${c.status || 'open'}`,
        tooltip: c.detail || c.title || '',
      }))
      add({ key: 'risks', title: '难点与风险', tone: 'risk', sub: `${risks.length} 项`, items: risks, collapsedByDefault: risks.length > 8 })

      const convs = safeArray(project.conversations).map(c => ({
        title: c.title || c.sessionId || '未命名对话',
        meta: `${c.role === 'main' ? '主对话' : '分支'}${c.label ? ' · ' + c.label : ''}${c.archived ? ' · 已归档' : ''}`,
        tooltip: c.sessionId || '',
      }))
      add({ key: 'conv', title: '对话分支', tone: 'conv', sub: `${convs.length} 个对话`, items: convs, collapsedByDefault: convs.length > 8 })

      return branches
    }

    function MapTab({ project, state }) {
      const hub = hubProjectFor(state, project)
      const [collapsed, setCollapsed] = useState(null)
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
          h('span', null, '由项目档案、环节产出、内容作品、资料与素材自动生成；点击分支展开 / 收起，点击文档节点用本机默认程序打开。'),
          h('span', { className: 'pw-hm-actions' },
            h('button', { type: 'button', className: 'pw-btn pw-btn--sm pw-btn--ghost', onClick: () => setCollapsed(new Set()) }, '全部展开'),
            h('button', { type: 'button', className: 'pw-btn pw-btn--sm pw-btn--ghost', onClick: () => setCollapsed(new Set(branches.map((_, i) => i))) }, '全部收起'))),
        h('div', { className: 'pw-hm-canvas' },
          h('div', { className: 'pw-hm-tree' },
            h('div', { className: 'pw-hm-root' },
              h('small', null, project.code || 'PROJECT'),
              h('b', null, project.name),
              h('small', null, `${branches.length} 个分支 · ${totalItems} 项内容${hub ? ' · 含环节产出' : ''}`)),
            h('div', { className: 'pw-hm-fork' }, branches.map((st, si) => {
              const isCollapsed = collapsed === null ? defaultCollapsed.has(si) : collapsed.has(si)
              const items = safeArray(st.items)
              return h('div', { key: si, className: 'pw-hm-limb pw-hm-twig' },
                h('button', {
                  type: 'button',
                  className: 'pw-hm-joint' + (st.tone === 'todo' ? ' is-todo' : '') + (st.tone === 'risk' ? ' is-risk' : ''),
                  onClick: () => toggle(si),
                  'aria-expanded': isCollapsed ? 'false' : 'true',
                  title: (st.tip || st.title) + (isCollapsed ? '（点击展开）' : '（点击收起）'),
                },
                  h('b', null, h('span', { className: 'pw-hm-sign' }, isCollapsed ? '＋' : '−'), String(si + 1).padStart(2, '0'), ' ', st.title),
                  h('small', null, st.sub || `${items.length} 项`)),
                !isCollapsed && items.length > 0 && h('div', { className: 'pw-hm-fork pw-hm-fork--leaf' }, items.map((it, ii) => {
                  const inner = [h('b', { key: 't', className: 'pw-hm-leaf-title' }, it.title)]
                  if (it.meta) inner.push(h('small', { key: 'm' }, it.meta))
                  if (it.unread > 0) inner.push(h('span', { key: 'u', className: 'pw-hm-update' }, `${it.unread} 条更新`))
                  return h('div', { key: ii, className: 'pw-hm-limb' }, (it.path || it.url)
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
          if (hit) return { id: hit.workspaceId, path: hit.path || '', title: hit.title || hit.path || '工作区' }
        }
        for (const conv of convs) {
          const s = safeArray(state?.sessions).find(x => x.id === conv.sessionId)
          if (s && s.cwd) {
            const hit = items.find(w => w.path && w.path.toLowerCase() === String(s.cwd).toLowerCase())
            if (hit) return { id: hit.workspaceId, path: hit.path || '', title: hit.title || hit.path || '工作区' }
          }
        }
        if (items.length === 1) return { id: items[0].workspaceId, path: items[0].path || '', title: items[0].title || items[0].path || '工作区' }
      } catch { /* optional */ }
      return null
    }

    const ASSIST_PRESETS = [
      ['汇总近况', '请根据这个项目的环节产出和最近对话，写一份简洁的项目近况摘要：已完成什么、正在做什么、接下来 3 件最优先的事。'],
      ['检查缺口', '请检查这个项目各环节目前还缺哪些材料、证据或数据，按优先级列出最需要补的 3 项，并说明原因。'],
      ['归位新资料', '请扫描今天新产出的资料，把尚未归入环节的文档归到合适的环节；无法确定的列出来问我。'],
      ['更新项目说明', '请根据最新进展更新这个项目在工作台里的项目说明与下一步行动，改掉过时或含糊的表述。'],
    ]

    function AssistantTab({ project, state, ctx }) {
      const [text, setText] = useState('')
      const hub = hubProjectFor(state, project)
      const stats = hub ? hubStats(hub) : null
      const workspace = projectWorkspaceFor(ctx, project, state)
      const conversations = safeArray(project.conversations)
      const main = conversations.find(c => c.role === 'main') || conversations[0] || null
      const pending = hub ? safeArray(hub.pending).length : 0
      function buildPrompt() {
        const lines = ['【项目工作台 · 项目指令】', `项目：${project.name}（${project.code || project.id}）`]
        if (project.description) lines.push(`项目说明：${project.description}`)
        if (stats) lines.push(`项目环节：${stats.stages} 个 · 产出条目 ${stats.items} 项 · 文件及目录 ${stats.files} 个${pending ? ` · 待归入 ${pending} 项` : ''}`)
        if (workspace) lines.push(`工作区：${workspace.title}`)
        lines.push('', '请围绕该项目完成下面这条指令。先读取项目现状（工作台档案、环节产出与相关文档），完成后汇报你改了什么、还有什么没做：', '', text.trim())
        return lines.join('\n')
      }
      function submit() {
        const body = text.trim()
        if (!body) { uiStore.notify('先写下要对该项目下达的指令', 'error'); return }
        try {
          const get = (name) => typeof ctx?.get === 'function' ? ctx.get(name) : ctx?.[name]
          const svc = get('uiWorkspace')
          if (!svc || typeof svc.startSession !== 'function') throw new Error('会话服务不可用')
          const options = { prompt: buildPrompt(), whenDraftExists: 'replace' }
          if (workspace && workspace.id) svc.startSession(workspace.id, options)
          else svc.startSession(undefined, options)
          uiStore.notify('已打开新对话并带入指令；检查后按发送即可执行', 'success')
          setText('')
        } catch (error) { uiStore.notify(String(error?.message || error || '无法创建项目对话'), 'error') }
      }
      return h('div', { className: 'pw-asst' },
        h('div', { className: 'pw-asst-intro' },
          h('p', { className: 'pw-kicker' }, 'PROJECT ASSISTANT / 项目对话'),
          h('h3', null, '直接对这个项目下达指令'),
          h('p', null, '写下你要助手对这个项目做的完善或修改；点击「发送到新对话」后，DSH 会打开一个新对话，并把项目身份、现状摘要和你的指令填入输入框。你可在确认内容后按发送键执行，随后就在对话里继续与助手沟通。')),
        h('div', { className: 'pw-asst-ws' },
          h('span', null, '项目 ', h('b', null, project.code || project.id)),
          stats && h('span', null, '环节 ', h('b', null, String(stats.stages)), ' · 产出 ', h('b', null, String(stats.items)), pending ? ` · 待归入 ${pending}` : ''),
          workspace && h('span', null, '工作区 ', h('b', null, workspace.title)),
          main && h('span', null, '主对话 ', h('b', null, clip(main.title || main.sessionId, 28)))),
        h('div', { className: 'pw-asst-box' },
          h('label', { className: 'pw-asst-label', htmlFor: 'pw-asst-input' }, '给你的指令'),
          h('textarea', { id: 'pw-asst-input', className: 'pw-asst-input', rows: 5, placeholder: '例如：把今天新生成的两份报告归入对应环节，并检查预试验准备还缺什么。', value: text, onChange: e => setText(e.target.value), onKeyDown: e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') submit() } }),
          h('div', { className: 'pw-asst-presets' }, ASSIST_PRESETS.map(([label, value]) => h('button', { key: label, type: 'button', className: 'pw-asst-preset', onClick: () => setText(value) }, label))),
          h('div', { className: 'pw-asst-actions' },
            h('span', { className: 'pw-asst-hint' }, 'Ctrl/⌘ + Enter 发送 · 指令会先填入新对话输入框，不会自动执行'),
            h('div', { className: 'pw-asst-buttons' },
              main && h('button', { type: 'button', className: 'pw-btn pw-btn--sm', onClick: () => canOpenSession(ctx, main.sessionId), title: '打开当前项目主对话，继续原有上下文' }, h(Icon, { name: 'external', size: 12 }), '打开项目主对话'),
              h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: submit, disabled: !text.trim() }, h(Icon, { name: 'spark', size: 14 }), '发送到新对话'))),
          h('details', { className: 'pw-asst-preview' },
            h('summary', null, '查看将带入新对话的内容'),
            h('pre', null, buildPrompt()))),
        h('p', { className: 'pw-asst-foot' }, '想直接延续项目长期上下文，可点「打开项目主对话」在原有对话里输入；「发送到新对话」会新开一个对话，并把项目、环节和当前指令一起带过去。'))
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
        ['overview', '项目档案'],
        ['hub', '环节产出', hubCount],
        ['map', '项目脑图'],
        ['versions', '版本与发布', safeArray(project.releases).length],
        ['publishing', '内容作品', safeArray(project.productions).length + safeArray(project.publications).length],
        ['conversations', '对话分支', safeArray(project.conversations).length],
      ]
      async function setStage(nextStage) {
        if (nextStage === project.stage) return
        await savePatch(project.id, { stage: nextStage }, `开发阶段已设为 ${stageMeta(catalog, nextStage).label}`)
      }
      async function toggleAuto() {
        await savePatch(project.id, { autoUpdate: !project.autoUpdate }, !project.autoUpdate ? '已开启自动内容更新' : '已关闭自动内容更新；已归档数据不受影响')
      }
      const activeTab = tabs.some(([id]) => id === ui.tab) ? ui.tab : 'overview'
      return h(React.Fragment, null,
        h('div', { className: 'pw-project-head' },
          h('div', { className: 'pw-project-kicker' },
            h('span', null, project.code), h('span', null, '·'), h('span', null, labelOf(catalog, 'projectTypes', project.type, project.type)),
            h('span', null, '·'), h('span', null, `最近更新 ${formatTime(project.updatedAt, 'full')}`)),
          h('div', { className: 'pw-project-title-row' },
            h('h2', { className: 'pw-project-title' }, project.name),
            h('div', { className: 'pw-project-actions' },
              h('button', { type: 'button', className: 'pw-btn pw-btn--sm', onClick: () => uiStore.openModal({ type: 'editProject', projectId: project.id }) }, h(Icon, { name: 'edit', size: 13 }), '编辑档案'),
              !isArchived && h('button', { type: 'button', className: 'pw-btn pw-btn--sm', disabled: updateBusy, onClick: () => runReviewAction('manual', [project.id]) }, h(Icon, { name: 'spark', size: 13 }), '整理此项目'),
              isArchived
                ? h('button', { type: 'button', className: 'pw-btn pw-btn--sm', onClick: () => savePatch(project.id, { status: 'active' }, '项目已恢复为「推进中」') }, h(Icon, { name: 'restore', size: 13 }), '恢复项目')
                : h('button', { type: 'button', className: 'pw-btn pw-btn--sm pw-btn--ghost', onClick: () => uiStore.openModal({ type: 'confirmArchive', projectId: project.id }) }, h(Icon, { name: 'archive', size: 13 }), '归档'))),
          h('p', { className: 'pw-project-summary' }, project.summary || '还没有写下项目定义。用「编辑档案」补充初衷、成功标准和边界。'),
          isArchived && h('div', { className: 'pw-archive-banner', role: 'status' },
            h('span', null, h('b', null, '归档项目'), ` · 已于 ${formatTime(project.archivedAt, 'date')} 归档。对话可能在 DSH 里已经隐藏，但项目档案、版本、作品与对话快照都保存在这里。`),
            h('span', { className: 'pw-chip pw-chip--ink' }, '不计入自动整理')),
          h('div', { className: 'pw-status-callout' },
            h('div', { className: 'pw-status-rail' }, h('span', { 'aria-hidden': 'true' }), h('span', null, 'NOW')),
            h('div', { className: 'pw-status-copy' },
              h('p', null, project.statusSummary || '尚未整理近况。点击「整理此项目」读取关联对话中的新增内容，或先在「编辑档案」补充。'),
              h('small', null, project.lastReviewedAt ? `上次整理 ${formatTime(project.lastReviewedAt, 'short')} · 自动更新起点 ${formatTime(project.reviewFromAt, 'short')}` : `尚未整理 · 自动更新起点 ${formatTime(project.reviewFromAt, 'short')} · ${project.autoUpdate ? '自动内容更新已开启' : '自动内容更新已关闭'}`))),
          h('div', { className: 'pw-stage-wrap' },
            h('div', { className: 'pw-stagebar', role: 'group', 'aria-label': '开发阶段' },
              stages.map((item, index) => h('button', {
                key: item.id, type: 'button', title: item.description,
                className: `pw-stage-btn${item.id === project.stage ? ' is-active' : (activeIndex >= 0 && index < activeIndex ? ' is-done' : '')}`,
                'aria-pressed': item.id === project.stage ? 'true' : 'false',
                onClick: () => setStage(item.id),
              }, h('b', null, item.label), h('span', null, item.name)))),
            h('p', { className: 'pw-stage-desc' }, h('b', null, `${stage.label} ${stage.name} · `), stage.description || '按你的 ai-dev-flow 阶段推进。')),
          h('div', { className: 'pw-tabs', role: 'tablist', 'aria-label': '项目档案分区' },
            tabs.map(([id, label, count]) => h('button', {
              key: id, type: 'button', role: 'tab', 'aria-selected': activeTab === id ? 'true' : 'false',
              className: `pw-tab${activeTab === id ? ' is-active' : ''}`, onClick: () => uiStore.set({ tab: id }),
            }, label, count ? h('em', null, String(count)) : null))),
        h('div', { className: 'pw-content' },
          updateBusy && h('div', { className: 'pw-busy', role: 'status' }, h('span', { className: 'pw-spinner', 'aria-hidden': 'true' }), '正在读取关联对话并整理项目近况…你可以继续浏览，但暂时不要重复提交。'),
          activeTab === 'overview' && h(OverviewTab, { project, state, catalog }),
          activeTab === 'hub' && h(HubTab, { project, state }),
          activeTab === 'map' && h(MapTab, { project, state }),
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
        await savePatch(project.id, { plan: { milestones: next } }, '已移除里程碑')
      }
      async function removeChallenge(item) {
        const next = safeArray(project.challenges).filter(c => c.id !== item.id)
        await savePatch(project.id, { challenges: next }, '已移除难点记录')
      }
      const ms = safeArray(plan.milestones)
      return h(React.Fragment, null,
        h(SectionFrame, {
          no: '01', title: '开发初衷', en: 'ORIGIN / INTENT',
          actions: h(ActionLink, { onClick: () => uiStore.openModal({ type: 'editProject', projectId: project.id }) }, '编辑档案'),
        },
        intent.origin
          ? h('blockquote', { className: 'pw-quote' }, intent.origin)
          : h('p', { className: 'pw-empty-copy' }, '还没有登记开发初衷。写清楚「为什么是这件事、凭什么是这个形态」，后面的取舍才有依据。'),
        h('div', { className: 'pw-meta-grid' },
          h('div', { className: `pw-meta-block${intent.targetAudience ? '' : ' is-empty'}` },
            h('span', { className: 'pw-meta-k' }, '服务对象 / ICP'), h('p', { className: 'pw-meta-v' }, intent.targetAudience || '待补充：做给谁用 / 给谁读。')),
          h('div', { className: `pw-meta-block${intent.successCriteria ? '' : ' is-empty'}` },
            h('span', { className: 'pw-meta-k' }, '一句话成功标准'), h('p', { className: 'pw-meta-v' }, intent.successCriteria || '待补充：怎么算成？标准改了就回到 P-1。'))),
        h('div', { className: 'pw-inline-facts' },
          h('span', null, '阶段 ', h('b', null, stages.find(s => s.id === project.stage)?.label || project.stage)),
          h('span', null, '当前版本 ', h('b', null, project.currentVersion || 'v0.1.0')),
          h('span', null, '自动更新 ', h('b', null, project.autoUpdate ? 'ON' : 'OFF')),
          h('span', null, '登记 ', h('b', null, formatTime(project.createdAt, 'date'))),
          safeArray(project.tags).length > 0 && h('span', null, '标签 ', h('b', null, project.tags.join(' / '))))),
        h(SectionFrame, {
          no: '02', title: '使用场景与痛点', en: 'USE CASES / PAIN POINTS',
          actions: h(ActionLink, { onClick: () => uiStore.openModal({ type: 'editProject', projectId: project.id }) }, '编辑'),
        },
        h('div', { className: 'pw-grid-2' },
          h('div', { className: 'pw-card' },
            h('div', { className: 'pw-card-k' }, h('span', null, '使用场景 / SCENARIOS'), h('span', { className: 'pw-code' }, String(safeArray(intent.useCases).length).padStart(2, '0'))),
            safeArray(intent.useCases).length ? h('ul', { className: 'pw-list' }, intent.useCases.map((item, i) => h('li', { key: i }, item))) : h(EmptyCopy, null, '还没有登记使用场景。')),
          h('div', { className: 'pw-card pw-card--accent' },
            h('div', { className: 'pw-card-k' }, h('span', null, '解决痛点 / PAIN'), h('span', { className: 'pw-code' }, String(safeArray(intent.painPoints).length).padStart(2, '0'))),
            safeArray(intent.painPoints).length ? h('ul', { className: 'pw-list is-inverse' }, intent.painPoints.map((item, i) => h('li', { key: i }, item))) : h('p', { className: 'pw-empty-copy', style: { color: 'inherit', opacity: .8 } }, '还没有登记痛点。'))))),
        h(SectionFrame, {
          no: '03', title: '规划与设计', en: 'PLAN / DESIGN',
          actions: h(ActionLink, { onClick: () => uiStore.openModal({ type: 'editProject', projectId: project.id }) }, '编辑'),
        },
        h('div', { className: 'pw-plan-body' },
          h('div', null,
            plan.design ? h('div', { className: 'pw-prose' }, plan.design) : h(EmptyCopy, null, '还没有规划设计。把范围、架构、路径和关键取舍写在这里。'),
            h('div', { className: 'pw-grid-2 pw-mt-12' },
              h('div', { className: 'pw-card' }, h('div', { className: 'pw-card-k' }, '本阶段范围 / IN'), h('p', { className: 'pw-meta-v' }, plan.scope || '待补充')),
              h('div', { className: 'pw-card' }, h('div', { className: 'pw-card-k' }, '明确不做 / OUT'), h('p', { className: 'pw-meta-v' }, plan.outOfScope || '待补充')))),
          h('div', { className: 'pw-card' },
            h('div', { className: 'pw-card-k' }, h('span', null, '里程碑 / MILESTONES'), h(ActionLink, { onClick: () => uiStore.openModal({ type: 'milestone', projectId: project.id }) }, '＋ 添加')),
            ms.length === 0 ? h(EmptyCopy, null, '还没有里程碑。') : h('div', { className: 'pw-milestones' },
              ms.map(item => h('div', { key: item.id, className: `pw-milestone is-${item.status}` },
                h('button', { type: 'button', className: 'pw-step-toggle', title: item.status === 'done' ? '已完成（点击改回待办）' : item.status === 'doing' ? '进行中（点击标为完成）' : '待办（点击标为进行中）', onClick: () => cycleMilestone(item) }, item.status === 'done' ? '✓' : item.status === 'doing' ? '→' : '·'),
                h('div', null, h('span', { className: 'pw-milestone-title' }, item.title), (item.due || item.notes) && h('span', { className: 'pw-milestone-meta' }, [item.due, item.notes].filter(Boolean).join(' · '))),
                h('span', { className: 'pw-row-actions' },
                  h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon pw-btn--sm', title: '编辑里程碑', onClick: () => uiStore.openModal({ type: 'milestone', projectId: project.id, milestoneId: item.id }) }, h(Icon, { name: 'edit', size: 13 })),
                  h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon pw-btn--sm', title: '删除里程碑', onClick: () => removeMilestone(item) }, h(Icon, { name: 'close', size: 13 })))))))),
        h(SectionFrame, {
          no: '04', title: '难点与风险', en: 'CHALLENGES / RISKS',
          actions: h(ActionLink, { onClick: () => uiStore.openModal({ type: 'challenge', projectId: project.id }) }, '＋ 添加'),
        },
        safeArray(project.challenges).length === 0 ? h(EmptyCopy, null, '还没有难点记录。整理近况时，明确出现的卡点、风险与限制会补充到这里。')
          : safeArray(project.challenges).map(item => h('div', { key: item.id, className: `pw-issue${item.status === 'resolved' ? ' is-resolved' : ''}` },
            h('div', null,
              h('div', { className: 'pw-issue-title' }, h('span', null, item.title),
                h(Chip, { tone: SEVERITY_TONE[item.severity] || 'muted' }, `${labelOf(catalog, 'challengeSeverities', item.severity, '中')}风险`),
                h(Chip, null, labelOf(catalog, 'challengeStatuses', item.status, '待解决'))),
              item.detail && h('p', { className: 'pw-issue-detail' }, item.detail)),
            h('span', { className: 'pw-row-actions' },
              h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: '编辑难点', onClick: () => uiStore.openModal({ type: 'challenge', projectId: project.id, challengeId: item.id }) }, h(Icon, { name: 'edit', size: 14 })),
              h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: '移除难点', onClick: () => removeChallenge(item) }, h(Icon, { name: 'close', size: 14 })))))),
        h(SectionFrame, { no: '05', title: '下一步', en: 'NEXT ACTIONS' },
          h('div', { className: 'pw-next-head' },
            h('input', { className: 'pw-input', value: newAction, placeholder: '写下一个明确的下一步，回车添加…', 'aria-label': '新的下一步', onChange: e => setNewAction(e.target.value), onKeyDown: e => { if (e.key === 'Enter') { e.preventDefault(); addAction() } } }),
            h('button', { type: 'button', className: 'pw-btn', disabled: !newAction.trim() || addingAction, onClick: addAction }, '＋ 添加')),
          safeArray(project.nextActions).length === 0 ? h(EmptyCopy, null, '还没有下一步。确认后的收工整理会把对话里明确的待办补充到这里。')
            : safeArray(project.nextActions).map(item => h('div', { key: item.id, className: 'pw-next-row' },
              h('input', { type: 'checkbox', className: 'pw-check', checked: Boolean(item.done), 'aria-label': `标记${item.title}`, onChange: () => toggleAction(item) }),
              h('span', { className: item.done ? 'is-done' : '' }, item.title, item.due && h('span', { className: 'pw-code pw-muted' }, `  ·  ${item.due}`)),
              h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon pw-btn--sm', title: '移除下一步', onClick: () => removeAction(item) }, h(Icon, { name: 'close', size: 13 }))))),
        h(SectionFrame, { no: '06', title: '近况记录', en: 'PROJECT JOURNAL' },
          safeArray(project.journal).length === 0 ? h(EmptyCopy, null, '还没有近况记录。登记、手动整理、收工整理和内容作品归档都会留下时间线。')
            : h('div', { className: 'pw-journal' }, safeArray(project.journal).slice(0, 8).map(item => h('div', { key: item.id, className: 'pw-journal-item' },
              h('div', { className: 'pw-journal-meta' }, h('div', null, formatTime(item.at, 'full')), h('div', null, JOURNAL_SOURCE[item.source] || item.source || '记录')),
              h('div', null,
                h('div', { className: 'pw-journal-summary' }, item.summary || '更新了项目档案。'),
                safeArray(item.details).length > 0 && h('ul', { className: 'pw-list is-plain pw-journal-details' }, item.details.map((d, i) => h('li', { key: i }, d)))))))))
    }

    function VersionsTab({ project, state, catalog }) {
      const releases = [...safeArray(project.releases)].sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
      async function removeRelease(release) {
        const next = safeArray(project.releases).filter(item => item.id !== release.id)
        await savePatch(project.id, { releases: next }, `已移除版本 ${release.version}`)
      }
      return h(React.Fragment, null,
        h('div', { className: 'pw-version-hero' },
          h('div', null,
            h('p', { className: 'pw-kicker' }, 'CURRENT RELEASE / 当前版本'),
            h('strong', null, project.currentVersion || 'v0.1.0'),
            h('p', null, `${stageMeta(catalog, project.stage).label} ${stageMeta(catalog, project.stage).name} · ${publishMeta(catalog, project.publishingStage).label} · 更新于 ${formatTime(project.updatedAt, 'full')}`)),
          h('div', { className: 'pw-actions-col' },
            h(Chip, { tone: 'accent' }, `${safeArray(project.releases).length} 个版本`),
            h('button', { type: 'button', className: 'pw-btn', onClick: () => uiStore.openModal({ type: 'release', projectId: project.id }) }, h(Icon, { name: 'plus', size: 14 }), '登记版本'))),
        h('div', { className: 'pw-subhead' },
          h('div', null, h('h3', null, '版本线 / RELEASE LEDGER'), h('p', null, '每次可交付的变化都留一个版本号，并同时记录开发阶段、内容发布阶段与链接。自动整理检测到的新版本会先以「开发中」登记，等你确认或更新。')),
        releases.length === 0
          ? h('div', { className: 'pw-card' }, h(EmptyCopy, null, '还没有版本记录。点击「登记版本」写下第一个可追踪的版本；或者先运行一次「整理近况」。'), h('button', { type: 'button', className: 'pw-btn pw-btn--primary pw-mt-8', onClick: () => uiStore.openModal({ type: 'release', projectId: project.id }) }, '登记第一个版本'))
          : h('div', { className: 'pw-table-like' }, releases.map(release => {
            const tone = RELEASE_TONE[release.status] || 'muted'
            const isCurrent = release.version === project.currentVersion
            return h('div', { key: release.id, className: 'pw-row-card' },
              h('div', null,
                h('div', { className: 'pw-row-title' },
                  h(Chip, { tone: isCurrent ? 'accent' : 'ink' }, release.version),
                  h('span', null, release.name || `${release.version} 版本`),
                  h(Chip, { tone }, labelOf(catalog, 'releaseStatuses', release.status, release.status)),
                  isCurrent && h(Chip, { tone: 'muted' }, 'CURRENT'),
                  release.origin === 'auto-review' && h(Chip, { tone: 'muted' }, '自动检测')),
                h('p', { className: 'pw-row-sub' }, release.notes || '暂无版本说明。'),
                h('p', { className: 'pw-row-note' }, `开发阶段 ${stageMeta(catalog, release.devStage).label}${release.devStage === 'p1' && !release.devStage ? '' : ''} · 内容阶段 ${publishMeta(catalog, release.publishStage).label} · 日期 ${release.date || '未填'}`),
                release.link && h('p', { className: 'pw-row-note' }, h('a', { href: release.link, target: '_blank', rel: 'noreferrer', style: { color: 'var(--pw-accent)' } }, release.link))),
              h('span', { className: 'pw-row-actions' },
                h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: `编辑 ${release.version}`, onClick: () => uiStore.openModal({ type: 'release', projectId: project.id, releaseId: release.id }) }, h(Icon, { name: 'edit', size: 14 })),
                h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: `移除 ${release.version}`, onClick: () => removeRelease(release) }, h(Icon, { name: 'close', size: 14 }))))
          })),
        h('div', { className: 'pw-divider-space' }),
        h('div', { className: 'pw-subhead' },
          h('div', null, h('h3', null, '档案变更记录 / AUDIT TRAIL'), h('p', null, '阶段调整、手动编辑、收工整理与撤销操作都会记录在此。最多保留最近 240 条。'))),
        safeArray(project.history).length === 0 ? h(EmptyCopy, null, '暂无变更记录。') : h('div', { className: 'pw-table-like' }, safeArray(project.history).slice(0, 30).map(item => h('div', {
          key: item.id, className: 'pw-row-card', style: { gridTemplateColumns: '116px minmax(0,1fr)' },
        },
        h('span', { className: 'pw-journal-meta' }, formatTime(item.at, 'short')),
        h('div', null,
          h('div', { className: 'pw-row-title', style: { fontSize: '12px', fontWeight: 500 } }, h(Chip, null, item.kind || 'edit'), h('span', null, item.summary || '更新项目档案')))))))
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
        await savePatch(project.id, { publishingStage: id }, `内容发布阶段：${publishMeta(catalog, id).label}`)
      }
      async function discover() {
        if (discovering) return
        setDiscovering(true)
        try {
          const data = await post(`/projects/${project.id}/discover`, {})
          const parts = []
          if (data.added) parts.push(`新增 ${data.added} 个作品`)
          if (data.updated) parts.push(`更新 ${data.updated} 个作品版本`)
          uiStore.notify(parts.length ? `已从 DSH 对话中归档：${parts.join('，')}` : '没有发现新的 DSH 内容作品', 'success')
          store.refresh()
        } catch (error) { uiStore.notify(String(error?.message || error), 'error') }
        setDiscovering(false)
      }
      async function removeProduction(item) {
        const next = productions.filter(p => p.id !== item.id)
        const pubs = publications.map(p => p.productionId === item.id ? { ...p, productionId: '' } : p)
        await savePatch(project.id, { productions: next, publications: pubs }, `已移除作品「${item.title}」`)
      }
      async function removePublication(item) {
        const next = publications.filter(p => p.id !== item.id)
        await savePatch(project.id, { publications: next }, '已移除发布记录')
      }
      const groups = safeArray(catalog.platformGroups)
      return h(React.Fragment, null,
        h('div', { className: 'pw-subhead', style: { marginTop: 0 } },
          h('div', null,
            h('h3', null, '内容发布路线 / DISTRIBUTION'),
            h('p', null, '从文本整理、GitHub 更新到 Grok Bot 工作流与平台发布。点击阶段即可更新整体进度；每个作品还有自己的版本与阶段。'))),
        h('div', { className: 'pw-stepper', role: 'group', 'aria-label': '内容发布阶段' },
          stages.map((item, index) => h('button', {
            key: item.id, type: 'button', title: item.description,
            className: `pw-step${item.id === project.publishingStage ? ' is-active' : (currentIndex >= 0 && index < currentIndex ? ' is-done' : '')}`,
            onClick: () => setPublishingStage(item.id),
          }, h('b', null, String(index).padStart(2, '0')), h('span', null, item.label), item.id === project.publishingStage && h('em', null, 'NOW')))),
        h('p', { className: 'pw-step-desc' }, publishMeta(catalog, project.publishingStage).description || ''),
        h('div', { className: 'pw-subhead' },
          h('div', null,
            h('h3', null, '内容作品 / PRODUCTIONS'),
            h('p', null, '归纳在 DSH 对话里产出的博文、视频、动画、幻灯片与卡片，并按版本记录。Grok Bot 或其他工具的作品可手动登记，工作台不猜测外部结果。')),
          h('div', { className: 'pw-toolbar-group' },
            h('button', { type: 'button', className: 'pw-btn', disabled: discovering, onClick: discover }, h(Icon, { name: 'scan', size: 14 }), discovering ? '正在扫描产物…' : '扫描 DSH 对话产物'),
            h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: () => uiStore.openModal({ type: 'production', projectId: project.id }) }, h(Icon, { name: 'plus', size: 14 }), '登记作品'))),
        productions.length === 0
          ? h('div', { className: 'pw-card' }, h(EmptyCopy, null, '还没有内容作品。若这个项目在 DSH 对话里生成过博文或动画，点击「扫描 DSH 对话产物」；也可以手动登记来自 Grok Bot 或其他工具的作品。'))
          : productions.map(item => h('div', { key: item.id, className: 'pw-production' },
            h('div', { className: 'pw-production-main' },
              h('div', { className: 'pw-production-k' },
                h(Chip, { tone: 'accent' }, PRODUCTION_TYPE_LABEL[item.type] || item.type),
                h(Chip, { tone: 'ink' }, item.version),
                h(Chip, null, publishMeta(catalog, item.stage).label),
                h(Chip, { tone: 'muted' }, WORKFLOW_LABEL[item.workflow] || item.workflow),
                item.origin === 'auto' && h(Chip, { tone: 'muted' }, '对话自动归档')),
              h('h4', null, item.title),
              item.notes && h('p', { className: 'pw-production-notes' }, item.notes),
              h('div', { className: 'pw-production-foot' },
                item.sourceSessionTitle && h('span', null, `来源：${item.sourceSessionTitle}`),
                item.artifactPath && h('span', { className: 'pw-code', title: item.artifactPath }, `产物：${clip(item.artifactPath, 64)}`)),
              safeArray(item.versions).length > 0 && h('div', { className: 'pw-version-mini', title: '版本历史' },
                safeArray(item.versions).map(v => h('span', { key: v.id, title: `${formatTime(v.at, 'full')} · ${publishMeta(catalog, v.stage).label}\n${v.notes || ''}` }, `${v.version} · ${formatTime(v.at, 'date')}`))),
              h('div', { className: 'pw-toolbar-group pw-mt-8' },
                item.sourceSessionId && h('button', { type: 'button', className: 'pw-btn pw-btn--sm', onClick: () => canOpenSession(ctx, item.sourceSessionId) }, h(Icon, { name: 'external', size: 12 }), '打开来源对话'),
                h('button', { type: 'button', className: 'pw-btn pw-btn--sm', onClick: () => uiStore.openModal({ type: 'production', projectId: project.id, productionId: item.id }) }, h(Icon, { name: 'edit', size: 12 }), '编辑 / 新版本'))),
            h('span', { className: 'pw-row-actions' },
              h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: '移除作品', onClick: () => removeProduction(item) }, h(Icon, { name: 'close', size: 14 }))))),
        h('div', { className: 'pw-subhead' },
          h('div', null,
            h('h3', null, '已发布到什么平台 / PUBLICATIONS'),
            h('p', null, '每条记录保存平台、发布名称、内容形态、状态、链接与对应作品。平台分层参考你提供的《发布平台.docx》。')),
          h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: () => uiStore.openModal({ type: 'publication', projectId: project.id }) }, h(Icon, { name: 'plus', size: 14 }), '登记发布')),
        publications.length === 0
          ? h('div', { className: 'pw-card' }, h(EmptyCopy, null, '还没有平台发布记录。发布后把平台、发布的名称和链接记在这里，之后的版本迭代就能追溯到渠道表现。'))
          : h('div', { className: 'pw-table-like' }, publications.map(item => {
            const linked = productions.find(p => p.id === item.productionId)
            return h('div', { key: item.id, className: 'pw-row-card' },
              h('div', null,
                h('div', { className: 'pw-row-title' },
                  h(Chip, { tone: 'ink' }, platformName(catalog, item.platform)),
                  h('span', null, item.title || '未命名发布'),
                  h(Chip, { tone: PUB_TONE[item.status] || 'muted' }, labelOf(catalog, 'publicationStatuses', item.status, item.status)),
                  h(Chip, { tone: 'muted' }, labelOf(catalog, 'contentTypes', item.contentType, item.contentType))),
                h('p', { className: 'pw-row-note' }, [item.account ? `账号 ${item.account}` : '', item.publishedAt ? `日期 ${item.publishedAt}` : '', linked ? `作品 ${linked.title}` : ''].filter(Boolean).join(' · ') || '尚未填写账号、日期或关联作品'),
                item.notes && h('p', { className: 'pw-row-sub' }, item.notes),
                item.url && h('p', { className: 'pw-row-note' }, h('a', { href: item.url, target: '_blank', rel: 'noreferrer', style: { color: 'var(--pw-accent)' } }, item.url))),
              h('span', { className: 'pw-row-actions' },
                h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: '编辑发布记录', onClick: () => uiStore.openModal({ type: 'publication', projectId: project.id, publicationId: item.id }) }, h(Icon, { name: 'edit', size: 14 })),
                h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: '移除发布记录', onClick: () => removePublication(item) }, h(Icon, { name: 'close', size: 14 }))))
          })),
        h('details', { className: 'pw-details' },
          h('summary', null, '发布平台分层与优先级（来自你的发布平台设置）'),
          h('div', { className: 'pw-details-body' }, groups.map(group => h('div', { key: group.id, className: 'pw-platform-group' },
            h('h5', null, h('b', null, group.label), ' · ', group.note),
            h('div', { className: 'pw-platform-list' }, safeArray(catalog.platforms).filter(platform => platform.group === group.id).map(platform => h('span', { key: platform.id, className: 'pw-platform-pill', title: platform.role }, platform.name, h('em', null, platform.priority)))))))))
      
    }

    function ConversationsTab({ project, state, catalog, ctx }) {
      const linked = safeArray(project.conversations)
      const assets = safeArray(project.assets)
      const updateBusy = uiStore.state.reviewBusy || state.review.running
      function sessionMeta(sessionId) { return safeArray(state.sessions).find(item => item.id === sessionId) }
      async function setMain(conv) {
        const next = linked.map(item => ({ ...item, role: item.sessionId === conv.sessionId ? 'main' : 'branch' }))
        await savePatch(project.id, { conversations: next }, `已将「${clip(conv.title, 28)}」设为主对话`)
      }
      async function removeConv(conv) {
        const next = linked.filter(item => item.sessionId !== conv.sessionId)
        await savePatch(project.id, { conversations: next }, '已解除该对话的关联；原对话不受影响')
      }
      async function removeAsset(asset) {
        const next = assets.filter(item => item.id !== asset.id)
        await savePatch(project.id, { assets: next }, '已移除素材链接')
      }
      return h(React.Fragment, null,
        h('div', { className: 'pw-subhead', style: { marginTop: 0 } },
          h('div', null,
            h('h3', null, '关联对话与分支 / SOURCES'),
            h('p', null, '一个项目可以拆成多个对话分支。主对话用于识别项目主线，其他分支负责计划、模型选型、数据、测试等专题；归档对话也会保留快照与关联。')),
          h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: () => uiStore.openModal({ type: 'addSessions', projectId: project.id }) }, h(Icon, { name: 'plus', size: 14 }), '关联对话')),
        linked.length === 0
          ? h('div', { className: 'pw-card' }, h(EmptyCopy, null, '还没有关联对话。点击「关联对话」从已自检的 DSH 对话中选择主对话和多个分支。'))
          : linked.map(conv => {
            const meta = sessionMeta(conv.sessionId)
            const isArchived = Boolean(conv.archived || meta?.archived)
            const title = meta?.title || conv.title || '未命名对话'
            return h('div', { key: conv.sessionId, className: 'pw-session-row' },
              h('div', null,
                h('div', { className: 'pw-session-title' },
                  h(Chip, { tone: conv.role === 'main' ? 'accent' : 'muted' }, conv.role === 'main' ? '主对话' : '分支'),
                  h('span', null, title),
                  isArchived && h(Chip, { tone: 'ink', title: 'DSH 侧栏可能已隐藏该对话，工作台保留档案' }, '已归档 · 工作台留档')),
                h('div', { className: 'pw-session-meta' },
                  `${conv.sessionId}`,
                  meta && typeof meta.messageCount === 'number' ? ` · ${meta.messageCount} 条消息` : '',
                  meta?.workspaceTitle ? ` · ${meta.workspaceTitle}` : '',
                  conv.addedAt ? ` · 关联于 ${formatTime(conv.addedAt, 'short')}` : '')),
              h('span', { className: 'pw-row-actions' },
                h('button', { type: 'button', className: 'pw-btn pw-btn--sm', onClick: () => canOpenSession(ctx, conv.sessionId), title: '在 DSH 中打开该对话' }, h(Icon, { name: 'external', size: 12 }), '打开'),
                conv.role !== 'main' && h('button', { type: 'button', className: 'pw-btn pw-btn--sm pw-btn--ghost', onClick: () => setMain(conv) }, '设为主对话'),
                h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon pw-btn--sm', title: '解除关联', onClick: () => removeConv(conv) }, h(Icon, { name: 'close', size: 13 }))))
          }),
        h('div', { className: 'pw-card pw-mt-12' },
          h('div', { className: 'pw-card-k' }, h('span', null, '近况自动整理 / REVIEW'), h(Chip, { tone: project.autoUpdate ? 'accent' : 'muted' }, project.autoUpdate ? '自动更新 ON' : '自动更新 OFF')),
          h('div', { className: 'pw-toolbar', style: { padding: '0 0 9px' } },
            h('span', { className: 'pw-muted', style: { fontSize: '12px' } }, project.autoUpdate ? '每天收工提醒确认后会整理启用自动更新的推进中项目。' : '已关闭自动更新；仍可随时手动整理这个项目。'),
            h('div', { className: 'pw-toolbar-group' },
              h(Switch, { checked: Boolean(project.autoUpdate), label: project.autoUpdate ? '保持开启' : '开启自动更新', onChange: async checked => { await savePatch(project.id, { autoUpdate: checked }, checked ? '已开启自动内容更新' : '已关闭自动内容更新') } }),
              !isArchivedNow(project) && h('button', { type: 'button', className: 'pw-btn pw-btn--sm', disabled: updateBusy, onClick: () => runReviewAction('manual', [project.id]) }, h(Icon, { name: 'spark', size: 13 }), '立即整理此项目'))),
          h('div', { className: 'pw-inline-facts', style: { marginTop: 2 } },
            h('span', null, '上次整理 ', h('b', null, project.lastReviewedAt ? formatTime(project.lastReviewedAt, 'full') : '从未')),
            h('span', null, '只读取此时间后的新增对话 ', h('b', null, formatTime(project.reviewFromAt, 'full'))),
            h('span', null, '自动更新开关 ', h('b', null, project.autoUpdate ? 'ON' : 'OFF')))),
        h('div', { className: 'pw-subhead' },
          h('div', null, h('h3', null, '链接与素材 / ASSETS'), h('p', null, '记录仓库、设计稿、发布页、演示视频等外部入口；不抓取外部平台数据。')),
          h('button', { type: 'button', className: 'pw-btn', disabled: isArchivedNow(project), onClick: () => uiStore.openModal({ type: 'asset', projectId: project.id }) }, h(Icon, { name: 'plus', size: 14 }), '添加链接 / 素材')),
        assets.length === 0 ? h(EmptyCopy, null, '还没有外部链接。把仓库、设计稿或已发布链接放在这里，项目就有一个统一的入口。')
          : h('div', { className: 'pw-table-like' }, assets.map(asset => h('div', { key: asset.id, className: 'pw-row-card' },
            h('div', null,
              h('div', { className: 'pw-row-title' }, h(Chip, null, asset.kind === 'link' ? '链接' : asset.kind === 'file' ? '文件' : '备注'), h('span', null, asset.label)),
              (asset.url || asset.path) && h('p', { className: 'pw-row-note pw-code' }, asset.url ? h('a', { href: asset.url, target: '_blank', rel: 'noreferrer', style: { color: 'var(--pw-accent)' } }, asset.url) : asset.path),
              asset.notes && h('p', { className: 'pw-row-sub' }, asset.notes)),
            h('span', { className: 'pw-row-actions' },
              h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: '编辑素材', onClick: () => uiStore.openModal({ type: 'asset', projectId: project.id, assetId: asset.id }) }, h(Icon, { name: 'edit', size: 14 })),
              h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--icon', title: '移除素材', onClick: () => removeAsset(asset) }, h(Icon, { name: 'close', size: 14 })))))))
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
        if (!form.name.trim()) { setError('请填写项目名称'); return }
        setBusy(true); setError('')
        try {
          const data = await post('/projects', { ...form, name: form.name.trim() })
          uiStore.set({ modal: null, selectedId: data.project.id, tab: 'overview', filter: 'all' })
          store.refresh()
          uiStore.notify('项目档案已创建', 'success')
        } catch (err) { setError(String(err?.message || err)); setBusy(false) }
      }
      return h(ModalFrame, {
        title: '新建项目档案', kicker: 'NEW PROJECT / 建立索引', onClose: () => uiStore.closeModal(),
        size: 'compact',
        footer: h(React.Fragment, null,
          error && h('span', { className: 'pw-foot-left', style: { color: 'var(--pw-danger)' }, role: 'alert' }, error),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, '取消'),
          h('button', { type: 'submit', form: 'pw-new-project-form', className: 'pw-btn pw-btn--primary', disabled: busy }, busy ? '创建中…' : '创建项目')),
      },
      h('form', { id: 'pw-new-project-form', onSubmit: submit },
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: '项目名称', full: true }, h('input', { className: 'pw-input', value: form.name, autoFocus: true, placeholder: '例如：项目管理工作台', onChange: e => set('name', e.target.value) })),
          h(Field, { label: '项目类型' }, h('select', { className: 'pw-select', value: form.type, onChange: e => set('type', e.target.value) }, safeArray(catalog.projectTypes).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: '开发阶段' }, h('select', { className: 'pw-select', value: form.stage, onChange: e => set('stage', e.target.value) }, safeArray(catalog.devStages).map(item => h('option', { key: item.id, value: item.id }, `${item.label} · ${item.name}`)))),
          h(Field, { label: '一句话说明', full: true }, h('textarea', { className: 'pw-textarea', style: { minHeight: 78 }, value: form.summary, placeholder: '它是什么、为谁解决什么问题？', onChange: e => set('summary', e.target.value) })),
          h(Field, { label: '自动内容更新', full: true, hint: '开启后，你确认收工整理时，会读取关联对话中新增的内容并更新近况；可随时关闭。' },
            h(Switch, { checked: form.autoUpdate, label: form.autoUpdate ? '已开启' : '已关闭', onChange: value => set('autoUpdate', value) })))))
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
        if (!form.name.trim()) { setError('项目名称不能为空'); return }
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
          uiStore.notify('项目档案已更新', 'success')
        } catch (err) { setError(String(err?.message || err)); setBusy(false) }
      }
      return h(ModalFrame, {
        title: '编辑项目档案', kicker: `EDIT / ${project.code}`, description: '这些是判断层的项目信息，由你维护。收工整理只会更新近况、下一步、难点与自动检测的作品，不会偷改你的初衷和规划。',
        size: 'wide', onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          error && h('span', { className: 'pw-foot-left', style: { color: 'var(--pw-danger)' }, role: 'alert' }, error),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, '取消'),
          h('button', { type: 'submit', form: 'pw-edit-project-form', className: 'pw-btn pw-btn--primary', disabled: busy }, busy ? '保存中…' : '保存档案')),
      },
      h('form', { id: 'pw-edit-project-form', onSubmit: submit },
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: '项目名称', full: true }, h('input', { className: 'pw-input', value: form.name, onChange: e => set('name', e.target.value) })),
          h(Field, { label: '类型' }, h('select', { className: 'pw-select', value: form.type, onChange: e => set('type', e.target.value) }, safeArray(catalog.projectTypes).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: '项目状态' }, h('select', { className: 'pw-select', value: form.status, onChange: e => set('status', e.target.value) }, safeArray(catalog.projectStatuses).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: '开发阶段' }, h('select', { className: 'pw-select', value: form.stage, onChange: e => set('stage', e.target.value) }, safeArray(catalog.devStages).map(item => h('option', { key: item.id, value: item.id }, `${item.label} · ${item.name}`)))),
          h(Field, { label: '当前版本' }, h('input', { className: 'pw-input', value: form.currentVersion, placeholder: 'v0.1.0', onChange: e => set('currentVersion', e.target.value) })),
          h(Field, { label: '内容发布阶段' }, h('select', { className: 'pw-select', value: form.publishingStage, onChange: e => set('publishingStage', e.target.value) }, safeArray(catalog.publishingStages).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: '标签', hint: '用逗号分隔，便于筛选。' }, h('input', { className: 'pw-input', value: form.tags, placeholder: 'DSH, 插件, 可发布', onChange: e => set('tags', e.target.value) })),
          h(Field, { label: '自动内容更新', full: true }, h(Switch, { checked: form.autoUpdate, label: form.autoUpdate ? '已开启' : '已关闭', onChange: value => set('autoUpdate', value) })),
          h(Field, { label: '项目定义（一句话是什么）', full: true }, h('textarea', { className: 'pw-textarea', value: form.summary, onChange: e => set('summary', e.target.value) })),
          h(Field, { label: '当前近况', full: true }, h('textarea', { className: 'pw-textarea', value: form.statusSummary, onChange: e => set('statusSummary', e.target.value) }))),
        h('div', { className: 'pw-form-section' }, '01 · 开发初衷 / INTENT'),
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: '开发初衷 / 产品哲学', full: true }, h('textarea', { className: 'pw-textarea', style: { minHeight: 110 }, value: form.origin, placeholder: '该不该做？为什么是这件事、为什么是这种形态？', onChange: e => set('origin', e.target.value) })),
          h(Field, { label: '目标用户 / 读者' }, h('textarea', { className: 'pw-textarea', value: form.targetAudience, onChange: e => set('targetAudience', e.target.value) })),
          h(Field, { label: '一句话成功标准' }, h('textarea', { className: 'pw-textarea', value: form.successCriteria, onChange: e => set('successCriteria', e.target.value) })),
          h(Field, { label: '使用场景', hint: '每行一个场景。' }, h('textarea', { className: 'pw-textarea', value: form.useCases, onChange: e => set('useCases', e.target.value) })),
          h(Field, { label: '解决的痛点', hint: '每行一个痛点。' }, h('textarea', { className: 'pw-textarea', value: form.painPoints, onChange: e => set('painPoints', e.target.value) }))),
        h('div', { className: 'pw-form-section' }, '02 · 规划与设计 / PLAN'),
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: '规划设计', full: true }, h('textarea', { className: 'pw-textarea', style: { minHeight: 110 }, value: form.design, placeholder: '产品形态、架构、实现路径、关键取舍…', onChange: e => set('design', e.target.value) })),
          h(Field, { label: '本阶段范围 / IN' }, h('textarea', { className: 'pw-textarea', value: form.scope, onChange: e => set('scope', e.target.value) })),
          h(Field, { label: '明确不做 / OUT' }, h('textarea', { className: 'pw-textarea', value: form.outOfScope, onChange: e => set('outOfScope', e.target.value) })))))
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
            autoScanOnStart: form.autoScanOnStart, promptCandidates: form.promptCandidates, timezone: settings.timezone,
          })
          setBusy(false); uiStore.closeModal(); store.refresh(); uiStore.notify('提醒与自检设置已保存', 'success')
        } catch (error) { setBusy(false); uiStore.notify(String(error?.message || error), 'error') }
      }
      async function preview() {
        try {
          await post('/settings', {
            enabled: form.enabled, reviewEnabled: true, reviewTime: form.reviewTime,
            intervalDays: Math.max(1, Math.min(30, Number(form.intervalDays) || 1)),
            autoScanOnStart: form.autoScanOnStart, promptCandidates: form.promptCandidates, timezone: settings.timezone,
          })
          await scheduleAction('preview')
          uiStore.closeModal()
        } catch (error) { uiStore.notify(String(error?.message || error), 'error') }
      }
      return h(ModalFrame, {
        title: '收工整理设置', kicker: 'REVIEW CADENCE / 提醒与周期', size: 'compact', onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: preview, title: '保存设置并立即弹出整理确认框，便于测试' }, '预览收工提醒'),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, '取消'),
          h('button', { type: 'button', className: 'pw-btn pw-btn--primary', disabled: busy, onClick: save }, busy ? '保存中…' : '保存设置')),
      },
      h('div', { className: 'pw-grid-2' },
        h(Field, { label: '每天触发时间', hint: `时区：${settings.timezone}。到点后会先弹窗询问，不会未经确认直接整理。` },
          h('input', { type: 'time', className: 'pw-input', value: form.reviewTime || '21:30', onChange: e => set('reviewTime', e.target.value) })),
        h(Field, { label: '整理周期（天）', hint: '可选 1、3、7 天，或 1–30 的自定义天数。' },
          h('div', { className: 'pw-quick-cadence' },
            [1, 3, 7].map(days => h('button', { key: days, type: 'button', className: `pw-pill${Number(form.intervalDays) === days ? ' is-active' : ''}`, onClick: () => set('intervalDays', days) }, `每 ${days} 日`)),
            h('input', { type: 'number', min: 1, max: 30, className: 'pw-input', value: form.intervalDays, 'aria-label': '自定义整理周期天数', onChange: e => set('intervalDays', e.target.value) }), h('span', { className: 'pw-muted', style: { fontSize: '11px' } }, '天')))),
      h('div', { className: 'pw-review-option' },
        h('div', null, h('b', null, '启用收工整理提醒'), h('div', { className: 'pw-muted', style: { fontSize: '11px' } }, '到点弹出对话框，由你决定现在整理、稍后提醒或跳过。')),
        h(Switch, { checked: Boolean(form.reviewEnabled), label: form.reviewEnabled ? 'ON' : 'OFF', onChange: value => set('reviewEnabled', value) })),
      h('div', { className: 'pw-review-option' },
        h('div', null, h('b', null, '启动时自检对话'), h('div', { className: 'pw-muted', style: { fontSize: '11px' } }, '登录 DSH 后静默扫描变化的对话；新候选出现时再弹窗。')),
        h(Switch, { checked: Boolean(form.autoScanOnStart), label: form.autoScanOnStart ? 'ON' : 'OFF', onChange: value => set('autoScanOnStart', value) })),
      h('div', { className: 'pw-review-option' },
        h('div', null, h('b', null, '新候选自动弹窗'), h('div', { className: 'pw-muted', style: { fontSize: '11px' } }, '关闭后候选仍会显示在侧栏「待确认候选」，由你手动打开。')),
        h(Switch, { checked: Boolean(form.promptCandidates), label: form.promptCandidates ? 'ON' : 'OFF', onChange: value => set('promptCandidates', value) })),
      h('p', { className: 'pw-footnote' }, '默认每 1 日在 21:30 询问一次。若到点时 DSH 没打开，下次打开会补问；稍后提醒固定延后 1 小时。跳过本轮会按周期排下一次。'))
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
        if (!version) { setError('版本号格式应为 v0.1.0 / v1.2 / v2.0.0-beta.1'); return }
        const item = { ...(existing || { id: localId('rel'), createdAt: Date.now() }), ...form, version, name: form.name.trim() || `${version} 版本` }
        const releases = existing ? safeArray(project.releases).map(r => r.id === existing.id ? item : r) : [...safeArray(project.releases), item]
        const body = { releases }
        if (setCurrent || form.status === 'released') body.currentVersion = version
        const ok = await savePatch(project.id, body, existing ? `版本 ${version} 已更新` : `版本 ${version} 已登记`)
        if (ok) uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: existing ? `编辑版本 ${existing.version}` : '登记一个项目版本', kicker: 'RELEASE / 版本线', size: 'compact', onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          error && h('span', { className: 'pw-foot-left', style: { color: 'var(--pw-danger)' }, role: 'alert' }, error),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, '取消'),
          h('button', { type: 'submit', form: 'pw-release-form', className: 'pw-btn pw-btn--primary' }, '保存版本')),
      },
      h('form', { id: 'pw-release-form', onSubmit: submit },
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: '版本号' }, h('input', { className: 'pw-input', value: form.version, placeholder: 'v0.2.0', onChange: e => set('version', e.target.value) })),
          h(Field, { label: '版本名称' }, h('input', { className: 'pw-input', value: form.name, placeholder: '例如：首个可用版本', onChange: e => set('name', e.target.value) })),
          h(Field, { label: '版本状态' }, h('select', { className: 'pw-select', value: form.status, onChange: e => set('status', e.target.value) }, safeArray(catalog.releaseStatuses).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: '日期' }, h('input', { type: 'date', className: 'pw-input', value: form.date, onChange: e => set('date', e.target.value) })),
          h(Field, { label: '开发阶段快照' }, h('select', { className: 'pw-select', value: form.devStage, onChange: e => set('devStage', e.target.value) }, safeArray(catalog.devStages).map(item => h('option', { key: item.id, value: item.id }, `${item.label} · ${item.name}`)))),
          h(Field, { label: '内容发布阶段快照' }, h('select', { className: 'pw-select', value: form.publishStage, onChange: e => set('publishStage', e.target.value) }, safeArray(catalog.publishingStages).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: '版本链接', full: true }, h('input', { className: 'pw-input', value: form.link, placeholder: 'GitHub Release / Demo / 发布页 URL', onChange: e => set('link', e.target.value) })),
          h(Field, { label: '变更与验收说明', full: true }, h('textarea', { className: 'pw-textarea', value: form.notes, placeholder: '这个版本交付了什么、通过了哪些验证、还遗留什么？', onChange: e => set('notes', e.target.value) })),
          h(Field, { label: '当前版本', full: true }, h(Switch, { checked: setCurrent, label: setCurrent ? '保存后设为当前版本' : '只记录历史版本', onChange: setSetCurrent })))))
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
        if (!form.title.trim()) { uiStore.notify('请填写发布的名称', 'error'); return }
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
        const ok = await savePatch(project.id, body, existing ? '发布记录已更新' : '已登记发布记录')
        if (ok) uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: existing ? '编辑发布记录' : '登记平台发布', kicker: 'DISTRIBUTION / 已发布到哪', size: 'compact', onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, '取消'),
          h('button', { type: 'submit', form: 'pw-publication-form', className: 'pw-btn pw-btn--primary' }, '保存发布记录')),
      },
      h('form', { id: 'pw-publication-form', onSubmit: submit },
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: '发布平台' }, h('select', { className: 'pw-select', value: form.platform, onChange: e => set('platform', e.target.value) },
            safeArray(catalog.platformGroups).map(group => h('optgroup', { key: group.id, label: group.label }, safeArray(catalog.platforms).filter(p => p.group === group.id).map(p => h('option', { key: p.id, value: p.id }, `${p.name} · ${p.priority}`)))),
            h('option', { value: 'other' }, '其他 / 自定义渠道'))),
          form.platform === 'other' && h(Field, { label: '自定义平台名称' }, h('input', { className: 'pw-input', value: form.customPlatform, placeholder: '例如：LinkedIn', onChange: e => set('customPlatform', e.target.value) })),
          h(Field, { label: '发布的名称 / 标题', full: form.platform === 'other' }, h('input', { className: 'pw-input', value: form.title, autoFocus: true, placeholder: '该平台实际使用的名称', onChange: e => set('title', e.target.value) })),
          h(Field, { label: '内容形态' }, h('select', { className: 'pw-select', value: form.contentType, onChange: e => set('contentType', e.target.value) }, safeArray(catalog.contentTypes).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: '发布状态' }, h('select', { className: 'pw-select', value: form.status, onChange: e => set('status', e.target.value) }, safeArray(catalog.publicationStatuses).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: '发布链接' }, h('input', { className: 'pw-input', value: form.url, placeholder: 'https://…', onChange: e => set('url', e.target.value) })),
          h(Field, { label: '发布日期' }, h('input', { type: 'date', className: 'pw-input', value: form.publishedAt, onChange: e => set('publishedAt', e.target.value) })),
          h(Field, { label: '账号 / 栏目' }, h('input', { className: 'pw-input', value: form.account, placeholder: '例如：个人号 / 专栏', onChange: e => set('account', e.target.value) })),
          h(Field, { label: '关联内容作品', full: true }, h('select', { className: 'pw-select', value: form.productionId, onChange: e => set('productionId', e.target.value) },
            h('option', { value: '' }, '不关联 / 直接发布'),
            safeArray(project.productions).map(item => h('option', { key: item.id, value: item.id }, `${PRODUCTION_TYPE_LABEL[item.type] || item.type} · ${item.title} · ${item.version}`)))),
          h(Field, { label: '备注', full: true }, h('textarea', { className: 'pw-textarea', value: form.notes, placeholder: '发布时的版本、反馈、数据或注意事项…', onChange: e => set('notes', e.target.value) })))))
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
        if (!form.title.trim()) { setError('请填写内容作品标题'); return }
        const version = normalizeVersionUi(form.version, '')
        if (!version) { setError('版本号格式应为 v0.1 / v1.0.0'); return }
        const now = Date.now()
        let versions = safeArray(existing?.versions).slice()
        if (versions.length === 0 || !versions.some(v => v.version === version)) {
          versions.push({ id: localId('prv'), version, at: now, stage: form.stage, notes: form.notes || (existing ? `更新到 ${version}` : '手动登记内容作品'), artifactPath: form.artifactPath || '' })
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
        const ok = await savePatch(project.id, body, existing ? '内容作品已更新并记录版本' : '内容作品已登记')
        if (ok) uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: existing ? '编辑内容作品 / 记录新版本' : '登记内容作品', kicker: `PRODUCTION / ${project.code}`, size: 'compact',
        description: '修改版本号并保存会自动追加一条版本历史；同一版本再次编辑会更新该版本的说明。DSH 对话里产出的作品可点「扫描 DSH 对话产物」自动归档。',
        onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          error && h('span', { className: 'pw-foot-left', style: { color: 'var(--pw-danger)' }, role: 'alert' }, error),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, '取消'),
          h('button', { type: 'submit', form: 'pw-production-form', className: 'pw-btn pw-btn--primary' }, '保存作品')),
      },
      h('form', { id: 'pw-production-form', onSubmit: submit },
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: '作品标题', full: true }, h('input', { className: 'pw-input', value: form.title, autoFocus: true, placeholder: '例如：从对话到交付：项目工作台复盘', onChange: e => set('title', e.target.value) })),
          h(Field, { label: '作品类型' }, h('select', { className: 'pw-select', value: form.type, onChange: e => set('type', e.target.value) }, Object.entries(PRODUCTION_TYPE_LABEL).map(([id, label]) => h('option', { key: id, value: id }, label)))),
          h(Field, { label: '生产工作流' }, h('select', { className: 'pw-select', value: form.workflow, onChange: e => set('workflow', e.target.value) }, Object.entries(WORKFLOW_LABEL).map(([id, label]) => h('option', { key: id, value: id }, label)))),
          h(Field, { label: '版本号' }, h('input', { className: 'pw-input', value: form.version, placeholder: 'v1.0', onChange: e => set('version', e.target.value) })),
          h(Field, { label: '当前阶段' }, h('select', { className: 'pw-select', value: form.stage, onChange: e => set('stage', e.target.value) }, safeArray(catalog.publishingStages).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: '来源对话（可选）', full: true }, h('select', { className: 'pw-select', value: form.sourceSessionId, onChange: e => set('sourceSessionId', e.target.value) },
            h('option', { value: '' }, '不关联 DSH 对话 / 外部工具作品'),
            safeArray(project.conversations).map(conv => h('option', { key: conv.sessionId, value: conv.sessionId }, `${conv.role === 'main' ? '主 · ' : '分支 · '}${conv.title || conv.sessionId}`)))),
          h(Field, { label: '产物路径 / 链接', full: true }, h('input', { className: 'pw-input', value: form.artifactPath, placeholder: '本地文件路径或外部工具链接', onChange: e => set('artifactPath', e.target.value) })),
          h(Field, { label: '版本说明 / 备注', full: true }, h('textarea', { className: 'pw-textarea', value: form.notes, placeholder: '这一版做了什么、主题是什么、发在哪…', onChange: e => set('notes', e.target.value) })))))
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
        if (!form.title.trim()) { uiStore.notify('请填写难点标题', 'error'); return }
        const item = existing ? { ...existing, ...form, title: form.title.trim() } : { id: localId('chl'), ...form, title: form.title.trim(), createdAt: Date.now() }
        const next = existing ? safeArray(project.challenges).map(c => c.id === existing.id ? item : c) : [...safeArray(project.challenges), item]
        const ok = await savePatch(project.id, { challenges: next }, existing ? '难点记录已更新' : '已添加难点记录')
        if (ok) uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: existing ? '编辑难点 / 风险' : '添加难点 / 风险', kicker: `CHALLENGE / ${project.code}`, size: 'compact', onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, '取消'),
          h('button', { type: 'submit', form: 'pw-challenge-form', className: 'pw-btn pw-btn--primary' }, '保存难点')),
      },
      h('form', { id: 'pw-challenge-form', onSubmit: submit },
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: '难点 / 风险标题', full: true }, h('input', { className: 'pw-input', value: form.title, autoFocus: true, placeholder: '一句话说清楚卡在哪里', onChange: e => set('title', e.target.value) })),
          h(Field, { label: '严重程度' }, h('select', { className: 'pw-select', value: form.severity, onChange: e => set('severity', e.target.value) }, safeArray(catalog.challengeSeverities).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: '状态' }, h('select', { className: 'pw-select', value: form.status, onChange: e => set('status', e.target.value) }, safeArray(catalog.challengeStatuses).map(item => h('option', { key: item.id, value: item.id }, item.label)))),
          h(Field, { label: '详细说明 / 影响', full: true }, h('textarea', { className: 'pw-textarea', value: form.detail, placeholder: '现象、影响、已经尝试过什么、下一步怎么验证…', onChange: e => set('detail', e.target.value) })))))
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
        if (!form.title.trim()) { uiStore.notify('请填写里程碑标题', 'error'); return }
        const item = existing ? { ...existing, ...form, title: form.title.trim() } : { id: localId('mil'), ...form, title: form.title.trim() }
        const next = existing ? safeArray(project.plan?.milestones).map(m => m.id === existing.id ? item : m) : [...safeArray(project.plan?.milestones), item]
        const ok = await savePatch(project.id, { plan: { milestones: next } }, existing ? '里程碑已更新' : '已添加里程碑')
        if (ok) uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: existing ? '编辑里程碑' : '添加里程碑', kicker: `MILESTONE / ${project.code}`, size: 'compact', onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, '取消'),
          h('button', { type: 'submit', form: 'pw-milestone-form', className: 'pw-btn pw-btn--primary' }, '保存里程碑')),
      },
      h('form', { id: 'pw-milestone-form', onSubmit: submit },
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: '里程碑标题', full: true }, h('input', { className: 'pw-input', value: form.title, autoFocus: true, placeholder: '例如：P1 核心功能验收通过', onChange: e => set('title', e.target.value) })),
          h(Field, { label: '状态' }, h('select', { className: 'pw-select', value: form.status, onChange: e => set('status', e.target.value) }, [['todo', '待办'], ['doing', '进行中'], ['done', '已完成']].map(([id, label]) => h('option', { key: id, value: id }, label)))),
          h(Field, { label: '目标日期（可选）' }, h('input', { className: 'pw-input', value: form.due, placeholder: '2026-12-31', onChange: e => set('due', e.target.value) })),
          h(Field, { label: '说明', full: true }, h('textarea', { className: 'pw-textarea', value: form.notes, placeholder: '验收口径、依赖或备注…', onChange: e => set('notes', e.target.value) })))))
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
        if (!form.label.trim() && !form.url.trim() && !form.path.trim()) { uiStore.notify('请至少填写名称或链接', 'error'); return }
        const item = existing ? { ...existing, ...form, label: form.label.trim() || form.url.trim() || '未命名素材' } : { id: localId('ast'), ...form, label: form.label.trim() || form.url.trim() || '未命名素材', createdAt: Date.now() }
        const next = existing ? safeArray(project.assets).map(a => a.id === existing.id ? item : a) : [...safeArray(project.assets), item]
        const ok = await savePatch(project.id, { assets: next }, existing ? '素材链接已更新' : '已添加素材链接')
        if (ok) uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: existing ? '编辑链接 / 素材' : '添加链接 / 素材', kicker: `ASSET / ${project.code}`, size: 'compact', onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, '取消'),
          h('button', { type: 'submit', form: 'pw-asset-form', className: 'pw-btn pw-btn--primary' }, '保存素材')),
      },
      h('form', { id: 'pw-asset-form', onSubmit: submit },
        h('div', { className: 'pw-form-grid' },
          h(Field, { label: '显示名称', full: true }, h('input', { className: 'pw-input', value: form.label, autoFocus: true, placeholder: '例如：GitHub 仓库 / 设计稿 / Demo 视频', onChange: e => set('label', e.target.value) })),
          h(Field, { label: '类型' }, h('select', { className: 'pw-select', value: form.kind, onChange: e => set('kind', e.target.value) }, [['link', '链接'], ['file', '本地文件'], ['note', '备注']].map(([id, label]) => h('option', { key: id, value: id }, label)))),
          h(Field, { label: '链接 URL' }, h('input', { className: 'pw-input', value: form.url, placeholder: 'https://…', onChange: e => set('url', e.target.value) })),
          h(Field, { label: '本地路径', full: true }, h('input', { className: 'pw-input', value: form.path, placeholder: 'C:\\… 或相对路径', onChange: e => set('path', e.target.value) })),
          h(Field, { label: '说明', full: true }, h('textarea', { className: 'pw-textarea', value: form.notes, placeholder: '这是什么、为什么重要…', onChange: e => set('notes', e.target.value) })))))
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
          return { sessionId: id, title: s?.title || '未命名对话', role: 'branch', addedAt: Date.now(), archived: Boolean(s?.archived) }
        })
        const ok = await savePatch(project.id, { conversations: [...safeArray(project.conversations), ...added] }, `已关联 ${added.length} 个对话`)
        setBusy(false)
        if (ok) uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: '关联对话与分支', kicker: `SOURCES / ${project.code}`, size: 'wide',
        description: '从已自检的 DSH 对话中选择。归档对话也可以加入；关联只建立项目索引，不会重新激活原对话，也不会改动原对话。',
        onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          h('span', { className: 'pw-foot-left' }, `已选 ${selected.size} 个对话`),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, '取消'),
          h('button', { type: 'button', className: 'pw-btn pw-btn--primary', disabled: selected.size === 0 || busy, onClick: submit }, busy ? '关联中…' : '加入项目')),
      },
      h('div', { className: 'pw-search', style: { margin: '0 0 9px', background: 'var(--pw-surface)' } },
        h(Icon, { name: 'search', size: 14 }),
        h('input', { value: search, placeholder: '搜索对话标题、工作区、cwd 或 session id…', autoFocus: true, 'aria-label': '搜索待关联对话', onChange: e => setSearch(e.target.value), style: { background: 'var(--pw-paper)' } })),
      h('div', { className: 'pw-pick-list' },
        list.length === 0 ? h(EmptyCopy, null, state.scan.running ? '对话自检仍在进行，请稍后再看。' : '没有可添加的对话。所有已知对话都已关联，或没有匹配搜索。')
          : list.map(item => h('label', { key: item.id, className: 'pw-pick' },
            h('input', { type: 'checkbox', checked: selected.has(item.id), onChange: () => toggle(item.id) }),
            h('span', null,
              h('b', null, item.title || '未命名对话', item.archived && h('span', { className: 'pw-chip pw-chip--ink', style: { marginLeft: '6px' } }, '已归档')),
              h('small', null, `${item.workspaceTitle || '未归属工作区'} · ${item.messageCount || 0} 条 · ${formatTime(item.updatedAt, 'date')} · ${item.id}`))))))
    }

    function ConfirmArchiveModal({ projectId }) {
      const { state } = store
      const project = projectById(state, projectId)
      if (!project) return null
      async function confirm() {
        const ok = await savePatch(project.id, { status: 'archived' }, '项目已归档；可以在「已归档」类目继续查看与管理')
        if (ok) uiStore.set({ modal: null, filter: 'archived', selectedId: project.id })
      }
      return h(ModalFrame, {
        title: '把这个项目归档？', kicker: 'ARCHIVE / 保留记录', size: 'compact', onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, '先不归档'),
          h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: confirm }, '归档项目')),
      },
      h('p', { className: 'pw-prose', style: { marginTop: 0 } }, `「${project.name}」会进入独立的「已归档」类目。`),
      h('ul', { className: 'pw-list pw-mt-8' },
        h('li', null, '所有档案字段、版本、内容作品、发布记录与历史都会保留；'),
        h('li', null, '关联对话的标题、版本与线索继续留在工作台，即使原对话已在 DSH 中归档不可见；'),
        h('li', null, '不会自动整理这个项目，但你可以随时点「恢复项目」再继续推进。')))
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
          const extra = data.productionAdded ? `；同时从对话归档了 ${data.productionAdded} 个内容作品` : ''
          uiStore.notify(`「${candidate.name}」已登记为项目${extra}`, 'success')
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
          uiStore.notify(`已登记 ${success} 个项目${productions ? `，并从 DSH 对话归档 ${productions} 个内容作品` : ''}`, 'success')
        } else {
          uiStore.notify(`${success} 个已登记，${failed} 个失败；失败的候选已保留，可重试。`, 'error')
        }
      }
      function later() {
        writePromptedKey(candidatePromptKey(candidates))
        uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: '对话自检：这些值得做项目管理吗？', kicker: 'CONVERSATION SELF-CHECK / 待确认候选', size: 'wide',
        description: '工作台只根据本地可解释信号找出候选，不会自动登记。逐项确认是否建立项目档案，以及是否开启自动内容更新；标题可先直接改。',
        onClose: later,
        footer: h(React.Fragment, null,
          h('span', { className: 'pw-foot-left' }, `共 ${candidates.length} 个待确认 · 已勾选自动更新 ${candidates.filter(c => isAuto(c.id)).length} 个`),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', disabled: Boolean(busy), onClick: later }, '稍后处理'),
          h('button', { type: 'button', className: 'pw-btn pw-btn--accent', disabled: Boolean(busy) || candidates.length === 0, onClick: registerAll }, busy === 'all' ? '正在逐个登记…' : '全部登记（按当前勾选）')),
      },
      h('div', { className: 'pw-cand-toolbar' },
        h('p', null, '高置信 = 标题 / 工作区明确标注开发项目，或同时出现构建意图与交付产物；中等置信可能是原型、工作流或内容资产，建议你快速复核。'),
        state.scan.running && h('span', { className: 'pw-chip pw-chip--accent' }, `新对话自检中 ${state.scan.done}/${state.scan.total || '…'}`)),
      error && h('div', { className: 'pw-busy', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), error),
      candidates.length === 0 ? h('div', { className: 'pw-card' }, h(EmptyCopy, null, '当前没有待确认候选。'))
        : candidates.map((candidate, index) => h('article', { key: candidate.id, className: 'pw-cand' },
          h('div', { className: 'pw-cand-num', 'aria-hidden': 'true' }, String(index + 1).padStart(2, '0')),
          h('div', { className: 'pw-cand-main' },
            h('div', { className: 'pw-cand-tags' },
              h(Chip, { tone: candidate.confidence === 'high' ? 'accent' : 'warn' }, candidate.confidenceLabel || (candidate.confidence === 'high' ? '高置信' : '可复核')),
              h(Chip, { tone: 'ink' }, labelOf(store.catalog, 'projectTypes', candidate.kind, candidate.kind)),
              candidate.suggestedCode && h(Chip, null, candidate.suggestedCode),
              h(Chip, { tone: 'muted' }, `${candidate.sessions?.length || 1} 个对话`)),
            h('input', { className: 'pw-cand-name', 'aria-label': '登记后的项目名称', value: names[candidate.id] ?? candidate.name, onChange: e => setNames(old => ({ ...old, [candidate.id]: e.target.value })) }),
            candidate.summary && h('p', { className: 'pw-cand-summary' }, candidate.summary),
            h('div', { className: 'pw-cand-reasons' }, safeArray(candidate.reasons).map((reason, i) => h('span', { key: i }, reason))),
            h('div', { className: 'pw-cand-sessions' },
              safeArray(candidate.sessions).slice(0, 4).map(session => h('div', { key: session.sessionId },
                h('b', null, session.role === 'main' ? 'MAIN' : 'BRANCH'), h('span', null, clip(session.title || session.sessionId, 86)))),
              safeArray(candidate.sessions).length > 4 && h('div', null, h('b', null, `+${candidate.sessions.length - 4}`), h('span', null, '更多分支已包含在本次登记中'))),
            h('div', { className: 'pw-cand-actions' },
              h(Switch, { checked: isAuto(candidate.id), label: '登记后开启自动内容更新', onChange: value => setAutoMap(old => ({ ...old, [candidate.id]: value })) }),
              h('button', { type: 'button', className: 'pw-btn pw-btn--ghost pw-btn--sm', disabled: Boolean(busy), onClick: () => handleDismiss(candidate) }, busy === candidate.id ? '处理中…' : '暂不登记'),
              h('button', { type: 'button', className: 'pw-btn pw-btn--primary', disabled: Boolean(busy), onClick: () => handleRegister(candidate) }, busy === candidate.id ? '登记中…' : (isAuto(candidate.id) ? '登记并开启自动更新' : '仅登记')))))))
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
          uiStore.notify(`整理周期已改为每 ${value} 日`, 'success')
        } catch (error) { setSavingDays(false); uiStore.notify(String(error?.message || error), 'error') }
      }
      async function snoozeClose() { await scheduleAction('snooze'); uiStore.closeModal() }
      async function skip() { await scheduleAction('skip'); uiStore.closeModal() }
      function now() { uiStore.closeModal(); runReviewAction('scheduled', null) }
      return h(ModalFrame, {
        title: '今天收工前，整理一下项目近况吗？', kicker: 'DAILY REVIEW / 收工整理', size: 'compact',
        description: `计划时间 ${formatTime(due?.dueAt || state.schedule.nextReviewAt, 'full')}。只在你点击「现在整理」后，才会读取关联对话的新增内容并更新开启自动更新的项目。`,
        onClose: snoozeClose,
        footer: h(React.Fragment, null,
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: snoozeClose }, '稍后提醒（1 小时）'),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: skip }, '跳过本轮'),
          h('button', { type: 'button', className: 'pw-btn pw-btn--accent', onClick: now }, h(Icon, { name: 'spark', size: 14 }), '现在整理')),
      },
      h('div', { className: 'pw-card pw-mt-8' },
        h('div', { className: 'pw-card-k' }, h('span', null, '本次会整理'), h('span', { className: 'pw-code' }, `${autoProjects.length} 个项目`)),
        autoProjects.length === 0 ? h(EmptyCopy, null, '当前没有「推进中 + 自动内容更新开启」的项目。确认整理只会完成这一轮提醒，不改动任何档案。')
          : h('ul', { className: 'pw-list' }, autoProjects.slice(0, 6).map(project => h('li', { key: project.id }, `${project.name} · 自 ${formatTime(project.lastReviewedAt || project.reviewFromAt, 'short')} 起的新增内容`)), autoProjects.length > 6 && h('li', null, `还有 ${autoProjects.length - 6} 个项目…`))),
      h('div', { className: 'pw-mt-12' },
        h('div', { className: 'pw-card-k', style: { marginBottom: '7px' } }, h('span', null, '整理周期 / CADENCE'), savingDays && h('span', null, '保存中…')),
        h('div', { className: 'pw-quick-cadence', role: 'group', 'aria-label': '调整整理周期' },
          [1, 3, 7].map(value => h('button', { key: value, type: 'button', className: `pw-pill${Number(days) === value ? ' is-active' : ''}`, onClick: () => applyDays(value) }, `每 ${value} 日`)),
          h('span', { style: { width: '1px', height: '18px', background: 'var(--pw-line)', margin: '0 3px' } }),
          h('input', { type: 'number', min: 1, max: 30, className: 'pw-input', value: days, 'aria-label': '自定义周期天数', onChange: e => setDays(e.target.value), onBlur: e => applyDays(e.target.value) }),
          h('span', { className: 'pw-muted', style: { fontSize: '11px' } }, '天'))),
      autoProjects.length > 0 && h('p', { className: 'pw-footnote' }, '自动整理只会：更新当前近况；追加明确的下一步、难点与版本；归档 DSH 对话中新出现的博文 / 视频 / 动画作品。它不会改动你的初衷、规划设计、开发阶段，也不会删除任何东西。确认后的结果可整次撤销。'))
    }

    function ReviewResultModal({ report }) {
      const [busy, setBusy] = useState(false)
      if (!report) return null
      const items = safeArray(report.items)
      const modeText = mode => mode === 'llm' ? '模型整理' : mode === 'local' ? '本地摘录' : mode === 'none' ? '无新增' : mode === 'error' ? '读取失败' : mode === 'llm+local' ? '模型 + 本地' : String(mode || '整理')
      async function undo() {
        if (busy) return
        setBusy(true)
        try {
          const data = await post('/review/undo', { reportId: report.id })
          uiStore.closeModal(); uiStore.notify(data.message || '已撤销本次整理', 'success')
          await store.refresh()
        } catch (error) { setBusy(false); uiStore.notify(String(error?.message || error), 'error') }
      }
      function openFirst() {
        const first = items.find(item => item.projectId)
        if (first) openProject(first.projectId)
        else uiStore.closeModal()
      }
      return h(ModalFrame, {
        title: report.trigger === 'scheduled' ? '收工整理完成' : '近况整理完成', kicker: `REVIEW REPORT / ${formatTime(report.at, 'full')}`, size: 'wide',
        description: '确认后的自动更新已写入项目档案。每一项变更都有记录；若之后没有手动改过这个项目，可以整次撤销。',
        onClose: () => uiStore.closeModal(),
        footer: h(React.Fragment, null,
          h('span', { className: 'pw-foot-left' }, report.undoneAt ? `已于 ${formatTime(report.undoneAt, 'short')} 撤销` : '撤销会恢复到这次整理之前；被后续编辑过的项目会跳过'),
          !report.undoneAt && items.some(item => item.analysisMode !== 'error') && h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', disabled: busy, onClick: undo }, busy ? '撤销中…' : '撤销这次整理'),
          h('button', { type: 'button', className: 'pw-btn pw-btn--ghost', onClick: () => uiStore.closeModal() }, '关闭'),
          h('button', { type: 'button', className: 'pw-btn pw-btn--primary', onClick: openFirst }, '去工作台查看')),
      },
      h('div', { className: 'pw-review-hero' },
        h('div', null,
          h('p', { className: 'pw-kicker' }, report.trigger === 'scheduled' ? 'SCHEDULED / 收工确认' : 'MANUAL / 手动整理'),
          h('h3', null, items.length ? `已整理 ${items.length} 个项目近况` : '这次没有可整理的项目'),
          h('p', null, report.analysisMode === 'local' ? '本次使用本地摘录模式；没有调用模型。' : report.analysisMode === 'llm' ? '本次使用当前 DSH 默认模型完成摘要与更新。' : '详见每个项目的说明。')),
        h('span', { className: 'pw-review-count', 'aria-hidden': 'true' }, String(items.length).padStart(2, '0'))),
      report.warnings?.length > 0 && h('div', { className: 'pw-card', style: { background: 'color-mix(in srgb, var(--pw-warning) 10%, var(--pw-paper))', marginBottom: '9px' } },
        h('div', { className: 'pw-card-k' }, '提醒 / WARNINGS'),
        h('ul', { className: 'pw-list' }, report.warnings.map((warning, i) => h('li', { key: i }, warning)))),
      items.length === 0 && h('div', { className: 'pw-card' },
        h(EmptyCopy, null, '没有项目被纳入自动整理。请确认项目处于「推进中」并且已开启「自动内容更新」，或在下一次整理时选择手动归档。')),
      items.map(item => h('article', { key: item.projectId, className: `pw-report-item${item.noNewMessages ? ' is-empty' : ''}` },
        h('div', { className: 'pw-report-head' },
          h('h4', null, item.projectName),
          h('span', { className: 'pw-row-actions' },
            item.suggestedStage && h(Chip, { tone: 'warn' }, `建议阶段 → ${stageMeta(store.catalog, item.suggestedStage).label}`),
            h(Chip, { tone: item.analysisMode === 'error' ? 'danger' : item.analysisMode === 'llm' ? 'accent' : 'muted' }, modeText(item.analysisMode)))),
        item.summary && h('p', { className: 'pw-report-summary' }, item.summary),
        safeArray(item.progress).length > 0 && h('ul', { className: 'pw-list', style: { marginBottom: '8px' } }, item.progress.slice(0, 5).map((line, i) => h('li', { key: i }, line))),
        safeArray(item.changes).length > 0 && h('div', { className: 'pw-report-changes' }, item.changes.map((change, i) => h('span', { key: i }, change))),
        item.messageCount > 0 && h('p', { className: 'pw-footnote', style: { marginTop: '8px' } }, `读取 ${item.sourceCount} 个有关联新增内容的对话，共 ${item.messageCount} 条新消息。`),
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
        h('button', { type: 'button', 'aria-label': '关闭通知', onClick: () => uiStore.set({ toast: null }) }, '×'))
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
        ctx.effect(() => {
          store.start()
          return () => store.stop()
        }, 'project-workbench: live state polling')
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL, order: 7, label: () => '项目工作台',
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
