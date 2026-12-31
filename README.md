# DocMind — web app & embeddable widget

**Ask your documentation and get answers with exact, clickable citations.** Every citation
opens the passage highlighted in its original page or section; questions the docs don't
cover get an honest fallback; a built-in eval dashboard measures quality.

This repo is the Next.js app and the embeddable widget. The API, ingestion worker and eval
harness live in [`docmind-backend`](https://github.com/Md-Huzaifa-Islam/docmind-backend)
(see its README for results, the pipeline diagram and **how hallucinations are prevented**).

> Hero GIF: _TODO (owner), see `docmind-backend/docs/portfolio.md`._

![Streaming answer with a citation chip; the source viewer highlights the exact passage; debug panel shows vector, full-text and RRF ranks](docs/screenshots/chat-citation.jpg)

| Eval dashboard | Analytics |
|---|---|
| ![Run history and runs table with hit@k, correctness, faithfulness and refusal accuracy](docs/screenshots/evals.jpg) | ![Questions per day, content gaps and most cited documents](docs/screenshots/analytics.jpg) |

![The widget on the demo website, with a citation expanded to the highlighted passage](docs/screenshots/widget.jpg)

**Google Drive sync**: connect Drive, pick folders, and DocMind keeps them indexed: edits are re-indexed, deleted or moved-out files removed, and citations open the file in Drive.

| ![Google Drive card on the Sources page: two synced folders with per-folder results and skipped files explained](docs/screenshots/drive-sources.jpg) | ![Folder picker: browse Drive, see which files are supported, sync a folder](docs/screenshots/drive-picker.jpg) |
|---|---|

![An answer cited from a synced Google Doc, with "Open in Google Drive"](docs/screenshots/drive-chat.jpg)

**Stack:** Next.js 15 (App Router) · React 19 · TypeScript · Tailwind 4 · Radix/shadcn-style
components · React Query · react-markdown · Recharts · vanilla-TS widget bundled with esbuild ·
Vitest · Playwright · Docker.

## Pages

| Route | What it does |
|---|---|
| `/login` | Sign in (demo account button) |
| `/kbs` | Knowledge bases with document/chunk counts; create |
| `/kbs/[id]/chat` | Conversations (new, rename, delete), starter questions, streamed markdown answers, citation chips, confidence badge, thumbs feedback, debug toggle (retrieved chunks, cosine / vector rank / full-text rank / RRF, validator changes, injection flags), source viewer side panel |
| `/kbs/[id]/sources` | Drag-and-drop upload (PDF, DOCX, MD, TXT), URL or sitemap import, live 5-step pipeline status, errors + retry, delete |
| `/kbs/[id]/settings` | Top-k, refusal threshold, hybrid on/off, fallback text, support link, widget colour/title/welcome, allowed sites, embed snippet, key rotation, **live widget preview** |
| `/kbs/[id]/evals` | Eval sets, question editor, CSV import, generate 30 candidates, run with overrides, run-history chart, pick two runs to compare |
| `/kbs/[id]/evals/runs/[runId]` | Metric tiles + per-question drill-down (expected vs. answer, clickable citations, retrieved chunks with the expected source marked) |
| `/kbs/[id]/evals/compare?a=&b=` | Config diff, metric deltas, questions whose outcome changed |
| `/kbs/[id]/analytics` | Questions per day, answer rate, feedback ratio, content gaps, most cited documents |
| `/widget-demo` | A fictional company website with the widget embedded by one script tag |

## The widget

```html
<script src="https://YOUR-DOCMIND-HOST/widget.js" data-kb="pk_your_key" defer></script>
```

15.6 KB, no dependencies, rendered in a Shadow DOM (the host page's CSS can't affect it).
Streams answers, shows citations that expand to the highlighted passage, offers "Contact
support" on fallbacks, collects thumbs feedback, and follows the theme set in Settings.
Optional: `data-api`, `data-color`, `data-title`, `data-welcome`, `data-open="true"`.

## Run it

Start the [backend](https://github.com/Md-Huzaifa-Islam/docmind-backend) first
(`docker compose up -d --build --wait && make seed`; it creates the `docmind-net` network).

```bash
docker compose up -d --build --wait   # web on http://localhost:3000, proxies /api/v1 to api:8000
```

Sign in as **admin@docmind.dev / Demo1234!** (or `agent@docmind.dev`, a member who can only chat).
Open http://localhost:3000/widget-demo for the widget.

Local development: `pnpm install && pnpm dev` (proxies to `API_INTERNAL_URL`, default
`http://localhost:8000`).

## Quality

```bash
pnpm lint && pnpm typecheck && pnpm test   # ESLint, tsc (app + widget), 13 Vitest unit tests
pnpm build                                 # bundles widget.js, then next build
pnpm test:e2e                              # Playwright against the running, seeded stack
```

Playwright covers the spec's flow — **upload a document → ask about it → click the citation →
the highlighted passage is visible** — plus the out-of-scope fallback, the widget on
`/widget-demo`, and the eval dashboard. CI runs lint, typecheck, unit tests, build and the
Docker image; the e2e job boots the backend repo's stack (enabled when the backend repo is
readable from CI).

Docs: [`DECISIONS.md`](DECISIONS.md) · [`PROGRESS.md`](PROGRESS.md) · [`docs/CHECKLIST.md`](docs/CHECKLIST.md).
