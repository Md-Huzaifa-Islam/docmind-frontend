# Decisions

One line per decision, with the reason.

- Frontend and backend are separate repositories that share no code (owner's layout). API types are written by hand in `src/lib/types.ts` from the backend's OpenAPI schema.
- The spec is at `requirements/PROJECT_REQUIREMENTS.md` (owner's layout).
- The spec's `widget/` package lives in this repo (`widget/src`, vanilla TypeScript) and is bundled by esbuild into `public/widget.js` during `pnpm build`, so the same origin serves the app, the widget and the API proxy.
- Toolchain and UI primitives follow the previous portfolio projects (Next.js 15.5, React 19, Tailwind 4, Radix + shadcn-style components, React Query, sonner) for consistency; the primary colour is indigo to match the widget's default.
- The browser talks only to the web origin; Next rewrites `/api/v1/*` to the backend (`API_INTERNAL_URL`, a build argument in Docker). The session is the backend's httpOnly cookie; writes send `X-Requested-With` (the backend's CSRF check).
- Chat streaming uses `fetch` + a small SSE parser (`src/lib/sse.ts`) because `EventSource` only supports GET. The backend marks SSE responses `no-transform` so the proxy never compresses (and buffers) them.
- Citation markers are turned into markdown links `[n](#cite-n)` and rendered as chips by a custom link component; `react-markdown` never renders raw HTML, so answer text can't inject markup.
- Members see only Chat; Sources, Evals, Analytics and Settings are admin pages (the API enforces the same rule).
- The app sends `X-Frame-Options: SAMEORIGIN` (the settings page previews the widget in a same-origin iframe); `/widget.js` is served with `Access-Control-Allow-Origin: *` so any site can load it.
- Charts use the validated four-slot categorical palette (`--series-1..4`, same as the other portfolio apps; `validate_palette.js` passes in light and dark). Light-mode green/amber are below 3:1 contrast, so every multi-series chart has a legend with values and a table view (runs table; per-day table toggle). Quality metrics share one 0–100% axis; latency is shown as numbers, never on a second axis.
- Comparing runs is a dedicated page (`/kbs/[id]/evals/compare?a=&b=`): config diff, metric tiles with deltas, and per-question outcomes filtered to the ones that changed.
- The widget renders inside a Shadow DOM (host CSS can't leak in or out) and builds answers with DOM nodes from a tested tokenizer (`widget/src/format.ts`), never `innerHTML` with answer text. It reuses the app's SSE parser (`src/lib/sse.ts`) through the esbuild bundle.
- The widget's API origin defaults to the origin it was loaded from (`data-api` overrides it), so one deployment serves the app, the widget and the API proxy. The visitor's random `anonId` lives in localStorage; the open conversation id in sessionStorage (a new tab starts a new conversation).
- `data-color`, `data-title`, `data-welcome` and `data-open` override the saved theme; the settings page uses them for its live preview of unsaved changes.
- Citations in the widget expand an inline source card with the highlighted passage (files are not downloadable publicly); "Contact support" only accepts http(s)/mailto links.
