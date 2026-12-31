# Mock API Overlay

Enables an isomorphic in-memory mock API inside `src/shared/api/client.ts` so a freshly scaffolded project runs immediately (including `/dashboard`, `/templates`, and `/templates/$templateId`) without a running backend.

## Controls

- Enabled by default whenever `VITE_MOCK_API` is unset or not `'false'`.
- Set `VITE_MOCK_API=false` in `.env` to forward all requests to your real backend (`VITE_API_BASE_URL` / `SERVER_API_BASE_URL`).
- Mock fixtures and handlers live in `src/shared/api/mock-handlers.ts`.
