# DocMind Frontend — Checklist

Spec: `requirements/PROJECT_REQUIREMENTS.md`. This repo holds the Next.js 15 app and the
embeddable widget (`widget/`, bundled by esbuild to `/widget.js`). Companion repo:
`docmind-backend` (API, worker, evals).
Legend: `[ ]` pending · `[~]` in progress · `[x]` done & verified · `[!]` blocked.

### Scaffold

- [x] Next.js 15 + Tailwind 4 + shadcn-style UI, React Query, auth (httpOnly cookie via `/api/v1` proxy)
- [x] Dockerfile (standalone), compose joining `docmind-net`, CI (lint, typecheck, unit tests, build, Docker)
- [x] `/login`, `/kbs` (list + create), app shell with KB switcher and per-KB navigation

### Phase 7 — Sources, chat, settings

- [x] `/kbs/[id]/sources`: multi-file upload, add URL / sitemap, per-document pipeline status, chunk count, errors + retry, delete
- [x] `/kbs/[id]/chat`: conversations (new, rename, delete), streaming markdown answers, citation chips, confidence badge, feedback, starter questions, debug toggle (retrieved chunks + scores)
- [x] Source viewer side panel: exact passage highlighted in its page/section, link to the PDF page
- [x] `/kbs/[id]/settings`: retrieval settings, fallback, support link, widget theme, allowed origins, embed snippet, live preview, key rotation

### Phase 8 — Evals and analytics

- [x] `/kbs/[id]/evals`: sets, items editor, CSV import, generate candidates, start run, run history chart, compare two runs
- [x] `/kbs/[id]/evals/runs/[runId]`: metrics + per-question drill-down (retrieved chunks, answer, scores)
- [x] `/kbs/[id]/analytics`: questions per day, content gaps, top cited documents, feedback ratio

### Phase 9 — Widget

- [x] `widget.js` (vanilla TS, Shadow DOM): floating button, panel, streaming, citations with passage, feedback, theme from settings
- [x] `/widget-demo`: fake Northwind website with the widget embedded

### Phase 10 — Tests & docs

- [x] Vitest unit tests (SSE parser, citations, widget helpers)
- [x] Playwright: upload doc → ask → click citation → highlighted source visible
- [x] README, screenshots

## Acceptance (spec §13, frontend items)

- [x] Every answer's citations open the exact highlighted passage
- [x] Eval dashboard shows hit@k, correctness, faithfulness, refusal accuracy, latency + run comparison
- [x] The widget works on `/widget-demo`
- [ ] CI green, README complete
