export const dashboardStyles = `
:root {
  color-scheme: light;
  --navy: #10253a;
  --ink: #172a3d;
  --dim: #506479;
  --line: #d9e2e9;
  --canvas: #f3f6f8;
  --white: #fff;
  --accent: #08675f;
  --focus: #147e74;
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--canvas); color: var(--ink); font: 14px/1.5 system-ui, sans-serif; }
a { color: var(--accent); text-underline-offset: 3px; }
:focus-visible { outline: 2px solid var(--focus); outline-offset: 3px; }
.shell { width: min(100% - 64px, 1260px); margin-inline: auto; }
.masthead { background: var(--navy); color: #fff; }
.brand { min-height: 64px; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.brand-name { color: inherit; text-decoration: none; font-weight: 720; }
.brand-name span { color: #b9ccdc; font-weight: 450; margin-inline-start: 8px; }
.portal-label { color: #d4e1eb; white-space: nowrap; font-size: 13px; }
main { padding-block: clamp(26px, 4vw, 48px) 60px; }
h1, h2, h3, p, dl, dd { margin: 0; }
h1 { color: var(--navy); font-size: clamp(28px, 4vw, 42px); line-height: 1.14; letter-spacing: -.045em; }
h2 { font-size: 18px; letter-spacing: -.02em; }
h3 { font-size: 14px; color: var(--navy); }
.page-heading { margin-bottom: 24px; }
.page-heading p { color: var(--dim); margin-top: 6px; }
.stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 24px; }
.stat, .panel { background: var(--white); border: 1px solid var(--line); border-radius: 14px; }
.stat { padding: 14px 17px; text-decoration: none; color: var(--dim); }
.stat:hover { border-color: var(--focus); }
.stat[aria-current] { background: #eff8f6; border-color: var(--focus); }
.stat span { display: flex; gap: 8px; align-items: center; }
.stat strong { display: block; margin-top: 4px; color: var(--navy); font-size: 28px; line-height: 1.2; font-variant-numeric: tabular-nums; }
.dot { flex: 0 0 8px; height: 8px; border-radius: 50%; background: #627f9c; }
.dot.pending { background: #ad7315; }
.dot.verified { background: var(--accent); }
.dot.declined { background: #aa4a4a; }
.toolbar { display: flex; justify-content: space-between; align-items: center; gap: 14px; padding: 18px 20px; flex-wrap: wrap; }
.search, .actions { display: flex; gap: 8px; align-items: center; }
.search input { width: min(28vw, 290px); min-width: 190px; }
input[type=search], .button { font: inherit; padding: 8px 12px; border: 1px solid var(--line); border-radius: 8px; min-height: 40px; }
input[type=search] { background: #f8fafb; color: var(--ink); }
.button { background: var(--accent); border-color: var(--accent); color: white; font-weight: 650; cursor: pointer; white-space: nowrap; }
.button.secondary { background: white; border-color: var(--line); color: var(--ink); }
.button.danger { color: #8c3737; }
.button:hover { box-shadow: 0 0 0 2px #147e7429; }
.record-row { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1.4fr) minmax(0, .9fr) minmax(88px, .75fr) 112px; gap: 12px; align-items: center; padding: 14px 20px; }
.column-head { background: #f5f8fa; color: var(--dim); font-size: 12px; font-weight: 700; border-top: 1px solid var(--line); }
.record { border-top: 1px solid var(--line); }
.record:last-child:not([open]) > summary { border-radius: 0 0 14px 14px; }
summary { cursor: pointer; list-style: none; }
summary::-webkit-details-marker { display: none; }
summary:hover, details[open] > summary { background: #f2f8fa; }
.record-row > span { min-width: 0; overflow-wrap: anywhere; }
.identity { display: flex; gap: 10px; align-items: center; }
.identity > span:last-child { min-width: 0; }
.avatar { flex: 0 0 34px; height: 34px; display: grid; place-items: center; background: #deefec; color: #155c55; border-radius: 50%; font-size: 12px; font-weight: 750; }
small, .muted { color: var(--dim); }
small { display: block; margin-top: 2px; font-size: 12px; }
.badge { display: inline-block; padding: 3px 8px; border-radius: 7px; font-size: 12px; font-weight: 700; }
.badge.pending { color: #704700; background: #fff1cf; }
.badge.verified { color: #185744; background: #def3ea; }
.badge.declined { color: #8a3131; background: #fbe9e9; }
.record-toggle { display: flex; align-items: center; justify-content: flex-end; gap: 8px; font-size: 12px; color: var(--accent); font-weight: 700; }
.chevron { width: 7px; height: 7px; border: solid currentColor; border-width: 0 1.5px 1.5px 0; transform: rotate(45deg); margin: -3px 2px 0 0; }
.collapse-label, details[open] .expand-label { display: none; }
details[open] .collapse-label { display: inline; }
details[open] .chevron { transform: rotate(225deg); margin-top: 3px; }
.record-body { border-top: 1px solid var(--line); padding: 18px 20px; background: #f6f9fa; }
.detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.detail-card { background: white; padding: 15px; border: 1px solid var(--line); border-radius: 10px; min-width: 0; }
.detail-card h3 { margin-bottom: 12px; }
dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 16px; }
dt { color: var(--dim); font-size: 12px; }
dd { margin-top: 2px; overflow-wrap: anywhere; }
.wide { grid-column: 1 / -1; }
.documents { margin-top: 12px; }
.document-heading { display: flex; gap: 12px; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.document-heading h3 { margin: 0; }
.pdf-download { text-decoration: none; }
.attachments { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 24px; }
.attachment { display: flex; align-items: center; gap: 9px; text-decoration: none; }
.attachment:hover strong { text-decoration: underline; }
.attachment img { object-fit: cover; border: 1px solid var(--line); border-radius: 7px; }
.review { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; padding-top: 14px; }
.review label { display: flex; align-items: flex-start; gap: 5px; }
.review input[type=checkbox] { accent-color: var(--accent); }
.delete-options { margin-top: 16px; border-top: 1px solid var(--line); padding-top: 12px; }
.delete-options > summary { display: inline-block; color: #8c3737; font-weight: 650; padding: 4px 0; text-decoration: underline; text-underline-offset: 3px; }
.delete-form { display: grid; justify-items: start; gap: 9px; margin-top: 7px; }
.delete-form p { color: var(--dim); }
.notice, .empty { padding: 14px 20px; }
.notice { background: #e6f2f1; border-radius: 8px; margin-bottom: 16px; }
.empty { border-top: 1px solid var(--line); color: var(--dim); min-height: 85px; }
.pagination { display: flex; justify-content: space-between; align-items: center; padding: 11px 20px; border-top: 1px solid var(--line); }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (max-width: 860px) {
  .shell { width: calc(100% - 32px); }
  .record-row { grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr) minmax(72px, .6fr) 84px; }
  .academic-summary, .column-head > :nth-child(2) { display: none; }
}
@media (max-width: 560px) {
  .brand-name span { display: block; margin: 0; font-size: 12px; }
  .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .stat { padding: 11px; }
  .toolbar, .record-row, .record-body { padding-inline: 12px; }
  .search, .search input { width: 100%; min-width: 0; }
  .column-head { display: none; }
  .record-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
  .identity { grid-column: 1; }
  .record-status { grid-row: 1; grid-column: 2; justify-self: end; }
  .record-toggle { grid-row: 2; grid-column: 2; }
  .fee-summary { grid-column: 1; padding-left: 44px; }
  .fee-summary small { display: inline; margin-left: 6px; }
  .detail-grid { grid-template-columns: 1fr; }
}
`;
