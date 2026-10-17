# Progress

## Scaffold (2026-10-17)
- Done: Next.js 15 app with the shared toolchain (Tailwind 4, Radix/shadcn-style components, React Query, sonner, next-themes), auth provider on the backend's cookie session, login page with the demo account, knowledge base list + create dialog, app shell with KB switcher and per-KB navigation (admin-only sections hidden for members), API client with CSRF header + SSE stream helper, typed API models, esbuild widget build step, Dockerfile (standalone) + compose on `docmind-net`, CI.
- Verified: lint, typecheck (app + widget), 7 unit tests (SSE parser incl. chunk reassembly, citation linking, highlight split), `pnpm build`; Docker web container healthy and `/api/v1/auth/login` proxied to the backend container.
- Next: phase 7 — sources, chat with citations and source viewer, settings.

## Phase 7 — Sources, chat, settings (2026-10-18)
- Done: sources page (drag-and-drop multi-upload with per-file outcomes incl. skipped/rejected, URL and sitemap import, document table with live five-step pipeline progress polled while processing, errors with retry from the failed step, open original, delete), chat page (conversation list with rename/delete, starter questions, streamed answers over SSE with stop, markdown with citation chips, confidence badge with explanation, refusal style + "Contact support", thumbs up/down with optional comment, debug toggle showing searched query, similarity vs threshold, stage timings, per-chunk cosine/vector rank/FTS rank/RRF, cited and injection-flagged chunks, validator changes), source viewer (passage highlighted and scrolled into view inside its PDF page or section, "Open PDF at page N"; bottom sheet on mobile), settings page (general, retrieval, fallback/support link, widget theme, allowed sites, embed snippet, key rotation, delete, live preview iframe).
- Found in browser testing and fixed: the first answer in a new chat vanished because the URL update re-rendered the page mid-stream (now local state + `history.replaceState`); the mock quoted a planted instruction from the seeded partner doc (fixed in the backend: paragraph-level distrust + broader detector, regression tests); starter questions lower-cased acronyms ("aPI").
- Verified: lint, typecheck, 7 unit tests; in Chrome against the Docker backend: sign-in, KB list, chat streaming with debug, citation → highlighted passage on PDF page 1, sources table (16 ready documents), settings form.
- Next: phase 8 — evals dashboard and analytics.

## Phase 8 — Evals dashboard and analytics (2026-10-18)
- Done: evals page (set picker + new set, run history line chart of hit@k / correctness / faithfulness / refusal accuracy with legend values, runs table with status polling, pick-two compare, run dialog with top-k / threshold / hybrid overrides, question editor with add/edit/delete, CSV import with per-line errors, generate 30 candidates), run detail (metric tiles, filters, per-question drill-down: expected vs. answer with clickable citations, retrieved chunks with cosine/vector/FTS ranks and the expected source marked), compare page (config diff, deltas, changed-only per-question outcomes), analytics (KPIs, stacked questions-per-day bars with a table view, content gaps, most cited documents, recent negative feedback, 7/30/90-day period).
- Verified: lint, typecheck, unit tests; in Chrome on seeded data: run history (3 runs), compare baseline vs default showed the one question hybrid fixed (429 error), drill-down for "How much does the Team plan cost?", analytics with 67 questions / 82% answer rate.
- Next: phase 9 — widget bundle and `/widget-demo`.

## Phase 9 — Widget and demo site (2026-10-18)
- Done: `widget.js` (15.6 KB, vanilla TS, Shadow DOM, light/dark): launcher + dialog panel (Escape closes, focus management, aria-live), theme from KB settings with readable text colour, welcome + starter questions, streamed answers, citation chips that expand the highlighted source passage, fallback with "Contact support", thumbs feedback, 429/expired-conversation handling; `/widget-demo` fake Northwind website embedding it with one script tag; settings live preview now renders the real widget.
- Verified: 13 unit tests (answer tokenizer incl. markup stays text, excerpt, contrast colour, anon ids), lint, typecheck; in Chrome: demo site → "Can I pay by bank transfer?" → cited answer → citation expands with the passage highlighted → "Who is the CEO of Northwind?" → fallback with Contact support; settings preview shows the widget with the KB's starters.
- Next: phase 10 — Playwright, README, Docker clean-room check.

## Phase 10 — Tests, screenshots, README (2026-10-18)
- Done: Playwright flows (upload → ask → citation → highlighted passage in view; out-of-scope fallback; widget on `/widget-demo`; eval dashboard + run detail), CI e2e job that boots the backend repo's stack and seeds it, real screenshots of the seeded demo, README. Fixed: the widget now starts a new conversation transparently when its stored one no longer exists (found after re-seeding).
- Verified: 4/4 Playwright tests against the production Docker image; 13 unit tests; lint; typecheck; build.
- Final verification (2026-10-18): clean-room run from fresh clones of both repos passed (4/4 Playwright); CI green.
