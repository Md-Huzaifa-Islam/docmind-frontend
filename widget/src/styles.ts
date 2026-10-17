/** Widget CSS, scoped by the Shadow DOM. `--dm-color` comes from the KB's widget theme. */
export const CSS = `
:host { all: initial; --dm-color: #4f46e5; --dm-on-color: #fff; --dm-bg: #ffffff; --dm-fg: #111827; --dm-muted: #6b7280;
  --dm-border: #e5e7eb; --dm-soft: #f3f4f6; --dm-mark: #fde68a; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
@media (prefers-color-scheme: dark) {
  :host { --dm-bg: #18181b; --dm-fg: #f4f4f5; --dm-muted: #a1a1aa; --dm-border: #3f3f46; --dm-soft: #27272a; --dm-mark: #854d0e; }
}
*, *::before, *::after { box-sizing: border-box; }
button { font: inherit; cursor: pointer; }
:focus-visible { outline: 2px solid var(--dm-color); outline-offset: 2px; }
.dm-launcher { position: fixed; right: 20px; bottom: 20px; z-index: 2147483000; width: 56px; height: 56px; border-radius: 50%;
  border: 0; background: var(--dm-color); color: var(--dm-on-color); display: grid; place-items: center;
  box-shadow: 0 10px 25px rgba(0,0,0,.2); transition: transform .15s ease; }
.dm-launcher:hover { transform: scale(1.05); }
.dm-panel { position: fixed; right: 20px; bottom: 88px; z-index: 2147483000; width: 380px; max-width: calc(100vw - 24px);
  height: 580px; max-height: calc(100vh - 110px); display: flex; flex-direction: column; background: var(--dm-bg); color: var(--dm-fg);
  border: 1px solid var(--dm-border); border-radius: 16px; box-shadow: 0 20px 50px rgba(0,0,0,.25); overflow: hidden; font-size: 14px; line-height: 1.5; }
.dm-panel[hidden] { display: none; }
@media (max-width: 480px) { .dm-panel { right: 12px; left: 12px; width: auto; bottom: 84px; height: calc(100vh - 100px); } }
.dm-header { display: flex; align-items: center; justify-content: space-between; padding: 12px 14px; background: var(--dm-color); color: var(--dm-on-color); }
.dm-title { font-weight: 600; font-size: 15px; }
.dm-icon { background: transparent; border: 0; color: inherit; padding: 4px; border-radius: 6px; display: grid; }
.dm-icon:hover { background: rgba(255,255,255,.15); }
.dm-list { flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 10px; }
.dm-bubble { max-width: 88%; padding: 9px 12px; border-radius: 14px; word-wrap: break-word; }
.dm-bubble p { margin: 0 0 6px; } .dm-bubble p:last-of-type { margin-bottom: 0; }
.dm-bubble ul { margin: 4px 0 6px; padding-left: 18px; }
.dm-user { align-self: flex-end; background: var(--dm-color); color: var(--dm-on-color); border-bottom-right-radius: 4px; white-space: pre-wrap; }
.dm-bot { align-self: flex-start; background: var(--dm-soft); border-bottom-left-radius: 4px; }
.dm-streaming::after { content: ""; display: inline-block; width: 6px; height: 14px; margin-left: 2px; vertical-align: -2px; background: var(--dm-color); animation: dm-blink 1s steps(2) infinite; }
@keyframes dm-blink { 50% { opacity: 0; } }
.dm-refused { background: transparent; border: 1px dashed var(--dm-border); color: var(--dm-fg); }
.dm-error { background: #fee2e2; color: #991b1b; }
.dm-support { display: inline-block; margin-top: 6px; color: var(--dm-color); font-weight: 600; text-decoration: none; }
.dm-support:hover { text-decoration: underline; }
.dm-chip { display: inline-grid; place-items: center; min-width: 18px; height: 18px; padding: 0 4px; margin: 0 2px; vertical-align: 1px;
  font-size: 11px; font-weight: 700; border-radius: 5px; border: 1px solid var(--dm-color); background: transparent; color: var(--dm-color); }
.dm-chip[aria-expanded="true"] { background: var(--dm-color); color: var(--dm-on-color); }
.dm-source { margin-top: 8px; padding: 8px 10px; border-radius: 10px; background: var(--dm-bg); border: 1px solid var(--dm-border); font-size: 12.5px; }
.dm-source-title { font-weight: 600; }
.dm-source-sub { color: var(--dm-muted); font-size: 11.5px; margin-bottom: 4px; }
.dm-source-body { color: var(--dm-muted); white-space: pre-wrap; }
.dm-source-body mark { background: var(--dm-mark); color: var(--dm-fg); border-radius: 3px; padding: 0 1px; }
.dm-meta { display: flex; gap: 2px; margin-top: 6px; }
.dm-fb { border: 0; background: transparent; border-radius: 6px; padding: 2px 6px; opacity: .55; font-size: 13px; }
.dm-fb:hover, .dm-fb[aria-pressed="true"] { opacity: 1; background: var(--dm-bg); }
.dm-starters { display: flex; flex-direction: column; gap: 6px; }
.dm-starter { text-align: left; border: 1px solid var(--dm-border); background: var(--dm-bg); color: var(--dm-fg); border-radius: 10px; padding: 7px 10px; font-size: 13px; }
.dm-starter:hover { border-color: var(--dm-color); }
.dm-form { display: flex; gap: 8px; align-items: flex-end; padding: 10px 12px; border-top: 1px solid var(--dm-border); }
.dm-input { flex: 1; resize: none; max-height: 96px; border: 1px solid var(--dm-border); border-radius: 10px; padding: 8px 10px;
  font: inherit; color: var(--dm-fg); background: var(--dm-bg); }
.dm-input:focus { outline: 2px solid var(--dm-color); outline-offset: -1px; }
.dm-send { width: 36px; height: 36px; flex: none; display: grid; place-items: center; border: 0; border-radius: 10px; background: var(--dm-color); color: var(--dm-on-color); }
.dm-send:disabled { opacity: .5; cursor: default; }
.dm-foot { text-align: center; color: var(--dm-muted); font-size: 11px; padding: 0 12px 8px; }
`;
