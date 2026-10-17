# Progress

## Scaffold (2026-10-17)
- Done: Next.js 15 app with the shared toolchain (Tailwind 4, Radix/shadcn-style components, React Query, sonner, next-themes), auth provider on the backend's cookie session, login page with the demo account, knowledge base list + create dialog, app shell with KB switcher and per-KB navigation (admin-only sections hidden for members), API client with CSRF header + SSE stream helper, typed API models, esbuild widget build step, Dockerfile (standalone) + compose on `docmind-net`, CI.
- Verified: lint, typecheck (app + widget), 7 unit tests (SSE parser incl. chunk reassembly, citation linking, highlight split), `pnpm build`; Docker web container healthy and `/api/v1/auth/login` proxied to the backend container.
- Next: phase 7 — sources, chat with citations and source viewer, settings.
